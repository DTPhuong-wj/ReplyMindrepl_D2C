import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMessage } from "@/lib/ai-service";
import { getStaffSession, staffAuthStatus } from "@/lib/auth";

const requestSchema = z.object({ content: z.string().min(1) });

export async function POST(req: NextRequest) {
  if (!await getStaffSession()) return NextResponse.json({ error: "Cần quyền quản trị viên." }, { status: await staffAuthStatus() });
  const input = requestSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "content là bắt buộc" }, { status: 400 });
  }
  try {
    return NextResponse.json(await analyzeMessage(input.data.content));
  } catch {
    return NextResponse.json({ error: "Không thể phân tích AI. Vui lòng thử lại." }, { status: 503 });
  }
}

