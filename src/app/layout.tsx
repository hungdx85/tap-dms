import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TAP DMS",
  description: "Hệ thống quản lý phân phối thiết bị công nghệ của TAP.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
