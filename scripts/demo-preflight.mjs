/** Read-only checks for database and LLM prerequisites for an E2E demo. */
import { createDbClient } from "./db-client.mjs";

const issues = [];
if (!process.env.DATABASE_URL) issues.push("DATABASE_URL chưa được cấu hình.");
if (!process.env.OPENAI_API_KEY && !process.env.GEMINI_API_KEY) {
  issues.push("Chưa cấu hình OPENAI_API_KEY hoặc GEMINI_API_KEY; tính năng AI không khả dụng.");
}

if (process.env.DATABASE_URL) {
  const db = createDbClient();
  try {
    const [customers, pending, dispatched, products] = await Promise.all([
      db.user.count({ where: { role: "CUSTOMER", status: "ACTIVE" } }),
      db.order.count({ where: { status: "PENDING" } }),
      db.order.count({ where: { status: { in: ["SHIPPING", "DELIVERED"] } } }),
      db.product.count(),
    ]);
    console.log(`Cơ sở dữ liệu: ${customers} khách hàng, ${pending} đơn PENDING, ${dispatched} đơn SHIPPING/DELIVERED, ${products} sản phẩm.`);
    if (!customers || !pending || !dispatched || !products) issues.push("Cơ sở dữ liệu thiếu dữ liệu tối thiểu cho demo.");
    if (customers && pending) {
      const candidates = await db.user.findMany({
        where: { role: "CUSTOMER", status: "ACTIVE" },
        select: { brandId: true, email: true, phone: true },
      });
      let linked = false;
      for (const customer of candidates) {
        const identifiers = [customer.email, customer.phone].filter(Boolean);
        if (await db.order.count({ where: { brandId: customer.brandId, customerIdentifier: { in: identifiers }, status: "PENDING", orderCode: { startsWith: "ORD-" } } })) {
          linked = true;
          break;
        }
      }
      if (!linked) issues.push("Không có đơn PENDING liên kết với khách hàng đang hoạt động và có mã ORD- hợp lệ.");
    }
  } catch (error) {
    issues.push(`Không thể kiểm tra cơ sở dữ liệu (${error.code ?? error.errorCode ?? "lỗi kết nối hoặc schema"}).`);
  } finally {
    await db.$disconnect();
  }
}

if (issues.length) {
  for (const issue of issues) console.error(`- ${issue}`);
  process.exitCode = 1;
} else {
  console.log("Đã kiểm tra dữ liệu tối thiểu và sự hiện diện của khóa; chưa xác minh nhà cung cấp LLM hoặc luồng ứng dụng.");
}
