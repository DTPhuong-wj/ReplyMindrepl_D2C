/** Marketplace integration is unavailable until a real provider is configured. */
import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ error: "Chưa cấu hình kết nối sàn thương mại điện tử thực tế." }, { status: 503 });
}
