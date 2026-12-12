/** Create a human-handled post-purchase request for an authorized conversation. */
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCustomerSession, getStaffSession } from "@/lib/auth";
import { createAfterSalesRequest } from "@/services/db/after-sales.service";

const id = z.string().min(1).max(36);
const input = z.object({ conversationId: id, reason: z.string().trim().min(3).max(1000), type: z.enum(["WARRANTY", "EXCHANGE", "REFUND", "OTHER"]).optional() }).strict();
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getStaffSession() ?? await getCustomerSession();
  if (!actor) return NextResponse.json({ error: "Vui lòng đăng nhập." }, { status: 401 });
  const orderId = id.safeParse((await params).id);
  const body = input.safeParse(await req.json().catch(() => null));
  if (!orderId.success || !body.success) return NextResponse.json({ error: "Thông tin yêu cầu không hợp lệ." }, { status: 400 });
  try {
    const request = await createAfterSalesRequest(actor, orderId.data, body.data.conversationId, body.data.reason, body.data.type);
    return request ? NextResponse.json({ id: request.id, status: request.status }, { status: 201 }) : NextResponse.json({ error: "Không tìm thấy đơn hàng hoặc hội thoại hợp lệ." }, { status: 404 });
  } catch {
    console.error("[After sales] Request creation failed");
    return NextResponse.json({ error: "Không thể tạo yêu cầu hậu mãi." }, { status: 500 });
  }
}
