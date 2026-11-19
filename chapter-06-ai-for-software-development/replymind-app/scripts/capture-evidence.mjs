/** Capture the Chapter 6 demo with a seeded MySQL database. */
import { spawn, execFile } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { createConnection, createServer } from "node:net";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { chromium, devices } from "playwright";

const appDir = fileURLToPath(new URL("../", import.meta.url));
const evidenceDir = fileURLToPath(new URL("../../evidence/", import.meta.url));
const base = "http://127.0.0.1:3000";
const isWindows = process.platform === "win32";
const minBytes = 20 * 1024;
const demoOrder = "#ORD-1024";
const exec = promisify(execFile);

async function assertPortFree() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once("error", (error) => reject(new Error("Cần cổng 3000 trống để chạy Next.js. " + error.message)));
    probe.listen(3000, "127.0.0.1", () => probe.close(resolve));
  });
}

function startServer() {
  // Bind to loopback for capture, even when the project's default dev command exposes LAN.
  const args = ["run", "dev", "--", "--hostname", "127.0.0.1", "--port", "3000"];
  const child = isWindows
    ? spawn(process.env.ComSpec ?? "cmd.exe", ["/d", "/c", "npm", ...args], serverOptions())
    : spawn("npm", args, { ...serverOptions(), detached: true });
  let output = "";
  let failure;
  child.on("error", (error) => { failure = error; });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on("data", (chunk) => {
      output = (output + chunk.toString()).slice(-3000);
      if (process.env.REPLYMIND_CAPTURE_VERBOSE === "1") process.stdout.write(chunk);
    });
  }
  return { child, output: () => output, failure: () => failure };
}

function serverOptions() {
  return {
    cwd: appDir,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
    env: {
      ...process.env,
      NODE_ENV: "development",
      PORT: "3000",
      REPLYMIND_DEMO_MODE: "true",
      NEXT_TELEMETRY_DISABLED: "1",
      OPENAI_API_KEY: "",
      GEMINI_API_KEY: "",
    },
  };
}

async function waitForServer(server) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (server.failure() || server.child.exitCode !== null || server.child.signalCode !== null) break;
    if (server.output().includes("Ready in") && await portListening()) return;
    await delay(300);
  }
  throw new Error("Next.js không sẵn sàng. " + (server.failure()?.message ?? server.output()));
}

function portListening() {
  return new Promise((resolve) => {
    const socket = createConnection({ host: "127.0.0.1", port: 3000 });
    socket.once("connect", () => { socket.destroy(); resolve(true); });
    socket.once("error", () => resolve(false));
    socket.setTimeout(1000, () => { socket.destroy(); resolve(false); });
  });
}

async function warmPages() {
  for (const path of ["/login", "/admin", "/store"]) {
    console.log("Đang chuẩn bị " + path + "…");
    const response = await fetch(base + path, { signal: AbortSignal.timeout(110000) });
    if (!response.ok) throw new Error(path + " trả HTTP " + response.status + " khi khởi động.");
    await response.text();
  }
}

async function stopServer(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (isWindows) {
    try { await exec("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], { windowsHide: true }); }
    catch (error) {
      for (let attempt = 0; attempt < 10; attempt++) {
        if (!await portListening()) return;
        await delay(500);
      }
      throw error;
    }
  } else {
    process.kill(-child.pid, "SIGTERM");
  }
}

async function launchBrowser() {
  if (isWindows) {
    try { return await chromium.launch({ channel: "msedge" }); }
    catch (error) { console.warn("Không mở được Edge, thử Chromium của Playwright:", error.message.split("\n")[0]); }
  }
  return chromium.launch();
}

async function postThroughUi(page, path, submit) {
  const [response] = await Promise.all([
    page.waitForResponse((reply) => new URL(reply.url()).pathname === path && reply.request().method() === "POST"),
    submit(),
  ]);
  if (!response.ok()) {
    const data = await response.json().catch(() => ({}));
    throw new Error(path + " trả HTTP " + response.status() + ". " + (data.error ?? "Kiểm tra MySQL và chạy db:seed."));
  }
  return response.json();
}

async function screenshot(page, name) {
  await page.evaluate(() => document.fonts.ready);
  const options = { animations: "disabled", caret: "hide" };
  let png = await page.screenshot({ ...options, scale: "css" });
  if (png.length <= minBytes) png = await page.screenshot({ ...options, scale: "device" });
  if (png.length <= minBytes || png.subarray(1, 4).toString() !== "PNG") {
    throw new Error(name + " phải là ảnh PNG lớn hơn 20 KiB.");
  }
  return { name, png };
}

async function capture(browser) {
  const desktopContext = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: "vi-VN" });
  const mobileContext = await browser.newContext({ ...devices["iPhone 14"], viewport: { width: 390, height: 844 }, locale: "vi-VN" });
  const desktop = await desktopContext.newPage();
  const mobile = await mobileContext.newPage();
  desktop.setDefaultTimeout(35000);
  mobile.setDefaultTimeout(35000);
  const images = [];

  await desktop.goto(base + "/login", { waitUntil: "domcontentloaded" });
  await desktop.getByRole("heading", { name: "Đăng nhập nhanh · Demo" }).waitFor();
  images.push(await screenshot(desktop, "01_login_page.png"));
  await postThroughUi(desktop, "/api/auth/login", () => desktop.getByRole("button", { name: "Nhân viên", exact: true }).click());
  await desktop.waitForURL("**/admin", { waitUntil: "domcontentloaded" });

  // Open both browser sessions on the same seeded customer ticket.
  await mobile.goto(base + "/store", { waitUntil: "domcontentloaded" });
  await mobile.getByRole("heading", { name: "Tài khoản demo" }).waitFor();
  await postThroughUi(mobile, "/api/auth/login", () => mobile.getByRole("button", { name: "Khách Hàng Demo", exact: true }).click());
  const widget = mobile.getByRole("dialog", { name: "Trò chuyện với Lumina" });
  await widget.waitFor();
  const customerInput = widget.getByRole("textbox", { name: "Tin nhắn cho Lumina" });
  const customerSend = () => widget.getByRole("button", { name: "Gửi tin nhắn" }).click();
  const question = "Chào Lumina, mình có thể theo dõi đơn mới ở đâu và đổi địa chỉ trước khi giao được không?";
  await customerInput.fill(question);
  await postThroughUi(mobile, "/api/messages", customerSend);

  const queue = desktop.getByRole("complementary", { name: "Danh sách ticket" });
  await queue.getByRole("button").filter({ hasText: "Khách Hàng Demo" }).first().click();
  const profile = desktop.getByRole("complementary", { name: "Hồ sơ khách hàng và đơn hàng" });
  const order = profile.getByRole("article", { name: "Đơn hàng " + demoOrder });
  await order.waitFor();
  const thread = desktop.getByRole("region", { name: "Hội thoại" });
  await thread.getByText(question, { exact: true }).last().waitFor();
  const staffText = "Chào anh/chị, bên em có thể kiểm tra tình trạng đơn và hỗ trợ đổi địa chỉ trước khi đóng gói. Anh/chị cho em xin mã đơn nhé!";
  await thread.getByRole("textbox", { name: "Nội dung phản hồi" }).fill(staffText);
  await postThroughUi(desktop, "/api/messages", () => thread.getByRole("button", { name: "Gửi", exact: true }).click());
  await thread.getByText(staffText, { exact: true }).last().waitFor();
  images.push(await screenshot(desktop, "02_admin_gorgias_3col.png"));

  await order.getByRole("button", { name: "Đổi địa chỉ" }).click();
  await order.getByRole("textbox", { name: "Địa chỉ mới" }).fill("49 Nguyễn Huệ, Quận 1, TP.HCM");
  await order.getByRole("button", { name: "Lưu" }).scrollIntoViewIfNeeded();
  images.push(await screenshot(desktop, "03_admin_order_action.png"));

  await widget.getByText(staffText, { exact: true }).last().waitFor();
  images.push(await screenshot(mobile, "04_store_mobile_widget.png"));
  await customerInput.fill("Kiểm tra giúp mình trạng thái đơn " + demoOrder + " nhé.");
  const result = await postThroughUi(mobile, "/api/messages", customerSend);
  if (result.attachments?.orderCard?.orderCode !== demoOrder.slice(1)) {
    throw new Error("AI chưa trả về thẻ đơn " + demoOrder + ". Kiểm tra dữ liệu db:seed.");
  }
  await widget.getByText("Tool used · Tra cứu đơn", { exact: true }).last().waitFor();
  await widget.getByText(demoOrder, { exact: true }).last().waitFor();
  images.push(await screenshot(mobile, "05_store_ai_order_card.png"));
  return images;
}

await assertPortFree();
const server = startServer();
let browser;
try {
  await waitForServer(server);
  await warmPages();
  browser = await launchBrowser();
  const images = await capture(browser);
  await mkdir(evidenceDir, { recursive: true });
  for (const { name, png } of images) {
    await writeFile(join(evidenceDir, name), png);
    console.log(name + " — " + png.readUInt32BE(16) + "×" + png.readUInt32BE(20) + " px, " + Math.round(png.length / 1024) + " KiB");
  }
} catch (error) {
  console.error(error.message, error.cause?.code ?? "");
  if (server.output()) console.error(server.output());
  process.exitCode = 1;
} finally {
  try { await browser?.close(); }
  finally { await stopServer(server.child); }
}
