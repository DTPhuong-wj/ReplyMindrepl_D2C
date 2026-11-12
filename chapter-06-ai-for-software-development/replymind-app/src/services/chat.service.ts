/** Persist messages and enrich customer messages with F02 and order context. */
import type { Message, MessageSender, Prisma } from "@prisma/client";
import { analyzeMessage, findMentionedOrder } from "@/lib/ai-service";
import prisma from "@/lib/prisma";

interface CreateChatMessageInput {
  conversationId: string;
  content: string;
  senderType: MessageSender;
  senderId?: string | null;
  attachments?: Prisma.InputJsonObject | null;
}

export async function createChatMessage(input: CreateChatMessageInput): Promise<Message | null> {
  const { conversationId, content, senderType, senderId, attachments } = input;
  const message = await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.findUnique({
      where: { id: conversationId },
      select: { brandId: true },
    });
    if (!conversation) return null;

    const created = await tx.message.create({
      data: {
        conversationId,
        brandId: conversation.brandId,
        senderType,
        senderId: senderId || null,
        content,
        attachments: attachments ?? undefined,
      },
    });
    await tx.conversation.updateMany({
      where: { id: conversationId, lastMessageAt: { lte: created.sentAt } },
      data: { lastMessageAt: created.sentAt },
    });
    return created;
  });

  if (!message || senderType !== "CUSTOMER") return message;

  // Keep a persisted message available even when enrichment is unavailable.
  try {
    const [analysis, orderCard] = await Promise.all([
      analyzeMessage(content),
      findMentionedOrder(content, message.brandId),
    ]);
    return await prisma.$transaction(async (tx) => {
      const enriched = await tx.message.update({
        where: { id: message.id },
        data: {
          intent: analysis.intent,
          sentiment: analysis.sentiment,
          priority: analysis.priority,
          confidence: analysis.confidence,
          aiMetadata: { summary_reason: analysis.summaryReason },
          ...(orderCard ? { attachments: { ...attachments, orderCard } } : {}),
        },
      });

      // A slower classification must not overwrite a newer customer message.
      await tx.conversation.updateMany({
        where: {
          id: conversationId,
          messages: { none: { senderType: "CUSTOMER", sentAt: { gt: message.sentAt } } },
        },
        data: {
          latestIntent: analysis.intent,
          latestSentiment: analysis.sentiment,
          priority: analysis.priority,
          status: "OPEN",
        },
      });
      return enriched;
    });
  } catch {
    console.warn("[Messages] AI enrichment unavailable for the stored message");
    return message;
  }
}
