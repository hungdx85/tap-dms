import type { Metadata } from "next";
import { company } from "@/lib/company";
import "./globals.css";
import "./shell.css";
import "./navigation.css";

export const metadata: Metadata = {
  title: `${company.app} – Dealer Management System`,
  description: "TAP DMS – Dealer Management System | Công ty Cổ phần Thiên An Phú",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>
        {children}
        <div className="session-cover" role="status">Đang tải dữ liệu...</div>
      </body>
    </html>
  );
}
