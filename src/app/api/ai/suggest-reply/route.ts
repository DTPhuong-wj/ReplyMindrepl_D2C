import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { suggestConversationReply } from "@/lib/ai-service";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";

const requestSchema = z.object({ conversationId: z.string().min(1) });

export async function POST(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = requestSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "conversationId là bắt buộc" }, { status: 400 });
  }

  try {
    const result = await suggestConversationReply(input.data.conversationId, user);
    if (!result) {
      return NextResponse.json({ error: "Hội thoại không tồn tại" }, { status: 404 });
    }
    return NextResponse.json(result);
  } catch {
    console.error("[AI Suggest Reply] Draft generation failed");
    return NextResponse.json({ error: "Lỗi tạo gợi ý AI" }, { status: 500 });
  }
}
