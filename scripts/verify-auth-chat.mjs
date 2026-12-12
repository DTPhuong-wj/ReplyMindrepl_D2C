/** Integration check against a real ReplyMind server and database; creates test records. */
import { randomBytes } from "node:crypto";
import { createDbClient } from "./db-client.mjs";
import { request } from "playwright";

const baseURL = process.env.AUTH_TEST_BASE_URL ?? "http://127.0.0.1:3000";
const adminEmail = process.env.SEED_ADMIN_EMAIL;
const adminPassword = process.env.SEED_ADMIN_PASSWORD;
const otherEmail = process.env.SEED_USER2_EMAIL;
const otherPassword = process.env.SEED_USER2_PASSWORD;
if (!adminEmail || !adminPassword || !otherEmail || !otherPassword) throw new Error("Thiếu cấu hình tài khoản kiểm thử.");

const db = createDbClient();
const admin = await request.newContext({ baseURL, timeout: 90000 });
const customer = await request.newContext({ baseURL, timeout: 90000 });
const other = await request.newContext({ baseURL, timeout: 90000 });
const email = `integration-${randomBytes(8).toString("hex")}@replymind.test`;
const password = randomBytes(24).toString("base64url");
const marker = randomBytes(5).toString("hex");
function expect(condition, message) { if (!condition) throw new Error(message); }

try {
  let response = await customer.post("/api/auth/register", { data: { email, password, fullName: "Khách kiểm thử đăng ký", role: "admin" } });
  expect(response.status() === 400, "Cho phép chỉ định quyền khi đăng ký");
  response = await customer.post("/api/auth/register", { data: { email, password, fullName: "Khách kiểm thử đăng ký" } });
  expect(response.status() === 201, `Đăng ký thất bại: ${response.status()}`);
  const registered = await response.json();
  expect(registered.user.role === "user" && !Object.hasOwn(registered.user, "passwordHash"), "Thông tin đăng ký không hợp lệ");
  response = await customer.post("/api/auth/register", { data: { email, password, fullName: "Khách kiểm thử đăng ký" } });
  expect(response.status() === 409, "Chưa chặn email trùng");
  expect((await customer.get("/api/conversations")).status() === 403, "Khách có quyền đọc inbox quản trị");
  response = await customer.post("/api/conversations", { data: {} });
  expect(response.ok(), `Không tạo được hội thoại (HTTP ${response.status()})`);
  const conversation = await response.json();
  const customerText = `Tin nhắn kiểm thử ${marker}`;
  response = await customer.post("/api/messages", { data: { conversationId: conversation.id, senderType: "CUSTOMER", content: customerText } });
  expect(response.status() === 201, "Không gửi được tin nhắn khách");
  response = await other.post("/api/auth/login", { data: { email: otherEmail, password: otherPassword } });
  expect(response.ok(), "Không đăng nhập được khách thứ hai");
  expect((await other.get(`/api/messages?audience=customer&conversationId=${encodeURIComponent(conversation.id)}`)).status() === 404, "Khách khác đọc được hội thoại");
  response = await admin.post("/api/auth/login", { data: { email: adminEmail, password: adminPassword } });
  expect(response.ok() && (await response.json()).user.role === "admin", "Không đăng nhập được admin");
  const ticketsResponse = await admin.get("/api/conversations");
  expect(ticketsResponse.ok() && (await ticketsResponse.json()).some((ticket) => ticket.id === conversation.id), "Inbox không có hội thoại khách");
  const adminText = `Phản hồi kiểm thử ${marker}`;
  response = await admin.post("/api/messages", { data: { conversationId: conversation.id, senderType: "AGENT", content: adminText } });
  expect(response.status() === 201, "Không gửi được tin nhắn admin");
  response = await customer.get(`/api/messages?audience=customer&conversationId=${encodeURIComponent(conversation.id)}`);
  const messages = await response.json();
  expect(messages.some((item) => item.content === customerText) && messages.some((item) => item.content === adminText), "Tin nhắn hai chiều chưa đồng bộ");
  const stored = await db.conversation.findUnique({ where: { id: conversation.id }, include: { messages: true } });
  expect(stored?.customerId === registered.user.id && stored.messages.some((m) => m.content === customerText && m.senderId === registered.user.id) && stored.messages.some((m) => m.content === adminText && m.senderType === "AGENT" && m.senderId), "Cơ sở dữ liệu chưa lưu đúng tài khoản hoặc tin nhắn");
  const storage = await customer.storageState();
  const sessionCookie = storage.cookies.find((cookie) => cookie.name === "replymind_customer");
  expect(Boolean(sessionCookie), "Không có cookie phiên khách");
  response = await customer.post("/api/auth/logout?audience=customer");
  expect(response.ok() && (await customer.get("/api/auth/me?audience=customer")).status() === 401, "Đăng xuất không thành công");
  const replay = await request.newContext({ baseURL, timeout: 90000, extraHTTPHeaders: { Cookie: `${sessionCookie.name}=${sessionCookie.value}` } });
  try { expect((await replay.get("/api/auth/me?audience=customer")).status() === 401, "Phiên đã đăng xuất vẫn dùng được"); } finally { await replay.dispose(); }
  response = await customer.post("/api/auth/login", { data: { email, password } });
  expect(response.ok() && (await response.json()).user.role === "user", "Không đăng nhập lại được sau đăng ký");
  console.log("Đạt: đăng ký, phân quyền, cách ly hội thoại, chat hai chiều, database và thu hồi phiên.");
} finally {
  await Promise.all([customer.dispose(), admin.dispose(), other.dispose(), db.$disconnect()]);
}
