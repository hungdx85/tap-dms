import "server-only";
import type { Role } from "./preview";

export type DocumentInfo = {
  id: string;
  title: string;
  description: string;
  pages: number;
};

const documents = [
  { id: "DOC-001", file: "TAP_DMS_Ho_so_giai_phap_Final.pdf", pages: 20,
    title: "Hồ sơ giải pháp", description: "Hồ sơ đầy đủ về TAP DMS – Dealer Management System.", dealer: false },
  { id: "DOC-002", file: "Van_de_va_giai_phap.pdf", pages: 4,
    title: "Vấn đề và giải pháp", description: "Mô hình phân phối số, chính sách giá và giá trị của giải pháp.", dealer: true },
  { id: "DOC-003", file: "Cong_nghe.pdf", pages: 4,
    title: "Công nghệ phát triển", description: "Kiến trúc, bảo mật, kiểm soát chất lượng và triển khai.", dealer: false },
  { id: "DOC-004", file: "Van_hanh.pdf", pages: 10,
    title: "Sử dụng và vận hành hệ thống", description: "Phân quyền, danh mục, báo giá, đơn hàng và kho.", dealer: false },
  { id: "DOC-005", file: "Huong_dan_dai_ly.pdf", pages: 2,
    title: "Hướng dẫn đại lý", description: "Cổng đại lý và quy trình tiếp nhận đơn trực tuyến.", dealer: true },
] as const;

export function availableDocuments(role: Role | "dealer") {
  if (role === "dealer") return documents.filter(doc => doc.dealer);
  if (role === "admin" || role === "manager" || role === "sales") return documents;
  return [];
}

export function library(role: Role | "dealer"): DocumentInfo[] {
  return availableDocuments(role).map(({id,title,description,pages}) => ({id,title,description,pages}));
}
