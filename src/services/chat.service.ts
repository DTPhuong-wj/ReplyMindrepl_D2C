/** Ticket-aware message persistence, AI triage and customer-authorized address tooling. */
import type { Message, Prisma } from "@prisma/client";
import { analyzeMessage, extractOrderCode, extractShippingAddressRequest, findMentionedOrder, needsHuman } from "@/lib/ai-service";
import { conversationScope, type SessionUser } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { changeOrder } from "@/services/db/order.service";
import { createAfterSalesRequest } from "@/services/db/after-sales.service";
import type { OrderCardData } from "@/types/chat";

interface CreateChatMessageInput {
  actor: SessionUser;
  conversationId: string;
  content: string;
  senderType: "CUSTOMER" | "AGENT" | "AI_REPLY" | "INTERNAL_NOTE";
  attachments?: Prisma.InputJsonObject | null;
}

type MessageResult = { message: Message } | { error: string; status: 404 | 409 };
const closedStates = ["CLOSED", "RESOLVED"] as const;

export async function createChatMessage(input: CreateChatMessageInput): Promise<MessageResult> {
  const { actor, conversationId, content, senderType, attachments } = input;
  const fromCustomer = actor.role === "CUSTOMER";
  const isInternalNote = senderType === "INTERNAL_NOTE";
  const stored = await prisma.$transaction(async (tx) => {
    const where = { id: conversationId, ...conversationScope(actor) };
    const conversation = await tx.conversation.findFirst({ where });
    if (!conversation) return { error: "Không tìm thấy hội thoại.", status: 404 } as const;

    const claimed = await tx.conversation.updateMany({
      where: { ...where, status: { notIn: [...closedStates] } },
      data: fromCustomer || isInternalNote ? { updatedAt: new Date() } : { status: "HUMAN_NEEDED", assignedAgentId: actor.id },
    });
    if (!claimed.count) return { error: "Hội thoại đã đóng. Hãy mở hội thoại mới.", status: 409 } as const;

    const message = await tx.message.create({
      data: {
        conversationId, brandId: actor.brandId, senderType, senderId: actor.id, content,
        attachments: fromCustomer || isInternalNote ? undefined : attachments ?? undefined,
      },
    });
    if (!isInternalNote) {
      await tx.conversation.update({ where: { id: conversationId }, data: { lastMessageAt: message.sentAt } });
    }
    return { message, customerIdentifier: conversation.customerIdentifier };
  }, { isolationLevel: "ReadCommitted" });

  if ("error" in stored) return stored;
  if (!fromCustomer) return { message: stored.message };

  const { message, customerIdentifier } = stored;
  try {
    const request = extractShippingAddressRequest(content);
    const analysis = await analyzeMessage(content);
    let handoff = needsHuman(analysis);
    let summary = analysis.summaryReason;
    let orderCard: OrderCardData | null = null;
    let toolUsed: "lookup_order" | "update_shipping_address" | undefined;
    if (request && !handoff) {
      const result = await changeOrder({ actor, conversationId, order: { orderCode: request.orderCode }, change: { action: "address", address: request.address } });
      if ("order" in result) {
        orderCard = result.order;
        toolUsed = "update_shipping_address";
        summary = `Khách đã yêu cầu và xác nhận địa chỉ mới cho đơn #${request.orderCode}.`;
      } else {
        handoff = true;
        summary = `Khách cần nhân viên kiểm tra yêu cầu đổi địa chỉ đơn #${request.orderCode}.`;
      }
    }

    if (!orderCard && extractOrderCode(content)) {
      orderCard = await findMentionedOrder(content, actor.brandId, customerIdentifier, actor.id);
      if (orderCard) toolUsed = "lookup_order";
    }
    const needsPlatformReview = Boolean(request && handoff && orderCard && orderCard.platform !== "WEBSITE");
    if (request && handoff && orderCard) {
      await createAfterSalesRequest(actor, orderCard.id, conversationId, `Khách yêu cầu đổi địa chỉ sang: ${request.address}`);
    }
    if (needsPlatformReview && orderCard) {
      summary = `Yêu cầu đổi địa chỉ đơn #${orderCard.orderCode}; nguồn ${orderCard.platform ?? "chưa xác định"} cần nhân viên kiểm tra trên nền tảng.`;
    }

    return await prisma.$transaction(async (tx) => {
      const priority = handoff ? "URGENT" : analysis.priority;
      const enriched = await tx.message.update({
        where: { id: message.id },
        data: {
          intent: analysis.intent, sentiment: analysis.sentiment, priority,
          confidence: analysis.confidence, aiMetadata: { summary_reason: summary },
          ...(orderCard && toolUsed ? { attachments: { orderCard, toolUsed } } : {}),
        },
      });
      if (toolUsed && orderCard) {
        await tx.aiToolCall.create({ data: { brandId: actor.brandId, conversationId, orderId: orderCard.id, toolName: toolUsed, outcome: "SUCCESS" } });
      }
      const latest = {
        id: conversationId,
        status: { notIn: [...closedStates] },
        messages: { none: { senderType: "CUSTOMER" as const, sentAt: { gt: message.sentAt } } },
      };
      await tx.conversation.updateMany({
        where: latest,
        data: {
          latestIntent: analysis.intent, latestSentiment: analysis.sentiment,
          ...(handoff ? { status: "HUMAN_NEEDED", priority, aiSummary: summary } : {}),
        },
      });
      if (!handoff) {
        await tx.conversation.updateMany({
          where: { ...latest, status: { notIn: [...closedStates, "HUMAN_NEEDED"] } },
          data: { priority, aiSummary: summary },
        });
      }
      if (needsPlatformReview && orderCard) {
        await tx.message.create({ data: { conversationId, brandId: actor.brandId, senderType: "INTERNAL_NOTE", content: summary } });
      }
      return { message: enriched };
    });
  } catch {
    console.warn("[Messages] Stored message could not be enriched; handoff requested");
    await prisma.conversation.updateMany({ where: { id: conversationId, status: { notIn: [...closedStates] } }, data: { status: "HUMAN_NEEDED", priority: "URGENT", aiSummary: "Không thể phân tích tin nhắn; cần nhân viên kiểm tra." } });
    return { message };
  }
}
