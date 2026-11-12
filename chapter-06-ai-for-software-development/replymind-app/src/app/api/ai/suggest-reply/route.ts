import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { generateReply } from "@/lib/ai-service";

export async function POST(req: NextRequest) {
  try {
    const { conversationId } = await req.json();
    if (!conversationId) {
      return NextResponse.json({ error: "conversationId là bắt buộc" }, { status: 400 });
    }

    const conversation = await prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { messages: { orderBy: { sentAt: "desc" }, take: 5 } },
    });
    if (!conversation) {
      return NextResponse.json({ error: "Hội thoại không tồn tại" }, { status: 404 });
    }

    // Get last customer message
    const lastCustomerMsg = conversation.messages.find((m) => m.senderType === "CUSTOMER");
    const customerMessage = lastCustomerMsg?.content ?? "Khách hàng cần hỗ trợ";

    // Get KB articles
    const kbArticles = await prisma.knowledgeBase.findMany({
      where: { brandId: conversation.brandId, isActive: true },
    });
    const kbContext = kbArticles.map((a) => `[${a.category}] ${a.title}:\n${a.content}`).join("\n\n---\n\n");

    // Get Brand Tone
    const brandTone = await prisma.brandTone.findFirst({
      where: { brandId: conversation.brandId, isDefault: true },
    });
    const toneName = brandTone?.personaName ?? "Thân thiện";

    const result = await generateReply(customerMessage, kbContext, toneName);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[AI Suggest Reply]", error);
    return NextResponse.json({ error: "Lỗi tạo gợi ý AI" }, { status: 500 });
  }
}

