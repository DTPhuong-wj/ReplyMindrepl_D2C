import { NextRequest, NextResponse } from "next/server";
import { analyzeMessage } from "@/lib/ai-service";

export async function POST(req: NextRequest) {
  try {
    const { content } = await req.json();
    if (!content) {
      return NextResponse.json({ error: "content là bắt buộc" }, { status: 400 });
    }
    const result = await analyzeMessage(content);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[AI Analyze]", error);
    return NextResponse.json({ error: "Lỗi phân tích AI" }, { status: 500 });
  }
}

