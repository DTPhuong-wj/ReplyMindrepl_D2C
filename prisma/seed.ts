/** Verify existing real records without inventing or overwriting customer data. */
import { createDbClient } from "../scripts/db-client.mjs";

const prisma = createDbClient();

async function main(): Promise<void> {
  const [customers, products, pending, shipping, delivered, knowledge] = await Promise.all([
    prisma.user.count({ where: { role: "CUSTOMER", status: "ACTIVE" } }),
    prisma.product.count({ where: { isActive: true } }),
    prisma.order.count({ where: { status: "PENDING" } }),
    prisma.order.count({ where: { status: "SHIPPING" } }),
    prisma.order.count({ where: { status: "DELIVERED" } }),
    prisma.knowledgeBase.count({ where: { isActive: true } }),
  ]);
  console.log(JSON.stringify({ customers, products, pending, shipping, delivered, knowledge }));
  if (customers < 3 || products < 4 || !pending || !shipping || !delivered || !knowledge) {
    throw new Error("Cơ sở dữ liệu chưa có đủ dữ liệu thực tế; hãy nhập dữ liệu từ nguồn được ủy quyền.");
  }
  console.log("Đã kiểm tra số lượng bản ghi hiện có; không tạo hoặc sửa dữ liệu.");
}

main().catch(() => {
  console.error("Không thể xác minh cơ sở dữ liệu hoặc dữ liệu hiện có chưa đầy đủ.");
  process.exitCode = 1;
}).finally(async () => { await prisma.$disconnect(); });
