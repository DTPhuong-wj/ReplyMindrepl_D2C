import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { analyzeMessage } from "@/lib/ai-service";

const requestSchema = z.object({ content: z.string().min(1) });

export async function POST(req: NextRequest) {
  const input = requestSchema.safeParse(await req.json().catch(() => null));
  if (!input.success) {
    return NextResponse.json({ error: "content là bắt buộc" }, { status: 400 });
  }
  return NextResponse.json(await analyzeMessage(input.data.content));
}

