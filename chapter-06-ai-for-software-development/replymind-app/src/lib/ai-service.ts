import { callLLM } from "./llm-client";

// --- F02: Intent / Sentiment / Priority Classifier ---

const F02_SYSTEM_PROMPT = `Bạn là Chuyên viên Phân loại AI cho CSKH D2C. Phân tích tin nhắn và trả về JSON: intent (ORDER_STATUS|RETURN_EXCHANGE|PRODUCT_INQUIRY|COMPLAINT|PAYMENT_PROMO|OTHER), sentiment (POSITIVE|NEUTRAL|NEGATIVE), priority (URGENT|HIGH|MEDIUM|LOW), confidence_score (0-1), summary_reason (1 câu tiếng Việt). Output strictly valid JSON only, no markdown.`;

export interface AnalysisResult {
  intent: string;
  sentiment: string;
  priority: string;
  confidence: number;
  summaryReason: string;
}

export async function analyzeMessage(content: string): Promise<AnalysisResult> {
  try {
    const raw = await callLLM(F02_SYSTEM_PROMPT, content);
    const parsed = JSON.parse(raw);

    return {
      intent: parsed.intent ?? "OTHER",
      sentiment: parsed.sentiment ?? "NEUTRAL",
      priority: parsed.priority ?? "MEDIUM",
      confidence: parsed.confidence_score ?? parsed.confidence ?? 0.5,
      summaryReason:
        parsed.summary_reason ?? parsed.summaryReason ?? "Phân tích tự động",
    };
  } catch (error) {
    console.error("[AI Service] analyzeMessage error:", error);
    return {
      intent: "OTHER",
      sentiment: "NEUTRAL",
      priority: "MEDIUM",
      confidence: 0.5,
      summaryReason: "Phân tích tự động",
    };
  }
}

// --- F04: Reply Generator ---

const F04_SYSTEM_PROMPT_TEMPLATE = `Bạn là Trợ lý AI Co-pilot ReplyMind cho CSKH D2C. Soạn câu trả lời cho khách hàng bằng tiếng Việt. Tin nhắn khách: {{message}}. KB: {{kb}}. Văn phong: {{tone}}. Trả về JSON: draft_reply, citations[], suggested_action. Output strictly valid JSON only, no markdown.`;

export interface ReplyResult {
  draftReply: string;
  citations: string[];
  suggestedAction: string;
}

export async function generateReply(
  customerMessage: string,
  kbContext: string,
  brandTone: string
): Promise<ReplyResult> {
  try {
    const systemPrompt = F04_SYSTEM_PROMPT_TEMPLATE
      .replace("{{message}}", customerMessage)
      .replace("{{kb}}", kbContext)
      .replace("{{tone}}", brandTone);

    const raw = await callLLM(systemPrompt, customerMessage);
    const parsed = JSON.parse(raw);

    return {
      draftReply:
        parsed.draft_reply ??
        parsed.draftReply ??
        "Cảm ơn bạn đã liên hệ! Chúng tôi sẽ phản hồi sớm nhất.",
      citations: parsed.citations ?? [],
      suggestedAction:
        parsed.suggested_action ?? parsed.suggestedAction ?? "REPLY",
    };
  } catch (error) {
    console.error("[AI Service] generateReply error:", error);
    return {
      draftReply:
        "Cảm ơn bạn đã liên hệ! Chúng tôi đã ghi nhận yêu cầu và sẽ phản hồi sớm nhất có thể.",
      citations: [],
      suggestedAction: "REPLY",
    };
  }
}
