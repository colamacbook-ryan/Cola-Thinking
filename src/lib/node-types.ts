/**
 * Thư viện 20 loại node của canvas (kiểu n8n).
 * Mỗi loại: khóa ổn định (lưu DB), nhãn tiếng Việt, ký tự biểu tượng, màu.
 * Màu dùng để tô viền/điểm nhấn của thẻ node; icon là ký tự đơn giản để
 * không phụ thuộc thêm thư viện icon.
 */

export interface NodeTypeDef {
  key: string;
  label: string;
  icon: string;
  color: string;
}

export const NODE_TYPES: NodeTypeDef[] = [
  { key: "bat-dau", label: "Bắt đầu", icon: "▶", color: "#16a34a" },
  { key: "kich-hoat", label: "Kích hoạt", icon: "⚡", color: "#eab308" },
  { key: "webhook", label: "Webhook", icon: "🔗", color: "#0ea5e9" },
  { key: "http-api", label: "HTTP / API", icon: "🌐", color: "#2563eb" },
  { key: "code", label: "Code", icon: "</>", color: "#475569" },
  { key: "du-lieu", label: "Dữ liệu", icon: "▦", color: "#7c3aed" },
  { key: "ai", label: "AI", icon: "✦", color: "#db2777" },
  { key: "email", label: "Email", icon: "✉", color: "#dc2626" },
  { key: "ghi-chu", label: "Ghi chú", icon: "✎", color: "#ca8a04" },
  { key: "quyet-dinh", label: "Quyết định", icon: "◆", color: "#ea580c" },
  { key: "ket-thuc", label: "Kết thúc", icon: "■", color: "#166534" },
  { key: "loc", label: "Lọc", icon: "⧩", color: "#0891b2" },
  { key: "chuyen-doi", label: "Chuyển đổi", icon: "⇄", color: "#4f46e5" },
  { key: "luu-tru", label: "Lưu trữ", icon: "▣", color: "#059669" },
  { key: "thong-bao", label: "Thông báo", icon: "🔔", color: "#d97706" },
  { key: "lich-hen", label: "Lịch hẹn", icon: "📅", color: "#0284c7" },
  { key: "bieu-mau", label: "Biểu mẫu", icon: "☰", color: "#9333ea" },
  { key: "tim-kiem", label: "Tìm kiếm", icon: "🔍", color: "#0d9488" },
  { key: "tep", label: "Tệp", icon: "📄", color: "#64748b" },
  { key: "binh-luan", label: "Bình luận", icon: "💬", color: "#be185d" },
];

export const NODE_TYPE_MAP: Record<string, NodeTypeDef> = Object.fromEntries(
  NODE_TYPES.map((t) => [t.key, t]),
);

export function getNodeType(key: string): NodeTypeDef {
  return NODE_TYPE_MAP[key] ?? { key, label: key, icon: "•", color: "#64748b" };
}

/** 4 phía nối của node. */
export type PortSide = "top" | "right" | "bottom" | "left";
export const PORT_SIDES: PortSide[] = ["top", "right", "bottom", "left"];

/** 3 kiểu dây. */
export type EdgeStyle = "bezier" | "step" | "straight";
export const EDGE_STYLES: { key: EdgeStyle; label: string }[] = [
  { key: "bezier", label: "Cong" },
  { key: "step", label: "Góc vuông" },
  { key: "straight", label: "Thẳng" },
];
