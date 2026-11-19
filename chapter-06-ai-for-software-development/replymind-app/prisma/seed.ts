import {
  PrismaClient, BrandStatus, UserStatus, Role, ToneType,
  Channel, ConversationStatus, PriorityLevel, IntentType,
  SentimentType, MessageSender, OrderStatus,
} from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("🔄 Bắt đầu nạp dữ liệu Demo cho ReplyMind Chapter 6...");
  const demoHash = await bcrypt.hash(process.env.REPLYMIND_DEMO_PASSWORD ?? randomBytes(24).toString("hex"), 10);

  // 1. Brand
  const brand = await prisma.brand.upsert({
    where: { code: "lumina-skincare" },
    update: { name: "Lumina Skincare", status: BrandStatus.ACTIVE },
    create: {
      name: "Lumina Skincare",
      code: "lumina-skincare",
      logoUrl: "https://images.unsplash.com/photo-1556228720-195a672e8a03?w=120&auto=format&fit=crop&q=80",
      status: BrandStatus.ACTIVE,
    },
  });
  console.log(`✅ Brand: ${brand.name} (${brand.id})`);

  // 2. Users (4 accounts)
  await prisma.user.upsert({
    where: { email: "admin@lumina.vn" },
    update: { fullName: "Trần Quản Trị", role: Role.ADMIN, brandId: brand.id, passwordHash: demoHash, status: UserStatus.ACTIVE },
    create: { email: "admin@lumina.vn", passwordHash: demoHash, fullName: "Trần Quản Trị", role: Role.ADMIN, brandId: brand.id, status: UserStatus.ACTIVE },
  });
  const manager = await prisma.user.upsert({
    where: { email: "manager@lumina.vn" },
    update: { fullName: "Lê Trưởng Nhóm", role: Role.MANAGER, brandId: brand.id, passwordHash: demoHash, status: UserStatus.ACTIVE },
    create: { email: "manager@lumina.vn", passwordHash: demoHash, fullName: "Lê Trưởng Nhóm", role: Role.MANAGER, brandId: brand.id, status: UserStatus.ACTIVE },
  });
  const agent = await prisma.user.upsert({
    where: { email: "agent@lumina.vn" },
    update: { fullName: "Nguyễn Nhân Viên", role: Role.AGENT, brandId: brand.id, passwordHash: demoHash, status: UserStatus.ACTIVE },
    create: { email: "agent@lumina.vn", passwordHash: demoHash, fullName: "Nguyễn Nhân Viên", role: Role.AGENT, brandId: brand.id, status: UserStatus.ACTIVE },
  });
  await prisma.user.upsert({
    where: { email: "customer@lumina.vn" },
    update: { fullName: "Khách Hàng Demo", role: Role.CUSTOMER, brandId: brand.id, passwordHash: demoHash, status: UserStatus.ACTIVE, phone: "0900000103" },
    create: { email: "customer@lumina.vn", passwordHash: demoHash, fullName: "Khách Hàng Demo", role: Role.CUSTOMER, brandId: brand.id, status: UserStatus.ACTIVE, phone: "0900000103" },
  });
  for (const profile of [
    { email: "an@lumina.vn", fullName: "Nguyễn Văn An", phone: "0912345678", customerTier: "STANDARD" as const },
    { email: "mai.tran@gmail.com", fullName: "Trần Thị Mai", phone: "0900000101", customerTier: "VIP" as const },
  ]) {
    const data = { ...profile, brandId: brand.id, passwordHash: demoHash, role: Role.CUSTOMER, status: UserStatus.ACTIVE };
    await prisma.user.upsert({ where: { email: profile.email }, create: data, update: data });
  }
  console.log("✅ 6 tài khoản demo, gồm 3 khách hàng có đơn mẫu");

  // 3. Brand Tone
  const existingTone = await prisma.brandTone.findFirst({ where: { brandId: brand.id } });
  if (!existingTone) {
    await prisma.brandTone.create({
      data: {
        brandId: brand.id,
        personaName: "Thân thiện & Tận tâm D2C",
        toneType: ToneType.FRIENDLY,
        primaryPronoun: "Shop / Em",
        customerPronoun: "Dạ Bạn / Quý khách",
        dosGuidelines: JSON.stringify([
          "Chào hỏi niềm nở, dạ thưa lễ phép",
          "Chủ động nhận lỗi và đồng cảm khi có sự cố",
          "Trích dẫn chính xác chính sách công khai",
          "Kết thúc bằng lời chúc chu đáo",
        ]),
        dontsGuidelines: JSON.stringify([
          "Không tranh cãi hoặc đổ lỗi cho khách",
          "Không hứa đền bù vượt thẩm quyền",
          "Không trả lời cộc lốc hoặc dùng thuật ngữ khó hiểu",
        ]),
        isDefault: true,
      },
    });
  }
  console.log(`✅ Brand Tone: Thân thiện & Tận tâm`);

  // 4. Knowledge Base
  const kbData = [
    {
      category: "Đổi trả", title: "Chính sách Đổi trả 1-đổi-1 trong 7 ngày",
      keywords: ["đổi trả", "kích ứng", "lỗi bao bì", "1 đổi 1", "7 ngày"],
      content: `1. Điều kiện áp dụng:\n- Sản phẩm gặp sự cố bao bì (nứt vỡ, hỏng vòi xịt, rò rỉ nắp).\n- Khách bị kích ứng mẩn đỏ (kèm hình ảnh trong 7 ngày).\n2. Quy trình:\n- Lumina gửi shipper giao sản phẩm mới và thu hồi cũ đồng thời.\n- MIỄN PHÍ 100% cước vận chuyển 2 chiều.`,
    },
    {
      category: "Vận chuyển", title: "Biểu phí & Thời gian Vận chuyển Toàn quốc",
      keywords: ["vận chuyển", "phí ship", "giao hàng", "freeship", "hỏa tốc"],
      content: `1. Cước phí:\n- Freeship toàn quốc cho đơn từ 300.000đ.\n- Đơn dưới 300.000đ: đồng giá 25.000đ.\n2. Thời gian:\n- HN & HCM: 24-48h.\n- Tỉnh khác: 2-4 ngày.\n- Hỏa tốc 4h nội thành: +30.000đ.`,
    },
    {
      category: "Hoàn tiền", title: "Quy trình Hoàn tiền & Bồi hoàn",
      keywords: ["hoàn tiền", "chuyển khoản", "bồi hoàn", "hủy đơn", "24h"],
      content: `1. Trường hợp hoàn tiền:\n- Giao trễ quá 5 ngày và khách từ chối nhận.\n- Giao sai sản phẩm, hết hàng thay thế.\n2. Thời gian:\n- Chuyển khoản Napas 24/7: trong 24h.\n- Thẻ tín dụng/Ví: 3-5 ngày làm việc.`,
    },
    {
      category: "Hủy đơn", title: "Điều kiện & Hướng dẫn Hủy đơn hàng",
      keywords: ["hủy đơn", "ngừng giao", "đổi ý", "chưa gửi hàng"],
      content: `1. Chưa xuất kho: Hủy miễn phí bất kỳ lúc nào.\n2. Đang giao: Thông báo CSKH hoặc từ chối nhận bưu kiện. Lumina hỗ trợ thu hồi miễn phí.`,
    },
  ];

  for (const item of kbData) {
    const existing = await prisma.knowledgeBase.findFirst({ where: { brandId: brand.id, title: item.title } });
    if (!existing) {
      await prisma.knowledgeBase.create({
        data: { brandId: brand.id, category: item.category, title: item.title, content: item.content, keywords: item.keywords, isActive: true, createdBy: manager.id },
      });
    }
  }
  console.log(`✅ 4 bài KB: Đổi trả, Vận chuyển, Hoàn tiền, Hủy đơn`);

  // 5. Conversations (idempotent)
  const existingConv1 = await prisma.conversation.findFirst({ where: { brandId: brand.id, customerIdentifier: "0912345678" } });
  if (!existingConv1) {
    await prisma.conversation.create({
      data: {
        brandId: brand.id, customerName: "Nguyễn Văn An", customerIdentifier: "0912345678",
        channel: Channel.WEB_CHAT, assignedAgentId: agent.id, status: ConversationStatus.HUMAN_NEEDED,
        priority: PriorityLevel.URGENT, latestIntent: IntentType.COMPLAINT, latestSentiment: SentimentType.ANGRY,
        slaDeadline: new Date(Date.now() + 15 * 60 * 1000),
        messages: {
          create: [{
            brandId: brand.id, senderType: MessageSender.CUSTOMER,
            content: "Shop làm ăn kiểu gì thế này? Đơn #ORD-102 serum trị mụn đặt từ thứ 2 hẹn 2 ngày giao mà nay 4 ngày vẫn chưa thấy bưu tá gọi! Mai tôi đi công tác rồi, hôm nay không giao trước 17h thì hủy đơn hoàn tiền gấp cho tôi!",
            intent: IntentType.COMPLAINT, sentiment: SentimentType.ANGRY, priority: PriorityLevel.URGENT, confidence: 0.98,
            aiMetadata: { summary_reason: "Khách giận dữ đơn #ORD-102 giao trễ 4 ngày, yêu cầu giao trước 17h hoặc hoàn tiền gấp." },
          }],
        },
      },
    });
  }

  const existingConv2 = await prisma.conversation.findFirst({ where: { brandId: brand.id, customerIdentifier: "mai.tran@gmail.com" } });
  if (!existingConv2) {
    await prisma.conversation.create({
      data: {
        brandId: brand.id, customerName: "Trần Thị Mai", customerIdentifier: "mai.tran@gmail.com",
        channel: Channel.WEB_CHAT, assignedAgentId: agent.id, status: ConversationStatus.BOT_ACTIVE,
        priority: PriorityLevel.MEDIUM, latestIntent: IntentType.PRODUCT_INQUIRY, latestSentiment: SentimentType.NEUTRAL,
        slaDeadline: new Date(Date.now() + 60 * 60 * 1000),
        messages: {
          create: [{
            brandId: brand.id, senderType: MessageSender.CUSTOMER,
            content: "Chào shop, da mình thuộc tuýp dầu mụn nhạy cảm thì dùng Serum Niacinamide 10% bên shop có bị châm chích không ạ? Nếu lỡ mua về dùng mà da bị kích ứng thì shop có hỗ trợ đổi trả không bạn?",
            intent: IntentType.PRODUCT_INQUIRY, sentiment: SentimentType.NEUTRAL, priority: PriorityLevel.MEDIUM, confidence: 0.94,
            aiMetadata: { summary_reason: "Khách hỏi tư vấn sản phẩm cho da nhạy cảm và chính sách đổi trả khi kích ứng." },
          }],
        },
      },
    });
  }

  // 6. Orders for the helpdesk, AI Tool Calling and the evidence walkthrough.
  const ordersData = [
    {
      orderCode: "ORD-101",
      trackingNumber: "GHN-8829101",
      customerName: "Trần Thị Mai",
      customerIdentifier: "mai.tran@gmail.com",
      items: [{ name: "Sữa rửa mặt dịu nhẹ Lumina pH 5.5", qty: 1, price: 245000 }],
      totalAmount: 245000,
      status: OrderStatus.DELIVERED,
      shippingNote: "Đã giao thành công lúc 10:15 hôm qua",
      shippingAddress: "18 Đường Nguyễn Du, Quận Hải Châu, Đà Nẵng",
    },
    {
      orderCode: "ORD-102",
      trackingNumber: "GHN-8829456",
      customerName: "Nguyễn Văn An",
      customerIdentifier: "0912345678",
      items: [
        { name: "Serum Trị Mụn BHA 2% Lumina 30ml", qty: 1, price: 420000 },
        { name: "Kem Dưỡng Phục Hồi B5", qty: 1, price: 320000 },
      ],
      totalAmount: 740000,
      status: OrderStatus.SHIPPING,
      shippingNote: "Đang giao trễ 4 ngày tại bưu cục Cầu Giấy, Hà Nội",
      shippingAddress: "12 Đường Duy Tân, Quận Cầu Giấy, Hà Nội",
    },
    {
      orderCode: "ORD-103",
      trackingNumber: null,
      customerName: "Khách Hàng Demo",
      customerIdentifier: "customer@lumina.vn",
      items: [{ name: "Kem Chống Nắng Phổ Rộng SPF50+ 50ml", qty: 2, price: 350000 }],
      totalAmount: 700000,
      status: OrderStatus.PENDING,
      shippingNote: "Chờ xác nhận đóng gói tại kho TP.HCM",
      shippingAddress: "25 Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh",
    },
    {
      orderCode: "ORD-104",
      trackingNumber: "VTP-7731209",
      customerName: "Khách Hàng Demo",
      customerIdentifier: "customer@lumina.vn",
      items: [{ name: "Serum Vitamin C 15% Sáng Da", qty: 1, price: 480000 }],
      totalAmount: 480000,
      status: OrderStatus.DELIVERED,
      shippingNote: "Đã giao thành công cách đây 3 ngày",
      shippingAddress: "25 Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh",
    },
    {
      orderCode: "ORD-1024",
      trackingNumber: null,
      customerName: "Khách Hàng Demo",
      customerIdentifier: "customer@lumina.vn",
      items: [
        { name: "Serum Niacinamide 10%", qty: 1, price: 380000 },
        { name: "Kem Dưỡng Phục Hồi B5", qty: 1, price: 320000 },
      ],
      totalAmount: 700000,
      status: OrderStatus.PENDING,
      shippingNote: "Đã nhận đơn, đang chuẩn bị sản phẩm tại kho TP.HCM",
      shippingAddress: "25 Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh",
    },
  ];

  for (const ord of ordersData) {
    await prisma.order.upsert({
      where: { orderCode: ord.orderCode },
      update: {},
      create: {
        brandId: brand.id,
        orderCode: ord.orderCode,
        trackingNumber: ord.trackingNumber,
        customerName: ord.customerName,
        customerIdentifier: ord.customerIdentifier,
        items: ord.items,
        totalAmount: ord.totalAmount,
        status: ord.status,
        shippingNote: ord.shippingNote,
        shippingAddress: ord.shippingAddress,
      },
    });
    await prisma.order.updateMany({
      where: { brandId: brand.id, orderCode: ord.orderCode, shippingAddress: null },
      data: { shippingAddress: ord.shippingAddress },
    });
  }

  console.log("✅ 5 đơn mẫu, gồm ORD-1024 cho kịch bản chụp minh chứng");
  console.log("\n🎉 Hoàn tất nạp dữ liệu Demo nâng cấp cho ReplyMind Chapter 6!");
}

main()
  .catch((e) => { console.error("❌ Lỗi Seed:", e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });

