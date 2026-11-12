import { IntentType, PriorityLevel, SentimentType } from "@prisma/client";
import { z } from "zod";
import { orderCodeFilter, toOrderCard } from "@/services/db/order.service";
import type { OrderCardData, ReplyDraft } from "@/types/chat";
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
): Promise<{ kbContext: string; matchedCitations: string[] }> {
  const articles = await prisma.knowledgeBase.findMany({
    where: { brandId, isActive: true },
  });

  if (articles.length === 0) {
    return { kbContext: "Chưa có tài liệu chính sách.", matchedCitations: [] };
  }

  const normalizedQuery = query.toLowerCase();
  const scored = articles.map((article) => {
    let score = 0;
    const kwList = Array.isArray(article.keywords) ? (article.keywords as string[]) : [];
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

  const matchedCitations = topMatches.map((m) => `Nguồn: ${m.article.title}`);
  return { kbContext, matchedCitations };
}

// ==============================================================================
// 3. AI Tool Calling: Nhận diện mã đơn & truy vấn bảng Order trong MySQL
// ==============================================================================

function extractOrderCode(text: string): string | null {
  const match = text.match(/#?(ORD-\d+)/i);
  return match ? match[1].toUpperCase() : null;
}

export async function findMentionedOrder(
  text: string,
  brandId: string,
): Promise<OrderCardData | null> {
  const orderCode = extractOrderCode(text);
  if (!orderCode) return null;

  const order = await prisma.order.findFirst({
    where: orderCodeFilter(brandId, orderCode),
  });
  return order ? toOrderCard(order) : null;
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
  try {
    const raw = await callLLM(F02_SYSTEM_PROMPT, content);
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
    const lower = content.toLowerCase();
    const orderCode = extractOrderCode(content);
    const hasOrder = Boolean(orderCode);
    const isUrgent = lower.includes("trễ") || lower.includes("hủy") || lower.includes("bực") || lower.includes("kiện");
    return {
      intent: isUrgent ? "COMPLAINT" : hasOrder ? "ORDER_STATUS" : lower.includes("đổi") ? "RETURN_EXCHANGE" : "PRODUCT_INQUIRY",
      sentiment: isUrgent ? "ANGRY" : "NEUTRAL",
      priority: isUrgent ? "URGENT" : hasOrder ? "HIGH" : "MEDIUM",
      confidence: 0.78,
      summaryReason: hasOrder
        ? `Khách hàng yêu cầu kiểm tra/xử lý đơn ${orderCode}.`
        : "Phân tích tự động theo ngữ cảnh tin nhắn.",
    };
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

export async function suggestConversationReply(conversationId: string): Promise<ReplyDraft | null> {
  const conversation = await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: { messages: { orderBy: { sentAt: "desc" }, take: 5 } },
  });
  if (!conversation) return null;

  const lastCustomerMessage = conversation.messages.find((message) => message.senderType === "CUSTOMER");
  const content = lastCustomerMessage?.content ?? "Khách hàng cần hỗ trợ";
  const [{ kbContext, matchedCitations }, orderCard, tone] = await Promise.all([
    retrieveRelevantKB(conversation.brandId, content),
    findMentionedOrder(content, conversation.brandId),
    prisma.brandTone.findFirst({ where: { brandId: conversation.brandId, isDefault: true } }),
  ]);
  return generateReply(content, kbContext, tone?.personaName ?? "Thân thiện", orderCard, matchedCitations);
}

async function generateReply(
  customerMessage: string,
  kbContext: string,
  brandTone: string,
  orderCard?: OrderCardData | null,
  matchedCitations: string[] = []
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
    const cleaned = raw.replace(/```json|```/gi, "").trim();
    const parsed = replySchema.parse(JSON.parse(cleaned));

    // Nếu là mock fallback từ llm-client (không có API key), tự tạo câu trả lời thông minh theo dữ liệu thật từ DB
    const isMockResponse =
      typeof parsed.draft_reply === "string" &&
      parsed.draft_reply.includes("Chúng tôi đã ghi nhận yêu cầu và sẽ phản hồi sớm nhất");

    if (isMockResponse) {
      return buildGroundedFallbackReply(customerMessage, brandTone, orderCard, matchedCitations);
    }

    const citations: string[] =
      Array.isArray(parsed.citations) && parsed.citations.length > 0
        ? parsed.citations
        : matchedCitations;

    return {
      draftReply: parsed.draft_reply ?? parsed.draftReply ?? "Cảm ơn bạn đã liên hệ Lumina Skincare!",
      citations,
      suggestedAction: parsed.suggested_action ?? parsed.suggestedAction ?? "Kiểm tra và phản hồi khách hàng",
      orderCard: orderCard ?? null,
    };
  } catch {
    console.warn("[AI Service] Invalid draft response; using fallback");
    return buildGroundedFallbackReply(customerMessage, brandTone, orderCard, matchedCitations);
  }
}

function buildGroundedFallbackReply(
  customerMessage: string,
  brandTone: string,
  orderCard?: OrderCardData | null,
  matchedCitations: string[] = []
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

  if (customerMessage.toLowerCase().includes("đổi") || customerMessage.toLowerCase().includes("kích ứng")) {
    return {
      draftReply: `${greeting} Theo Chính sách Đổi trả 1-đổi-1 trong 7 ngày của Lumina Skincare, nếu sản phẩm gặp lỗi bao bì hoặc da bị kích ứng (có hình ảnh trong 7 ngày kể từ khi nhận), bên em hỗ trợ đổi sản phẩm mới tận nhà và MIỄN PHÍ 100% cước vận chuyển 2 chiều ạ. Anh/chị cho em xin mã đơn hàng (ví dụ #ORD-101) để em tạo phiếu hỗ trợ ngay nhé!`,
      citations: matchedCitations.length > 0 ? matchedCitations : ["Nguồn: Chính sách Đổi trả 1-đổi-1 trong 7 ngày"],
      suggestedAction: "Xin mã đơn hàng và hình ảnh tình trạng sản phẩm/da để tạo phiếu đổi trả",
      orderCard: null,
    };
  }

  return {
    draftReply: `${greeting} Cảm ơn anh/chị đã nhắn tin cho Lumina Skincare. Em đã tiếp nhận thông tin và kiểm tra theo chính sách của shop. Anh/chị có thể cung cấp thêm mã đơn hàng (ví dụ #ORD-102) để em tra cứu chính xác nhất cho mình ạ!`,
    citations: matchedCitations,
    suggestedAction: "Xác nhận nhu cầu và tra cứu mã đơn nếu cần",
    orderCard: null,
  };
}
