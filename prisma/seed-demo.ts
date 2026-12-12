/** Isolated, synthetic presentation data. Never overwrites an unrelated record. */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFile, writeFile, rename } from "node:fs/promises";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { createDbClient } from "../scripts/db-client.mjs";

const brandCode = "LUMIERE_PRESENTATION";
const adminEmail = "linh.tran@lumieregoods.vn";
const customerEmail = "hoangminh.ng@outlook.com";
const phone = "0905123456";
const code = "SPX-938210";
const id = (name: string): string => {
  const hex = createHash("sha256").update(`replymind-presentation-v1:${name}`).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20)}`;
};
const ids = {
  brand: id("brand"), admin: id("admin"), customer: id("customer"),
  products: [id("linen"), id("tote"), id("merino"), id("backpack")],
  orders: [id("spx"), id("web1045"), id("web1038")],
  policies: [id("address-policy"), id("warranty-policy"), id("refund-policy")],
  conversations: [id("ticket-ha"), id("ticket-bao"), id("ticket-lan")],
  messages: [id("message-ha"), id("note-ha"), id("message-bao"), id("message-lan")],
};
const db = createDbClient();
const clean = process.argv.includes("--clean");
const localPath = ".env.local";
const localTempPath = ".env.local.seed-tmp";
const localValues = z.object({
  DEMO_ADMIN_PASSWORD: z.string().min(12).refine(value => Buffer.byteLength(value, "utf8") <= 72),
  DEMO_CUSTOMER_PASSWORD: z.string().min(12).refine(value => Buffer.byteLength(value, "utf8") <= 72),
});
const products = [
  { name: "Áo Sơ Mi Linen Cổ Điển (Navy, L)", category: "Trang phục", shortCode: "LINEN-NAVY-L", price: 650000, stock: 24, description: "Áo linen thoáng nhẹ, cổ sơ mi cổ điển, phù hợp mặc hằng ngày.", palette: "navy", packageColor: "navy", style: "shirt" },
  { name: "Túi Tote Canvas Tối Giản", category: "Phụ kiện", shortCode: "TOTE-CANVAS", price: 290000, stock: 36, description: "Túi canvas có quai chắc chắn và ngăn rộng cho đồ dùng thường ngày.", palette: "cream", packageColor: "cream", style: "bag" },
  { name: "Áo Thun Merino Hằng Ngày", category: "Trang phục", shortCode: "MERINO-TEE", price: 390000, stock: 42, description: "Áo thun sợi merino mềm mại, dễ phối và thoáng khi mặc.", palette: "grey", packageColor: "grey", style: "shirt" },
  { name: "Balo Công Nghệ Urban", category: "Phụ kiện", shortCode: "URBAN-PACK", price: 1250000, stock: 18, description: "Balo gọn nhẹ có ngăn đựng máy tính và vật dụng cá nhân.", palette: "black", packageColor: "black", style: "bag" },
];
const policies = [
  { category: "Đơn hàng", title: "Chính sách đổi địa chỉ và hủy đơn", content: "Đơn website ở trạng thái PENDING hoặc PAID có thể được đổi địa chỉ hoặc hủy khi còn cho phép tự thao tác. Đơn SHIPPED hoặc OUT_FOR_DELIVERY và đơn từ sàn cần nhân viên kiểm tra trên kênh gốc.", keywords: ["đổi địa chỉ", "hủy đơn", "giao hàng"] },
  { category: "Bảo hành và đổi size", title: "Chính sách bảo hành và đổi size trong 14 ngày", content: "Yêu cầu đổi size được tiếp nhận trong 14 ngày từ khi giao hàng, áp dụng cho website và kênh thương mại điện tử sau khi xác nhận thông tin mua hàng. Sản phẩm cần còn nguyên nhãn và chưa qua sử dụng. Hạn bảo hành phụ thuộc thông tin ghi trên đơn; nhân viên xác nhận điều kiện thực tế.", keywords: ["bảo hành", "đổi size", "đổi trả", "14 ngày"] },
  { category: "Hoàn tiền", title: "Chính sách hoàn tiền và hỗ trợ ưu đãi", content: "Nhân viên xem xét yêu cầu hoàn tiền sau khi xác minh đơn hàng và tình trạng sản phẩm. Hoàn tiền và mã ưu đãi chỉ được thực hiện sau khi được phê duyệt; mã ưu đãi không được cấp tự động.", keywords: ["hoàn tiền", "ưu đãi", "hoàn trả"] },
];

async function readLocalConfig(): Promise<string> {
  try { return await readFile(localPath, "utf8"); }
  catch (error) { if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") return ""; throw error; }
}
function replaceValue(text: string, key: string, value: string): string {
  const line = `${key}=${value}`;
  const pattern = new RegExp(`^\\s*${key}=.*$`, "gm");
  return pattern.test(text) ? text.replace(pattern, line) : `${text.replace(/\s*$/, "\n")}${line}\n`;
}
async function updateLocalConfig(): Promise<void> {
  try { execFileSync("git", ["check-ignore", "-q", localPath], { stdio: "ignore" }); }
  catch { throw new Error(".env.local chưa được Git bỏ qua; từ chối ghi cấu hình."); }
  let text = await readLocalConfig();
  const values: Record<string, string> = {
    DEMO_BASE_URL: process.env.DEMO_BASE_URL || "http://127.0.0.1:3000",
    DEMO_CUSTOMER_EMAIL: customerEmail,
    DEMO_ADMIN_EMAIL: adminEmail,
    DEMO_ORDER_CODE: code,
    DEMO_ORDER_CONTACT: phone,
    REPLYMIND_BRAND_CODE: brandCode,
  };
  for (const [key, value] of Object.entries(values)) text = replaceValue(text, key, value);
  await writeFile(localTempPath, text, { encoding: "utf8", mode: 0o600 });
  await rename(localTempPath, localPath);
}
async function seed(): Promise<void> {
  try { execFileSync("git", ["check-ignore", "-q", localPath], { stdio: "ignore" }); }
  catch { throw new Error(".env.local chưa được Git bỏ qua; từ chối ghi dữ liệu."); }
  const secrets = localValues.safeParse(process.env);
  if (!secrets.success) throw new Error("Cần DEMO_ADMIN_PASSWORD và DEMO_CUSTOMER_PASSWORD trong .env.local (tối thiểu 12 ký tự).");
  const existingCode = process.env.REPLYMIND_BRAND_CODE;
  if (existingCode && existingCode !== brandCode) throw new Error("REPLYMIND_BRAND_CODE đã chọn thương hiệu khác; từ chối tự ghi đè cấu hình.");
  const [adminHash, customerHash] = await Promise.all([bcrypt.hash(secrets.data.DEMO_ADMIN_PASSWORD, 12), bcrypt.hash(secrets.data.DEMO_CUSTOMER_PASSWORD, 12)]);
  const deliveredAt = new Date(Date.now() - 2 * 86400000);
  const warrantyUntil = new Date(Date.now() + 30 * 86400000);
  await db.$transaction(async tx => {
    const [brandCollision, brandById, accountCollisions, orderCollisions] = await Promise.all([
      tx.brand.findUnique({ where: { code: brandCode }, select: { id: true } }),
      tx.brand.findUnique({ where: { id: ids.brand }, select: { code: true } }),
      tx.user.findMany({ where: { email: { in: [adminEmail, customerEmail] } }, select: { id: true, email: true } }),
      tx.order.findMany({ where: { orderCode: { in: [code, "WEB-1045", "WEB-1038"] } }, select: { id: true, orderCode: true } }),
    ]);
    if (brandCollision && brandCollision.id !== ids.brand) throw new Error("Mã thương hiệu đã thuộc dữ liệu khác; không ghi đè.");
    if (brandById && brandById.code !== brandCode) throw new Error("Mã định danh thương hiệu đã được dùng; không ghi đè.");
    if (accountCollisions.some(account => account.id !== (account.email === adminEmail ? ids.admin : ids.customer))) throw new Error("Email tài khoản đã tồn tại ngoài bộ khởi tạo; không ghi đè.");
    if (orderCollisions.some(order => !ids.orders.includes(order.id))) throw new Error("Mã đơn đã tồn tại ngoài bộ khởi tạo; không ghi đè.");
    await tx.brand.upsert({ where: { id: ids.brand }, create: { id: ids.brand, code: brandCode, name: "Lumière Goods" }, update: {} });
    await tx.user.upsert({ where: { id: ids.admin }, create: { id: ids.admin, brandId: ids.brand, email: adminEmail, passwordHash: adminHash, fullName: "Trần Khánh Linh", role: "ADMIN" }, update: {} });
    await tx.user.upsert({ where: { id: ids.customer }, create: { id: ids.customer, brandId: ids.brand, email: customerEmail, passwordHash: customerHash, fullName: "Nguyễn Hoàng Minh", phone, role: "CUSTOMER" }, update: {} });
    for (const [i, product] of products.entries()) await tx.product.upsert({ where: { id: ids.products[i] }, create: { id: ids.products[i], brandId: ids.brand, ...product }, update: {} });
    const customer = { brandId: ids.brand, customerName: "Nguyễn Hoàng Minh", customerIdentifier: customerEmail, customerEmail, customerPhone: phone };
    await tx.order.upsert({ where: { id: ids.orders[0] }, create: { ...customer, id: ids.orders[0], orderCode: code, platform: "SHOPEE", status: "OUT_FOR_DELIVERY", items: [{ name: products[0].name, qty: 1, price: 650000 }], totalAmount: 650000, shippingAddress: "120 Lê Lợi, Quận 1, TP.HCM", warrantyUntil }, update: {} });
    await tx.order.upsert({ where: { id: ids.orders[1] }, create: { ...customer, id: ids.orders[1], customerId: ids.customer, orderCode: "WEB-1045", platform: "WEBSITE", status: "PAID", canSelfModify: true, items: [{ name: products[3].name, qty: 1, price: 1250000 }], totalAmount: 1250000, shippingAddress: "456 Nguyễn Trãi, Quận 1, TP.HCM" }, update: {} });
    await tx.order.upsert({ where: { id: ids.orders[2] }, create: { ...customer, id: ids.orders[2], customerId: ids.customer, orderCode: "WEB-1038", platform: "WEBSITE", status: "DELIVERED", items: [{ name: products[2].name, qty: 2, price: 390000 }], totalAmount: 780000, deliveredAt, warrantyUntil }, update: {} });
    for (const [i, policy] of policies.entries()) await tx.knowledgeBase.upsert({ where: { id: ids.policies[i] }, create: { id: ids.policies[i], brandId: ids.brand, ...policy }, update: {} });
    const tickets = [
      { customerName: "Phạm Thu Hà", customerIdentifier: "thuha@example.invalid", status: "HUMAN_NEEDED" as const, latestSentiment: "FRUSTRATED" as const, aiSummary: "Minh họa: khách cần nhân viên kiểm tra tình trạng giao hàng." },
      { customerName: "Lê Quốc Bảo", customerIdentifier: "quocbao@example.invalid", status: "BOT_ACTIVE" as const, latestSentiment: "NEUTRAL" as const, aiSummary: "Minh họa: khách hỏi về chính sách đổi size." },
      { customerName: "Nguyễn Mai Lan", customerIdentifier: "mailan@example.invalid", status: "OPEN" as const, latestSentiment: "NEUTRAL" as const, aiSummary: "Minh họa: khách cần tư vấn bảo quản sản phẩm." },
    ];
    for (const [i, ticket] of tickets.entries()) await tx.conversation.upsert({ where: { id: ids.conversations[i] }, create: { id: ids.conversations[i], brandId: ids.brand, platform: "WEBSITE", ...ticket }, update: {} });
    const messages = [
      { conversationId: ids.conversations[0], senderType: "CUSTOMER" as const, content: "Cho mình hỏi khi nào đơn sẽ được giao ạ?" },
      { conversationId: ids.conversations[0], senderType: "INTERNAL_NOTE" as const, content: "Nội dung minh họa: cần nhân viên kiểm tra tình trạng vận chuyển." },
      { conversationId: ids.conversations[1], senderType: "CUSTOMER" as const, content: "Mình muốn hỏi chính sách đổi size của cửa hàng." },
      { conversationId: ids.conversations[2], senderType: "CUSTOMER" as const, content: "Nhờ cửa hàng hướng dẫn cách bảo quản áo nhé." },
    ];
    for (const [i, message] of messages.entries()) await tx.message.upsert({ where: { id: ids.messages[i] }, create: { id: ids.messages[i], brandId: ids.brand, ...message }, update: {} });
  }, { maxWait: 15000, timeout: 90000 });
  await updateLocalConfig();
  console.log("Đã khởi tạo dữ liệu tổng hợp trong thương hiệu riêng và cập nhật .env.local. Không tạo nhật ký gọi công cụ giả.");
}

async function cleanup(): Promise<void> {
  await db.$transaction(async tx => {
    const brand = await tx.brand.findUnique({ where: { id: ids.brand }, select: { code: true } });
    if (!brand) return;
    if (brand.code !== brandCode) throw new Error("Thương hiệu không khớp bộ dữ liệu; từ chối dọn dẹp.");
    const checks = await Promise.all([
      tx.user.count({ where: { brandId: ids.brand, id: { notIn: [ids.admin, ids.customer] } } }),
      tx.product.count({ where: { brandId: ids.brand, id: { notIn: ids.products } } }),
      tx.order.count({ where: { brandId: ids.brand, id: { notIn: ids.orders } } }),
      tx.knowledgeBase.count({ where: { brandId: ids.brand, id: { notIn: ids.policies } } }),
      tx.conversation.count({ where: { brandId: ids.brand, id: { notIn: ids.conversations } } }),
      tx.message.count({ where: { brandId: ids.brand, id: { notIn: ids.messages } } }),
      tx.refundTicket.count({ where: { brandId: ids.brand } }),
      tx.afterSalesRequest.count({ where: { brandId: ids.brand } }),
      tx.aIFeedback.count({ where: { brandId: ids.brand } }),
      tx.aiToolCall.count({ where: { brandId: ids.brand } }),
      tx.brandTone.count({ where: { brandId: ids.brand } }),
      tx.platformIntegration.count({ where: { brandId: ids.brand } }),
      tx.orderClaimAttempt.count({ where: { brandId: ids.brand } }),
      tx.order.count({ where: { brandId: { not: ids.brand }, customerId: { in: [ids.admin, ids.customer] } } }),
      tx.conversation.count({ where: { brandId: { not: ids.brand }, OR: [{ customerId: { in: [ids.admin, ids.customer] } }, { assignedAgentId: { in: [ids.admin, ids.customer] } }] } }),
      tx.message.count({ where: { brandId: { not: ids.brand }, senderId: { in: [ids.admin, ids.customer] } } }),
      tx.knowledgeBase.count({ where: { brandId: { not: ids.brand }, createdBy: { in: [ids.admin, ids.customer] } } }),
      tx.aIFeedback.count({ where: { brandId: { not: ids.brand }, agentId: { in: [ids.admin, ids.customer] } } }),
      tx.externalCustomerIdentity.count({ where: { userId: { in: [ids.admin, ids.customer] } } }),
      tx.message.count({ where: { conversationId: { in: ids.conversations }, id: { notIn: ids.messages } } }),
      tx.refundTicket.count({ where: { orderId: { in: ids.orders } } }),
      tx.afterSalesRequest.count({ where: { orderId: { in: ids.orders } } }),
      tx.aIFeedback.count({ where: { OR: [{ conversationId: { in: ids.conversations } }, { messageId: { in: ids.messages } }] } }),
    ]);
    if (checks.some(Boolean)) throw new Error("Thương hiệu chứa dữ liệu phát sinh ngoài bộ khởi tạo; dừng để tránh xóa nhầm. Hãy kiểm tra các bản ghi liên quan trước.");
    await tx.message.deleteMany({ where: { brandId: ids.brand, id: { in: ids.messages } } });
    await tx.conversation.deleteMany({ where: { brandId: ids.brand, id: { in: ids.conversations } } });
    await tx.order.deleteMany({ where: { brandId: ids.brand, id: { in: ids.orders } } });
    await tx.knowledgeBase.deleteMany({ where: { brandId: ids.brand, id: { in: ids.policies } } });
    await tx.product.deleteMany({ where: { brandId: ids.brand, id: { in: ids.products } } });
    await tx.user.deleteMany({ where: { brandId: ids.brand, id: { in: [ids.admin, ids.customer] } } });
    await tx.brand.deleteMany({ where: { id: ids.brand, code: brandCode } });
  }, { maxWait: 15000, timeout: 90000 });
  console.log("Đã dọn các bản ghi khởi tạo nếu tồn tại. .env.local được giữ nguyên để tránh xóa cấu hình của bạn.");
}

(clean ? cleanup() : seed()).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Không thể thực hiện thao tác database.");
  process.exitCode = 1;
}).finally(async () => { await db.$disconnect(); });
