/** Marketplace status until a real integration has been configured. */
import Link from "next/link";

export default function MarketplaceSyncPage() {
  return <main className="mx-auto max-w-2xl p-8">
    <h1 className="text-2xl font-semibold">Đồng bộ sàn thương mại điện tử</h1>
    <p className="mt-4">Chưa cấu hình kết nối sàn thực tế. Không có dữ liệu để hiển thị.</p>
    <Link className="mt-4 inline-block underline" href="/admin">Quay lại bàn làm việc</Link>
  </main>;
}
