import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getStaffSession } from "@/lib/auth";
import { getCustomerContext } from "@/services/db/order.service";

const id = z.string().min(1).max(36);

export async function GET(req: NextRequest) {
  const user = await getStaffSession();
  if (!user) return NextResponse.json({ error: "Cần phiên nhân viên." }, { status: 401 });
  const conversationId = id.safeParse(req.nextUrl.searchParams.get("conversationId"));
  if (!conversationId.success) return NextResponse.json({ error: "Chọn hội thoại để xem đơn hàng." }, { status: 400 });
  try {
    const context = await getCustomerContext(user, conversationId.data);
    return context ? NextResponse.json(context) : NextResponse.json({ error: "Không tìm thấy hội thoại." }, { status: 404 });
  } catch {
    console.error("[Orders] Context lookup failed");
    return NextResponse.json({ error: "Không tải được dữ liệu đơn hàng." }, { status: 500 });
  }
}
