/** Record an authenticated demo against real ReplyMind data. No data is seeded. */
import nextEnv from "@next/env";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { chromium, request } from "playwright";
import { mkdir, rm, writeFile } from "node:fs/promises";
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import path from "node:path";

nextEnv.loadEnvConfig(process.cwd());
const required = ["DATABASE_URL", "DEMO_CUSTOMER_EMAIL", "DEMO_CUSTOMER_PASSWORD", "DEMO_ADMIN_EMAIL", "DEMO_ADMIN_PASSWORD", "DEMO_ORDER_CODE", "DEMO_ORDER_CONTACT"];
const missing = required.filter(name => !process.env[name]);
if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) missing.push("OPENAI_API_KEY hoặc GEMINI_API_KEY");
if (missing.length) { console.error(`Thiếu cấu hình: ${missing.join(", ")}. Không bắt đầu quay.`); process.exit(1); }
let baseURL = process.env.DEMO_BASE_URL || "http://127.0.0.1:3000";
const databaseUrl = new URL(process.env.DATABASE_URL);
if (process.env.SUPABASE_DB_CA_CERT) databaseUrl.searchParams.delete("sslmode");
const adapter = new PrismaPg({ connectionString: databaseUrl.toString(), max: 1, ...(process.env.SUPABASE_DB_CA_CERT ? { ssl: { ca: process.env.SUPABASE_DB_CA_CERT.replace(/\\n/g, "\n"), rejectUnauthorized: true } } : {}) });
const db = new PrismaClient({ adapter });
let browser, context, api, video, conversationId, server;
const errors = [];
const target = path.resolve("docs/demo/replymind-d2c-demo.webm");
const timestamps = [];
let videoStart = 0;
const delay = async page => page.waitForTimeout(1800);
const scene = async (page, number, earliest) => {
  const elapsed = (Date.now() - videoStart) / 1000;
  if (elapsed < earliest) await page.waitForTimeout((earliest - elapsed) * 1000);
  timestamps.push({ scene: number, startSec: Number(((Date.now() - videoStart) / 1000).toFixed(2)) });
  if (number <= 7) console.log(`Đang quay cảnh ${number}/7.`);
};
async function showPointer(page, locator) {
  await locator.waitFor({ state: "visible" });
  await locator.evaluate(element => element.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }));
  await page.waitForTimeout(800);
  const box = await locator.boundingBox();
  if (!box) throw new Error("Không xác định được vị trí phần tử cần thao tác.");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 22 });
}
async function click(page, locator) { await showPointer(page, locator); await locator.click(); await delay(page); }
async function type(page, locator, value) { await showPointer(page, locator); await locator.click(); await locator.fill(""); await locator.pressSequentially(value, { delay: 45 }); await delay(page); }
async function verifyAi() {
  const provider = (process.env.DEFAULT_LLM_PROVIDER || (process.env.OPENAI_API_KEY ? "openai" : "gemini")).toLowerCase();
  const isGemini = provider === "gemini";
  const model = process.env.GEMINI_MODEL || "gemini-flash-latest";
  if (isGemini && !/^[a-zA-Z0-9._-]+$/.test(model)) throw new Error("GEMINI_MODEL không hợp lệ.");
  const url = isGemini ? `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent` : "https://api.openai.com/v1/chat/completions";
  const headers = isGemini ? { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY || "" } : { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY || ""}` };
  const body = isGemini ? { contents: [{ parts: [{ text: "Trả lời ngắn: sẵn sàng." }] }], generationConfig: { maxOutputTokens: 32 } } : { model: "gpt-4o-mini", messages: [{ role: "user", content: "Say ready." }], max_tokens: 8 };
  let response;
  try { response = await fetch(url, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(45000) }); }
  catch (error) {
    if (process.env.DEMO_AI_FALLBACK === "true" && (error instanceof TypeError || (error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)))) {
      console.warn("[Fallback Demo Mode: network] AI không kết nối được; tiếp tục với dự phòng được gắn nhãn."); return;
    }
    throw error;
  }
  if (!response.ok && process.env.DEMO_AI_FALLBACK === "true" && [429, 502, 503, 504].includes(response.status)) {
    console.warn(`[Fallback Demo Mode: ${response.status}] Tiếp tục với dự phòng được gắn nhãn.`); return;
  }
  if (!response.ok) throw new Error(`Nhà cung cấp AI ${provider} không tạo được phản hồi (HTTP ${response.status}); kiểm tra khóa, model và hạn mức.`);
}
try {
  console.log("Đang kiểm tra tài khoản và dữ liệu PostgreSQL.");
  const customer = await db.user.findFirst({ where: { email: process.env.DEMO_CUSTOMER_EMAIL.toLowerCase(), role: "CUSTOMER", status: "ACTIVE" }, select: { id: true, brandId: true } });
  const admin = await db.user.findFirst({ where: { email: process.env.DEMO_ADMIN_EMAIL.toLowerCase(), role: "ADMIN", status: "ACTIVE" }, select: { brandId: true } });
  if (!customer || !admin || customer.brandId !== admin.brandId) throw new Error("Tài khoản khách và admin phải hoạt động và thuộc cùng thương hiệu.");
  const [productCount, policyCount, order, websiteOrder] = await Promise.all([
    db.product.count({ where: { brandId: customer.brandId, isActive: true, stock: { gt: 0 } } }),
    db.knowledgeBase.count({ where: { brandId: customer.brandId, isActive: true } }),
    db.order.findFirst({ where: { brandId: customer.brandId, orderCode: process.env.DEMO_ORDER_CODE.toUpperCase() }, select: { id: true, customerId: true, platform: true, status: true } }),
    db.order.findFirst({ where: { brandId: customer.brandId, customerId: customer.id, platform: "WEBSITE", status: { in: ["PENDING", "PAID"] } }, select: { id: true } }),
  ]);
  if (!productCount || !policyCount || !order || !websiteOrder || (order.customerId && order.customerId !== customer.id)) throw new Error("Thiếu sản phẩm, chính sách, đơn website chưa xuất kho hoặc đơn ngoài sàn phù hợp trong database thật.");
  if (order.platform === "WEBSITE" || !["SHIPPING", "SHIPPED", "OUT_FOR_DELIVERY"].includes(order.status)) throw new Error("Cần đơn ngoài website đang giao để trình diễn chuyển giao an toàn.");
  console.log("Đang kiểm tra khả năng sinh phản hồi AI.");
  await verifyAi();
  console.log("Đang kiểm tra máy chủ ứng dụng.");
  const url = new URL(baseURL);
  let reachable = false;
  if (["localhost", "127.0.0.1"].includes(url.hostname)) {
    const port = await new Promise((resolve, reject) => {
      const probe = createServer();
      probe.once("error", reject);
      probe.listen(0, "127.0.0.1", () => { const address = probe.address(); if (!address || typeof address === "string") { probe.close(); reject(new Error("Không chọn được cổng local.")); return; } probe.close(() => resolve(address.port)); });
    });
    baseURL = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [path.resolve("node_modules/next/dist/bin/next"), "dev", "-H", "127.0.0.1", "-p", String(port)], { cwd: process.cwd(), env: { ...process.env, REPLYMIND_BUILD_DIR: ".next-demo-record" }, stdio: ["ignore", "inherit", "inherit"], windowsHide: true });
    for (let i = 0; i < 60 && !reachable; i++) {
      await new Promise(resolve => setTimeout(resolve, 1000));
      reachable = await fetch(`${baseURL}/store`, { signal: AbortSignal.timeout(3000) }).then(response => response.ok).catch(() => false);
    }
  } else reachable = await fetch(`${baseURL}/store`, { signal: AbortSignal.timeout(3000) }).then(response => response.ok).catch(() => false);
  if (!reachable) throw new Error("Không kết nối được server ReplyMind.");
  api = await request.newContext({ baseURL });
  for (const prefix of ["DEMO_CUSTOMER", "DEMO_ADMIN"]) {
    const response = await api.post("/api/auth/login", { data: { email: process.env[`${prefix}_EMAIL`], password: process.env[`${prefix}_PASSWORD`] } });
    if (!response.ok()) throw new Error(`Không đăng nhập được ${prefix}; kiểm tra server và tài khoản.`);
  }
  const auth = await api.storageState();
  if (!auth.cookies.some(cookie => cookie.name === "replymind_session") || !auth.cookies.some(cookie => cookie.name === "replymind_customer")) throw new Error("Thiếu phiên khách hoặc phiên admin.");
  const freshConversation = await api.post("/api/conversations", { data: { newConversation: true } });
  if (!freshConversation.ok()) throw new Error("Không tạo được hội thoại riêng cho lần quay.");
  conversationId = (await freshConversation.json()).id;
  if (typeof conversationId !== "string" || !conversationId) throw new Error("Hội thoại mới thiếu mã định danh.");
  await mkdir(path.dirname(target), { recursive: true });
  browser = await chromium.launch({ headless: true, slowMo: 400 });
  context = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 }, recordVideo: { dir: path.dirname(target), size: { width: 1440, height: 900 } }, storageState: auth });
  await context.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const cursor = document.createElement("div");
      cursor.style.cssText = "position:fixed;width:15px;height:15px;border:2px solid white;border-radius:50%;background:#2563eb;box-shadow:0 0 0 2px #1d4ed8;z-index:2147483647;pointer-events:none;transform:translate(-50%,-50%);left:-50px;top:-50px";
      document.body.appendChild(cursor);
      document.addEventListener("mousemove", event => { cursor.style.left = `${event.clientX}px`; cursor.style.top = `${event.clientY}px`; });
      document.addEventListener("mousedown", event => {
        const ring = document.createElement("div");
        ring.style.cssText = `position:fixed;left:${event.clientX}px;top:${event.clientY}px;width:18px;height:18px;border:3px solid #60a5fa;border-radius:50%;z-index:2147483646;pointer-events:none;transform:translate(-50%,-50%) scale(1);opacity:0.9;transition:transform .55s,opacity .55s`;
        document.body.appendChild(ring); requestAnimationFrame(() => { ring.style.transform = "translate(-50%,-50%) scale(3)"; ring.style.opacity = "0"; }); setTimeout(() => ring.remove(), 650);
      });
    });
  });
  const page = await context.newPage(); video = page.video(); videoStart = Date.now();
  page.setDefaultTimeout(120000);
  await scene(page, 1, 0);
  page.on("pageerror", () => errors.push("Lỗi JavaScript trên trang"));
  page.on("response", response => { if (response.url().includes("/api/") && response.status() >= 400) errors.push(`API HTTP ${response.status()}`); });
  await page.goto("/store", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Khám phá sản phẩm" }).waitFor(); await delay(page);
  await showPointer(page, page.getByRole("heading", { name: "Khám phá sản phẩm" })); await delay(page);
  const product = page.locator("article").filter({ has: page.getByRole("button", { name: "Thêm vào giỏ" }) }).first();
  await click(page, product.getByRole("button", { name: "Thêm vào giỏ" }));
  const cart = page.getByRole("dialog", { name: "Giỏ hàng" });
  await type(page, cart.getByLabel("Địa chỉ giao hàng"), "120 Lê Lợi, Quận 1, TP.HCM");
  const checkout = page.waitForResponse(response => response.url().endsWith("/api/orders") && response.request().method() === "POST");
  await click(page, cart.getByRole("button", { name: "Đặt hàng", exact: true }));
  const checkoutResponse = await checkout;
  if (!checkoutResponse.ok()) throw new Error("Không tạo được đơn website thật.");
  const newOrder = await checkoutResponse.json();
  if (typeof newOrder.orderCode !== "string" || !newOrder.orderCode.startsWith("WEB-")) throw new Error("Mã đơn website không hợp lệ.");
  await cart.getByText(newOrder.orderCode, { exact: false }).first().waitFor(); await delay(page);
  await scene(page, 2, 35);
  const initialMessageResponse = page.waitForResponse(response => response.url().includes("/api/messages") && response.request().method() === "POST", { timeout: 120000 });
  await click(page, cart.getByRole("button", { name: "Theo dõi đơn này qua AI Chat" }));
  const widget = page.getByRole("dialog", { name: "Trò chuyện với ReplyMind" });
  await widget.getByLabel("Tin nhắn cho ReplyMind").waitFor();
  if (!(await initialMessageResponse).ok()) throw new Error("Không hoàn tất được tra cứu đơn website ban đầu.");
  await widget.getByRole("button", { name: "Gửi tin nhắn" }).waitFor({ state: "visible" });
  await widget.getByText("Đang gửi và xử lý tin nhắn").waitFor({ state: "hidden", timeout: 120000 });
  const sendCustomer = async content => {
    await type(page, widget.getByLabel("Tin nhắn cho ReplyMind"), content);
    const result = page.waitForResponse(response => response.url().includes("/api/messages") && response.request().method() === "POST");
    await click(page, widget.getByRole("button", { name: "Gửi tin nhắn" }));
    const sent = await result;
    if (!sent.ok()) throw new Error("Không gửi được tin nhắn khách.");
    await widget.getByRole("status", { name: "Đang gửi và xử lý tin nhắn" }).waitFor({ state: "hidden", timeout: 60000 }).catch(() => console.warn("Không tìm thấy chỉ báo đang gửi để chờ."));
    await delay(page);
    return sent.json();
  };
  const beforeChange = await db.order.findUniqueOrThrow({ where: { id: newOrder.id }, select: { shippingAddress: true } });
  const nextAddress = "123 Nguyễn Văn Linh, Đà Nẵng";
  if (beforeChange.shippingAddress === nextAddress) throw new Error("Địa chỉ mới trùng địa chỉ hiện tại.");
  const changedMessage = await sendCustomer(`Đổi giúp mình địa chỉ giao hàng của đơn #${newOrder.orderCode} sang ${nextAddress}`);
  const updatedOrder = await db.order.findUniqueOrThrow({ where: { id: newOrder.id }, select: { shippingAddress: true } });
  if (updatedOrder.shippingAddress !== nextAddress) throw new Error("Không xác nhận được thay đổi địa chỉ trong PostgreSQL.");
  if (changedMessage.attachments?.orderCard?.shippingAddress !== nextAddress) throw new Error("Phản hồi không chứa địa chỉ mới từ PostgreSQL.");
  await widget.getByText(nextAddress, { exact: false }).first().waitFor({ state: "visible", timeout: 30000 });
  await scene(page, 3, 70);
  await click(page, widget.getByRole("button", { name: "Tra cứu đơn hàng & bảo hành" }));
  const claim = widget;
  await type(page, claim.getByLabel("Mã đơn", { exact: true }), process.env.DEMO_ORDER_CODE);
  await type(page, claim.getByLabel("Email hoặc số điện thoại"), process.env.DEMO_ORDER_CONTACT);
  const claimed = page.waitForResponse(response => response.url().includes("/api/orders/claim") && response.request().method() === "POST");
  await click(page, claim.getByRole("button", { name: "Tra cứu đơn" }));
  if (!(await claimed).ok()) throw new Error("Không xác nhận được đơn với dữ liệu thực đã cấu hình.");
  await claim.getByText(process.env.DEMO_ORDER_CODE, { exact: false }).first().waitFor(); await delay(page);
  await sendCustomer(`Kiểm tra giúp mình tình trạng đơn hàng #${process.env.DEMO_ORDER_CODE}`);
  const conversation = await db.conversation.findFirst({ where: { id: conversationId, brandId: customer.brandId, customerId: customer.id, status: { notIn: ["CLOSED", "RESOLVED"] } }, select: { id: true } });
  if (!conversation) throw new Error("Không tìm thấy hội thoại riêng của lần quay.");
  const lookupMessage = await db.message.findFirst({ where: { conversationId, senderType: "CUSTOMER" }, orderBy: { sentAt: "desc" }, select: { attachments: true } });
  if (!lookupMessage?.attachments || lookupMessage.attachments.toolUsed !== "lookup_order") throw new Error("Không có nhật ký tra cứu đơn thực trong hội thoại.");
  await sendCustomer(`Đổi giúp mình địa chỉ giao hàng của đơn #${process.env.DEMO_ORDER_CODE} sang 123 Nguyễn Văn Linh, Đà Nẵng`);
  const handoff = await db.conversation.findFirst({ where: { id: conversationId, status: "HUMAN_NEEDED" }, select: { id: true } });
  if (!handoff) throw new Error("Hệ thống chưa xác nhận chuyển giao nhân viên.");
  await scene(page, 4, 105);
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  const inbox = page.getByRole("complementary", { name: "Danh sách ticket" });
  await click(page, inbox.getByRole("button", { name: "Needs Human Action" }));
  await click(page, inbox.getByRole("button", { name: new RegExp(conversationId.slice(0, 6), "i") }));
  await page.getByRole("heading", { name: "AI Summary" }).waitFor(); await delay(page);
  const thread = page.getByRole("region", { name: "Hội thoại" });
  await click(page, thread.getByRole("tab", { name: "Internal Note" }));
  await type(page, thread.getByLabel("Nội dung phản hồi"), "Kiểm tra yêu cầu hậu mãi theo chính sách hiện hành.");
  await click(page, thread.getByRole("button", { name: "Lưu ghi chú" }));
  await click(page, thread.getByRole("tab", { name: "Reply as Agent" }));
  const draftResponse = page.waitForResponse(response => response.url().includes("/api/ai/suggest-reply") && response.request().method() === "POST");
  await click(page, thread.getByRole("button", { name: "AI Draft Suggested" }));
  if (!(await draftResponse).ok()) throw new Error("Không tạo được bản nháp AI thật từ chính sách.");
  await thread.getByText("Bản nháp AI · Xem lại trước khi gửi").waitFor(); await delay(page);
  await type(page, thread.getByLabel("Nội dung phản hồi"), "Chào bạn, nhân viên đã tiếp nhận yêu cầu và sẽ kiểm tra thông tin hậu mãi của đơn hàng.");
  await click(page, thread.getByRole("button", { name: "Gửi", exact: true }));
  await scene(page, 5, 145);
  const inspector = page.getByRole("complementary", { name: "Hồ sơ khách hàng và đơn hàng" });
  const orderArticle = inspector.getByRole("article", { name: `Đơn hàng #${process.env.DEMO_ORDER_CODE}` });
  await orderArticle.waitFor();
  if (await orderArticle.getByRole("button", { name: /Cancel Order/ }).isEnabled()) throw new Error("Nút hủy đơn ngoài sàn không được khóa.");
  await click(page, orderArticle.getByRole("button", { name: "Tạo phiếu hậu mãi / đổi trả" }));
  await type(page, orderArticle.getByLabel("Yêu cầu hậu mãi"), "Kiểm tra điều kiện đổi size và bảo hành.");
  const [rmaResponse] = await Promise.all([
    page.waitForResponse(response => response.url().includes("/rma") && response.request().method() === "POST"),
    click(page, orderArticle.getByRole("button", { name: "Tạo phiếu", exact: true })),
  ]);
  if (!rmaResponse.ok()) throw new Error("Không tạo được phiếu hậu mãi thật.");
  for (const label of ["Customers", "Analytics", "Inbox"]) await click(page, page.getByRole("button", { name: label, exact: true }));
  for (const [label, pathname] of [["AI Agent Rules", "/kb"], ["Đơn hậu mãi", "/admin/integrations"]]) { await click(page, page.getByRole("link", { name: label })); await page.waitForURL(`**${pathname}`); await page.goto("/admin", { waitUntil: "domcontentloaded" }); }
  await scene(page, 6, 190);
  await page.goto("/store", { waitUntil: "domcontentloaded" });
  await page.getByRole("region", { name: "Tra cứu đơn hàng và bảo hành" }).getByLabel("Mã đơn", { exact: true }).waitFor({ state: "visible", timeout: 90000 });
  const reopenedConversation = page.waitForResponse(response => response.url().endsWith("/api/conversations") && response.request().method() === "POST", { timeout: 90000 });
  await click(page, page.getByRole("button", { name: "Mở chat hỗ trợ" }));
  const reopened = await reopenedConversation;
  if (!reopened.ok() || (await reopened.json()).id !== conversationId) throw new Error("Widget đã mở nhầm hội thoại; không thể xác nhận đồng bộ.");
  await page.getByText("Chào bạn, nhân viên đã tiếp nhận yêu cầu", { exact: false }).first().waitFor({ timeout: 90000 });
  await delay(page);
  await scene(page, 7, 215);
  await page.setViewportSize({ width: 390, height: 844 }); await delay(page);
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) throw new Error("Giao diện mobile bị tràn ngang.");
  await page.goto("/admin", { waitUntil: "domcontentloaded" });
  await click(page, page.getByRole("complementary", { name: "Danh sách ticket" }).getByRole("button", { name: new RegExp(conversationId.slice(0, 6), "i") }));
  await click(page, page.getByRole("button", { name: "Hồ sơ và đơn hàng" }));
  await click(page, page.getByRole("button", { name: "Đóng hồ sơ" }));
  if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) throw new Error("Giao diện admin mobile bị tràn ngang.");
  await scene(page, 8, 240);
  if (errors.length) throw new Error(`Phát hiện lỗi khi quay: ${errors.join(", ")}`);
  await context.close(); context = undefined;
  const recordedPath = await video.path();
  await video.saveAs(target);
  await writeFile(path.resolve("docs/demo/timestamps.json"), JSON.stringify({ scenes: timestamps.filter(item => item.scene <= 7) }, null, 2));
  if (path.resolve(recordedPath) !== target) await rm(recordedPath, { force: true });
  const ffmpeg = spawnSync("ffmpeg", ["-y", "-i", target, "-c:v", "libx264", "-pix_fmt", "yuv420p", path.resolve("docs/demo/replymind-d2c-demo.mp4")], { stdio: "ignore" });
  console.log(`Video WebM: ${target}`);
  if (!ffmpeg.error && ffmpeg.status === 0) console.log("Đã chuyển đổi video MP4.");
} catch (error) {
  console.error(`Không hoàn tất video: ${error instanceof Error ? error.message : "lỗi không xác định"}`);
  process.exitCode = 1;
} finally {
  if (context) {
    await context.close().catch(() => console.error("Không đóng được phiên ghi hình."));
    if (video) {
      const temporary = await video.path().catch(() => { console.error("Không xác định được tệp ghi hình tạm."); return null; });
      if (temporary) await rm(temporary, { force: true }).catch(() => console.error("Không xóa được tệp ghi hình tạm."));
    }
  }
  await browser?.close(); await api?.dispose(); await db.$disconnect();
  if (server?.pid) {
    if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(server.pid), "/T", "/F"], { stdio: "ignore" });
    else server.kill("SIGTERM");
  }
}
