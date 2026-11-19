import { IntentType, PriorityLevel, SentimentType } from "@prisma/client";
import { z } from "zod";
import { findCustomerOrder } from "@/services/db/order.service";
import { shippingAddressSchema, type OrderCardData, type ReplyDraft } from "@/types/chat";
import { conversationScope, type SessionUser } from "./auth";
import prisma from "./prisma";
import { callLLM } from "./llm-client";

// ==============================================================================
// 1. Types & Interfaces
// ==============================================================================

interface AnalysisResult {
  intent: IntentType;
  sentiment: SentimentType;
  priority: PriorityLevel;
  confidence: number;
  summaryReason: string;
}

const confidenceSchema = z.number().min(0).max(1).optional();
const analysisSchema = z.object({
  intent: z.nativeEnum(IntentType).catch("OTHER"),
  sentiment: z.nativeEnum(SentimentType).catch("NEUTRAL"),
  priority: z.nativeEnum(PriorityLevel).catch("MEDIUM"),
  confidence_score: confidenceSchema.catch(undefined),
  confidence: confidenceSchema.catch(undefined),
  summary_reason: z.string().nullish(),
  summaryReason: z.string().nullish(),
});

const replySchema = z.object({
  draft_reply: z.string().nullish(),
  draftReply: z.string().nullish(),
  citations: z.array(z.string()).nullish(),
  suggested_action: z.string().nullish(),
  suggestedAction: z.string().nullish(),
});

// ==============================================================================
// 2. RAG: Context Retrieval từ KnowledgeBase MySQL
// ==============================================================================

async function retrieveRelevantKB(
  brandId: string,
  query: string
): Promise<{ kbContext: string; matchedCitations: string[]; policyExcerpt: string | null }> {
  const articles = await prisma.knowledgeBase.findMany({
    where: { brandId, isActive: true },
  });

  if (articles.length === 0) {
    return { kbContext: "Chưa có tài liệu chính sách.", matchedCitations: [], policyExcerpt: null };
  }

  const normalizedQuery = query.toLowerCase();
  const scored = articles.map((article) => {
    let score = 0;
    const kwList = Array.isArray(article.keywords) ? article.keywords.filter((kw): kw is string => typeof kw === "string") : [];
    for (const kw of kwList) {
      if (normalizedQuery.includes(String(kw).toLowerCase())) score += 3;
    }
    if (normalizedQuery.includes(article.category.toLowerCase())) score += 2;
    const titleWords = article.title.toLowerCase().split(/\s+/);
    for (const w of titleWords) {
      if (w.length > 2 && normalizedQuery.includes(w)) score += 1;
    }
    return { article, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const topMatches = scored.filter((s) => s.score > 0).slice(0, 2);
  const selected = topMatches.length > 0 ? topMatches.map((m) => m.article) : articles.slice(0, 2);

  const kbContext = selected
    .map((a) => `[Nguồn: ${a.title} - Danh mục ${a.category}]\n${a.content}`)
    .join("\n\n---\n\n");

  const matchedCitations = selected.map((article) => `Nguồn: ${article.title}`);
  return { kbContext, matchedCitations, policyExcerpt: topMatches[0]?.article.content ?? null };
}

// ==============================================================================
// 3. AI Tool Calling: Nhận diện mã đơn & truy vấn bảng Order trong MySQL
// ==============================================================================

export function extractOrderCode(text: string): string | null {
  const match = text.match(/\b(ORD-\d{1,12})\b/i);
  return match ? match[1].toUpperCase() : null;
}

export async function findMentionedOrder(
  text: string,
  brandId: string,
  customerIdentifier: string,
): Promise<OrderCardData | null> {
  const orderCode = extractOrderCode(text);
  return orderCode ? findCustomerOrder(brandId, customerIdentifier, orderCode) : null;
}

interface ShippingAddressRequest {
  orderCode: string;
  address: string;
}

const addressAction = /(?:đổi|cập nhật|sửa)\s+(?:lại\s+)?địa chỉ/iu;

export function extractShippingAddressRequest(text: string): ShippingAddressRequest | null {
  const normalized = text.normalize("NFC");
  const codes = new Set(Array.from(normalized.matchAll(/\bORD-\d{1,12}\b/gi), ([code]) => code.toUpperCase()));
  const action = addressAction.exec(normalized);
  if (!action || codes.size !== 1 || /\?|không\s+(?:muốn\s+|cần\s+)?(?:đổi|cập nhật|sửa)/iu.test(normalized)) return null;
  const candidate = normalized.slice(action.index + action[0].length).match(/(?:\s|^)(?:sang|thành|mới\s+là|mới\s*[:：])\s*(?:[:：]\s*)?(.+)$/iu)?.[1];
  const address = shippingAddressSchema.safeParse(candidate?.replace(/[.!]+$/, "").replace(/[, ]+(?:giúp\s+(?:mình|tôi|em)(?:\s+(?:nhé|ạ))?|nhé|ạ)$/iu, ""));
  const orderCode = extractOrderCode(normalized);
  return address.success && orderCode && /\p{L}/u.test(address.data) && /\d/.test(address.data) ? { orderCode, address: address.data } : null;
}

export function needsHuman(analysis: Pick<AnalysisResult, "intent" | "sentiment" | "priority">): boolean {
  return analysis.intent === "COMPLAINT" || analysis.sentiment === "ANGRY" ||
    analysis.sentiment === "FRUSTRATED" || analysis.priority === "URGENT";
}

// ==============================================================================
// 4. F02: Intent / Sentiment / Priority Classifier
// ==============================================================================

const F02_SYSTEM_PROMPT = `Bạn là Chuyên viên Phân loại AI cho CSKH D2C. Phân tích tin nhắn và trả về JSON:
- intent: ORDER_STATUS | RETURN_EXCHANGE | PRODUCT_INQUIRY | COMPLAINT | PAYMENT_PROMO | OTHER
- sentiment: POSITIVE | NEUTRAL | NEGATIVE | ANGRY | FRUSTRATED
- priority: URGENT | HIGH | MEDIUM | LOW
- confidence_score: số từ 0 đến 1
- summary_reason: 1 câu tiếng Việt ngắn gọn dưới 20 từ.
Output strictly valid JSON matching the specified schema with no markdown fences or preamble.`;

export async function analyzeMessage(content: string): Promise<AnalysisResult> {
  const lower = content.normalize("NFC").toLowerCase();
  const orderCode = extractOrderCode(lower);
  const complaint = /bức xúc|bực|tức giận|khiếu nại|lừa đảo|làm ăn kiểu gì|quá tệ|giao trễ/u.test(lower);
  const refund = /(?:muốn|yêu cầu|đòi|hãy|xin|cần|cho (?:mình|tôi|em))\s+(?:được\s+)?hoàn tiền|hoàn tiền\s+(?:ngay|gấp|đơn|cho)|refund|^\s*hoàn tiền[.!]*\s*$/u.test(lower);
  if (complaint || refund) {
    return {
      intent: "COMPLAINT", sentiment: complaint ? "FRUSTRATED" : "NEGATIVE", priority: "URGENT", confidence: 0.95,
      summaryReason: `Khách ${refund ? "yêu cầu hoàn tiền" : "phản ánh trải nghiệm không tốt"}${orderCode ? ` cho đơn #${orderCode}` : ""}.`,
    };
  }
  if (addressAction.test(lower)) {
    const complete = Boolean(extractShippingAddressRequest(content));
    return {
      intent: "ORDER_STATUS", sentiment: "NEUTRAL", priority: complete ? "MEDIUM" : "URGENT", confidence: 0.9,
      summaryReason: complete ? "Khách yêu cầu đổi địa chỉ giao hàng." : "Cần nhân viên kiểm tra thông tin đổi địa chỉ giao hàng.",
    };
  }
  const fallback: AnalysisResult = {
    intent: orderCode ? "ORDER_STATUS" : lower.includes("đổi trả") ? "RETURN_EXCHANGE" : "PRODUCT_INQUIRY",
    sentiment: "NEUTRAL", priority: "MEDIUM", confidence: 0.72,
    summaryReason: orderCode ? `Khách hỏi về đơn #${orderCode}.` : "Khách cần tư vấn sản phẩm hoặc chính sách.",
  };
  try {
    const raw = await callLLM(F02_SYSTEM_PROMPT, content);
    if (!raw) return fallback;
    const cleaned = raw.replace(/```json|```/gi, "").trim();
    const parsed = analysisSchema.parse(JSON.parse(cleaned));

    return {
      intent: parsed.intent,
      sentiment: parsed.sentiment,
      priority: parsed.priority,
      confidence: parsed.confidence_score ?? parsed.confidence ?? 0.85,
      summaryReason: parsed.summary_reason ?? parsed.summaryReason ?? "Phân tích tự động",
    };
  } catch {
    console.warn("[AI Service] Invalid analysis response; using fallback");
    return fallback;
  }
}

// ==============================================================================
// 5. F04: Reply Generator (RAG + Tool Calling)
// ==============================================================================

const F04_SYSTEM_PROMPT_TEMPLATE = `Bạn là Trợ lý AI Co-pilot ReplyMind cho CSKH D2C.
Soạn câu trả lời hoàn chỉnh bằng tiếng Việt tuân thủ văn phong: {{tone}}.

DỮ LIỆU ĐƠN HÀNG THỰC TẾ (TỪ TOOL CALLING MYSQL):
{{order_context}}

CƠ SỞ TRI THỨC CHÍNH SÁCH (RAG):
{{kb}}

QUY TẮC BẮT BUỘC:
1. Chỉ trích dẫn chính sách có trong Cơ sở tri thức và dữ liệu đơn hàng thực tế ở trên, tuyệt đối không bịa đặt.
2. Trả về JSON gồm:
   - draft_reply: câu trả lời đầy đủ bằng tiếng Việt
   - citations: mảng tên nguồn trích dẫn (ví dụ: ["Nguồn: Chính sách Đổi trả 1-đổi-1 trong 7 ngày"])
   - suggested_action: hành động khuyến nghị cho nhân viên
Output strictly valid JSON matching the specified schema with no markdown fences or preamble.`;

export async function suggestConversationReply(conversationId: string, actor: SessionUser): Promise<ReplyDraft | null> {
  const conversation = await prisma.conversation.findFirst({
    where: { id: conversationId, ...conversationScope(actor), status: { notIn: ["CLOSED", "RESOLVED"] } },
    include: { messages: { where: { senderType: "CUSTOMER" }, orderBy: { sentAt: "desc" }, take: 1 } },
  });
  if (!conversation) return null;

  const content = conversation.messages[0]?.content ?? "Khách hàng cần hỗ trợ";
  const [{ kbContext, matchedCitations, policyExcerpt }, orderCard, tone] = await Promise.all([
    retrieveRelevantKB(conversation.brandId, content),
    findMentionedOrder(content, conversation.brandId, conversation.customerIdentifier),
    prisma.brandTone.findFirst({ where: { brandId: conversation.brandId, isDefault: true } }),
  ]);
  const promptContent = addressAction.test(content) ? "Khách yêu cầu hỗ trợ đổi địa chỉ giao hàng." : content;
  return generateReply(promptContent, kbContext, tone?.personaName ?? "Thân thiện", orderCard, matchedCitations, policyExcerpt);
}

async function generateReply(
  customerMessage: string,
  kbContext: string,
  brandTone: string,
  orderCard?: OrderCardData | null,
  matchedCitations: string[] = [],
  policyExcerpt: string | null = null,
): Promise<ReplyDraft> {
  const orderContextText = orderCard
    ? `Mã đơn: #${orderCard.orderCode} | Trạng thái: ${orderCard.status} | Mã vận đơn: ${orderCard.trackingNumber ?? "Chưa có"} | Tổng tiền: ${orderCard.totalAmount.toLocaleString("vi-VN")}đ | Ghi chú: ${orderCard.shippingNote ?? "Không có"}`
    : "Không có mã đơn hàng được đề cập trong tin nhắn.";

  try {
    const systemPrompt = F04_SYSTEM_PROMPT_TEMPLATE
      .replace("{{tone}}", brandTone)
      .replace("{{order_context}}", orderContextText)
      .replace("{{kb}}", kbContext);

    const raw = await callLLM(systemPrompt, customerMessage);
    if (!raw) return buildGroundedFallbackReply(brandTone, orderCard, matchedCitations, policyExcerpt);
    const cleaned = raw.replace(/```json|```/gi, "").trim();
    const parsed = replySchema.parse(JSON.parse(cleaned));

    const citations = parsed.citations?.filter((citation) => matchedCitations.includes(citation)) ?? [];

    return {
      draftReply: parsed.draft_reply ?? parsed.draftReply ?? "Cảm ơn bạn đã liên hệ Lumina Skincare!",
      citations: citations.length ? citations : matchedCitations,
      suggestedAction: parsed.suggested_action ?? parsed.suggestedAction ?? "Kiểm tra và phản hồi khách hàng",
      orderCard: orderCard ?? null,
    };
  } catch {
    console.warn("[AI Service] Invalid draft response; using fallback");
    return buildGroundedFallbackReply(brandTone, orderCard, matchedCitations, policyExcerpt);
  }
}

function buildGroundedFallbackReply(
  brandTone: string,
  orderCard?: OrderCardData | null,
  matchedCitations: string[] = [],
  policyExcerpt: string | null = null,
): ReplyDraft {
  const greeting = brandTone.toLowerCase().includes("trang trọng")
    ? "Kính chào Quý khách,"
    : "Dạ em chào anh/chị ạ!";

  if (orderCard) {
    const statusLabel: Record<string, string> = {
      PENDING: "Chờ xác nhận",
      SHIPPING: "Đang giao hàng",
      DELIVERED: "Đã giao thành công",
      CANCELLED: "Đã hủy",
      REFUNDED: "Đã hoàn tiền",
    };
    const st = statusLabel[orderCard.status] ?? orderCard.status;
    return {
      draftReply: `${greeting} Em đã kiểm tra thông tin đơn hàng #${orderCard.orderCode} trên hệ thống giúp mình rồi ạ:\n• Trạng thái hiện tại: ${st}\n• Mã vận đơn: ${orderCard.trackingNumber ?? "Đang cập nhật"}\n• Ghi chú vận chuyển: ${orderCard.shippingNote ?? "Đơn đang được xử lý"}\n\nNếu cần hỗ trợ thêm hoặc hủy/hoàn tiền theo chính sách, anh/chị nhắn em xử lý ngay nhé ạ!`,
      citations: matchedCitations.length > 0 ? matchedCitations : ["Hệ thống Tra cứu Đơn hàng MySQL (#" + orderCard.orderCode + ")"],
      suggestedAction: orderCard.status === "SHIPPING" ? "Liên hệ đơn vị vận chuyển đốc thúc giao hoặc hỗ trợ hoàn tiền nếu trễ > 5 ngày" : "Xác nhận thông tin với khách",
      orderCard,
    };
  }

  if (policyExcerpt) {
    return {
      draftReply: `${greeting} Em gửi anh/chị thông tin từ chính sách của cửa hàng:\n\n${policyExcerpt}\n\nAnh/chị có thể gửi mã đơn hàng để em kiểm tra chi tiết ạ.`,
      citations: matchedCitations,
      suggestedAction: "Xác nhận chính sách và thông tin đơn",
      orderCard: null,
    };
  }

  return {
    draftReply: `${greeting} Anh/chị cho em biết thêm về vấn đề đang gặp và mã đơn nếu có, để em kiểm tra giúp mình ạ.`,
    citations: [],
    suggestedAction: "Xác nhận nhu cầu và tra cứu mã đơn nếu cần",
    orderCard: null,
  };
}
