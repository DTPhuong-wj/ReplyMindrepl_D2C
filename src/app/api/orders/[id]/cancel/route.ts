/** Cancel an eligible website order with staff approval, or create an after-sales request. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import { performOrderAction } from "@/services/db/order-action.service";
const input = z.object({ conversationId: z.string().min(1).max(36) }).strict();
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getStaffSession() ?? await getCustomerSession();
  if (!actor) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  const body = input.safeParse(await req.json().catch(() => null));
  if (!body.success || !z.string().min(1).max(36).safeParse((await params).id).success) return NextResponse.json({ error: "Thông tin không hợp lệ." }, { status: 400 });
  try {
    const result = await performOrderAction(actor, (await params).id, body.data.conversationId, { action: "cancel" });
    return "error" in result ? NextResponse.json({ error: result.error }, { status: result.status }) : NextResponse.json(result, { status: "request" in result ? 202 : 200 });
  } catch { console.error("[Orders] Cancel action failed"); return NextResponse.json({ error: "Không thể xử lý yêu cầu." }, { status: 500 }); }
}
