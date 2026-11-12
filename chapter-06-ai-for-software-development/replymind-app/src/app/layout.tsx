import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReplyMind - AI Co-pilot CSKH",
  description: "Hệ thống AI Co-pilot hỗ trợ chăm sóc khách hàng cho thương hiệu D2C",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
