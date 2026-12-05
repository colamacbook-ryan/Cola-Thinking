/**
 * Thư viện mẫu, chia theo nhóm lĩnh vực. Khóa mẫu ổn định (API tạo dự án
 * từ mẫu dùng khóa) — đổi tên hiển thị thoải mái, KHÔNG đổi `key`.
 */
import { AI_TEMPLATES } from "./ai";
import { BUSINESS_TEMPLATES, MARKETING_TEMPLATES } from "./business";
import { EDUCATION_TEMPLATES, TRAINING_TEMPLATES } from "./education";
import { EVENT_TEMPLATES, FILM_TEMPLATES } from "./events";
import type { ArchTemplate, TemplateCategory } from "./helpers";
import { ECONOMICS_TEMPLATES, PRODUCTION_TEMPLATES } from "./production";
import { PROJECT_TEMPLATES } from "./project";

export type { ArchTemplate, TemplateCategory } from "./helpers";
export { estimateSize } from "./helpers";

export interface TemplateCategoryDef {
  key: TemplateCategory;
  label: string;
  icon: string;
  hint: string;
}

export const TEMPLATE_CATEGORIES: TemplateCategoryDef[] = [
  { key: "ai", label: "Thiết kế AI agent", icon: "🤖", hint: "Kiến trúc hạ tầng agent: tool, MCP, RAG, giám sát, an toàn." },
  { key: "business", label: "Kinh doanh & khởi nghiệp", icon: "💼", hint: "Mô hình kinh doanh, SWOT, kế hoạch kinh doanh, kiểm chứng ý tưởng." },
  { key: "marketing", label: "Marketing & bán hàng", icon: "📣", hint: "Phễu tăng trưởng, chiến dịch, hành trình khách hàng." },
  { key: "production", label: "Sản xuất & vận hành", icon: "🏭", hint: "Quy trình xưởng, kế hoạch sản xuất, chuỗi cung ứng." },
  { key: "economics", label: "Kinh tế & chính sách", icon: "📈", hint: "Vòng chu chuyển, tác động chính sách, phân tích ngành." },
  { key: "education", label: "Giáo dục & nghiên cứu", icon: "🎓", hint: "Khóa học, giáo án, lộ trình học, đề cương nghiên cứu." },
  { key: "training", label: "Đào tạo & nhân sự", icon: "🧑‍🏫", hint: "Chương trình ADDIE, hội nhập nhân viên, kế hoạch đào tạo năm." },
  { key: "event", label: "Sự kiện", icon: "🎪", hint: "Kế hoạch sự kiện, kịch bản chương trình, workshop." },
  { key: "film", label: "Dựng phim & video", icon: "🎬", hint: "Quy trình sản xuất phim, cấu trúc kịch bản, video ngắn." },
  { key: "project", label: "Dự án & tư duy", icon: "🗂️", hint: "Brainstorm, kế hoạch dự án, OKR, tìm nguyên nhân, ra quyết định." },
];

export const TEMPLATES: ArchTemplate[] = [
  ...AI_TEMPLATES,
  ...BUSINESS_TEMPLATES,
  ...MARKETING_TEMPLATES,
  ...PRODUCTION_TEMPLATES,
  ...ECONOMICS_TEMPLATES,
  ...EDUCATION_TEMPLATES,
  ...TRAINING_TEMPLATES,
  ...EVENT_TEMPLATES,
  ...FILM_TEMPLATES,
  ...PROJECT_TEMPLATES,
];

export function getTemplate(key: string): ArchTemplate | undefined {
  return TEMPLATES.find((t) => t.key === key);
}

export function getTemplateCategory(key: TemplateCategory): TemplateCategoryDef {
  return TEMPLATE_CATEGORIES.find((c) => c.key === key) ?? TEMPLATE_CATEGORIES[0];
}
