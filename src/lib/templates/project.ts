/**
 * Nhóm mẫu: Dự án & tư duy — dùng được cho mọi lĩnh vực.
 */
import { auto, type ArchTemplate } from "./helpers";

export const PROJECT_TEMPLATES: ArchTemplate[] = [
  {
    key: "mindmap",
    category: "project",
    name: "Brainstorm tự do (5W1H)",
    icon: "💡",
    summary: "Ý tưởng trung tâm + 6 nhánh câu hỏi: vì sao, cho ai, cái gì, làm thế nào, khi nào, nguồn lực — và điều gì có thể sai.",
    build: () =>
      auto({
        nodes: [
          ["c", "ghi-chu", "Chủ đề trung tâm", { d: "Viết 1 câu thật cụ thể." }],
          ["why", "muc-tieu", "Vì sao? — mục đích"],
          ["kpi", "kpi", "Đo thành công bằng gì?"],
          ["who", "khach-hang", "Cho ai?"],
          ["what", "san-pham", "Cái gì? — kết quả bàn giao"],
          ["how", "giai-doan", "Làm thế nào? — các bước"],
          ["when", "moc", "Khi nào? — mốc chính"],
          ["res", "chi-phi", "Nguồn lực: người, tiền, công cụ"],
          ["risk", "rui-ro", "Điều gì có thể sai?"],
          ["guard", "giai-phap", "Cách phòng tránh"],
        ],
        edges: [
          ["c", "why"],
          ["why", "kpi", "depends"],
          ["c", "who"],
          ["c", "what"],
          ["c", "how"],
          ["how", "when"],
          ["c", "res"],
          ["c", "risk", "depends"],
          ["risk", "guard"],
        ],
      }),
  },
  {
    key: "project-plan",
    category: "project",
    name: "Kế hoạch dự án (WBS + mốc)",
    icon: "🗂️",
    summary: "Mục tiêu & tiêu chí hoàn thành → 4 giai đoạn có đầu việc và mốc → người phụ trách, ngân sách, rủi ro.",
    build: () =>
      auto({
        inner: "TB",
        groups: [
          ["p1", "1. Khởi động"],
          ["p2", "2. Lập kế hoạch"],
          ["p3", "3. Thực hiện"],
          ["p4", "4. Kết thúc"],
        ],
        nodes: [
          ["goal", "muc-tieu", "Mục tiêu dự án", { d: "Phạm vi: làm gì — và KHÔNG làm gì." }],
          ["done", "kpi", "Tiêu chí hoàn thành"],
          ["sponsor", "ben-lien-quan", "Nhà tài trợ / bên liên quan"],
          ["t1", "cong-viec", "Họp khởi động, chốt phạm vi", { in: "p1" }],
          ["m1", "moc", "Phê duyệt dự án", { in: "p1" }],
          ["t2", "cong-viec", "Chia đầu việc (WBS) & ước lượng", { in: "p2" }],
          ["t3", "cong-viec", "Lịch & phân công", { in: "p2" }],
          ["t4", "cong-viec", "Triển khai theo đợt", { in: "p3" }],
          ["t5", "danh-gia", "Họp tiến độ hằng tuần", { in: "p3" }],
          ["t6", "cong-viec", "Nghiệm thu & bàn giao", { in: "p4" }],
          ["m2", "moc", "Đóng dự án", { in: "p4" }],
          ["pm", "vai-tro", "Quản lý dự án"],
          ["budget", "chi-phi", "Ngân sách"],
          ["risk", "rui-ro", "Rủi ro chính"],
          ["resp", "giai-phap", "Kế hoạch ứng phó"],
        ],
        edges: [
          ["sponsor", "goal"],
          ["goal", "done", "depends"],
          ["goal", "t1"],
          ["t1", "m1"],
          ["m1", "t2"],
          ["t2", "t3"],
          ["t3", "t4"],
          ["t4", "t5"],
          ["t5", "t6"],
          ["t6", "m2"],
          ["m2", "done", "flow", "đối chiếu"],
          ["pm", "t3", "control"],
          ["budget", "t2", "depends"],
          ["t4", "risk", "depends"],
          ["risk", "resp"],
        ],
      }),
  },
  {
    key: "okr",
    category: "project",
    name: "OKR theo quý",
    icon: "🎯",
    summary: "2 mục tiêu (Objective), mỗi mục tiêu 2–3 kết quả then chốt đo được, mỗi kết quả có sáng kiến cụ thể.",
    build: () =>
      auto({
        nodes: [
          ["o1", "muc-tieu", "O1: Khách hàng yêu sản phẩm", { d: "Truyền cảm hứng, không cần con số." }],
          ["kr11", "kpi", "KR1: NPS từ 30 lên 50"],
          ["kr12", "kpi", "KR2: Tỉ lệ rời bỏ < 3%/tháng"],
          ["kr13", "kpi", "KR3: 100 đánh giá 5 sao"],
          ["i11", "cong-viec", "Gọi 50 khách để hỏi"],
          ["i12", "cong-viec", "Sửa 5 lỗi bị phàn nàn nhiều nhất"],
          ["i13", "cong-viec", "Chương trình mời đánh giá"],
          ["o2", "muc-tieu", "O2: Tăng trưởng bền vững"],
          ["kr21", "kpi", "KR1: Doanh thu định kỳ +30%"],
          ["kr22", "kpi", "KR2: Chi phí/khách giảm 20%"],
          ["i21", "cong-viec", "Ra gói năm có ưu đãi"],
          ["i22", "cong-viec", "Tối ưu 3 kênh quảng cáo tốt nhất"],
          ["owner", "vai-tro", "Người chịu trách nhiệm"],
          ["checkin", "danh-gia", "Check-in hằng tuần", { t: "điểm 0.0 – 1.0" }],
        ],
        edges: [
          ["o1", "kr11"],
          ["o1", "kr12"],
          ["o1", "kr13"],
          ["kr11", "i11"],
          ["kr12", "i12"],
          ["kr13", "i13"],
          ["o2", "kr21"],
          ["o2", "kr22"],
          ["kr21", "i21"],
          ["kr22", "i22"],
          ["owner", "o1", "control"],
          ["owner", "o2", "control"],
          ["i11", "checkin"],
          ["i21", "checkin"],
        ],
      }),
  },
  {
    key: "root-cause",
    category: "project",
    name: "Phân tích nguyên nhân (xương cá 6M)",
    icon: "🐟",
    summary: "6 nhóm nguyên nhân (con người, máy, phương pháp, vật liệu, đo lường, môi trường) → vấn đề → nguyên nhân gốc → giải pháp.",
    build: () => {
      const cats: [string, string, string, string][] = [
        ["man", "Con người", "Thiếu đào tạo ca đêm", "Áp lực sản lượng"],
        ["machine", "Máy móc", "Máy cũ, rung lệch", "Bảo trì không đúng lịch"],
        ["method", "Phương pháp", "Hướng dẫn thao tác cũ", "Không có bước tự kiểm"],
        ["material", "Vật liệu", "Lô nguyên liệu kém", "Đổi nhà cung cấp gấp"],
        ["measure", "Đo lường", "Dụng cụ đo chưa hiệu chuẩn", "Lấy mẫu quá ít"],
        ["env", "Môi trường", "Nhiệt độ xưởng cao", "Bụi, ánh sáng kém"],
      ];
      return auto({
        groups: cats.map(([id, label]) => [id, label] as [string, string]),
        nodes: [
          ...cats.flatMap(
            ([id, , a, b]) =>
              [
                [`${id}-1`, "van-de", a, { in: id }],
                [`${id}-2`, "van-de", b, { in: id }],
              ] as [string, string, string, { in: string }][],
          ),
          ["effect", "van-de", "Vấn đề: tỉ lệ lỗi tăng 8%", { d: "Mô tả bằng số: ở đâu, khi nào, bao nhiêu." }],
          ["why", "gia-thuyet", "Nguyên nhân gốc (hỏi 5 lần vì sao)"],
          ["fix", "giai-phap", "Giải pháp khắc phục"],
          ["kpi", "kpi", "Đo lại sau 4 tuần", { t: "tỉ lệ lỗi < 2%" }],
        ],
        edges: [
          ...cats.flatMap(
            ([id]) =>
              [
                [`${id}-1`, "effect"],
                [`${id}-2`, "effect"],
              ] as [string, string][],
          ),
          ["effect", "why"],
          ["why", "fix"],
          ["fix", "kpi"],
        ],
      });
    },
  },
  {
    key: "decision",
    category: "project",
    name: "Ra quyết định có cân nhắc",
    icon: "⚖️",
    summary: "Câu hỏi cần quyết → tiêu chí có trọng số → các phương án → chấm điểm → rủi ro của lựa chọn → bước tiếp theo.",
    build: () =>
      auto({
        groups: [
          ["crit", "Tiêu chí (có trọng số)"],
          ["opts", "Phương án"],
        ],
        nodes: [
          ["q", "van-de", "Câu hỏi cần quyết định", { d: "Quyết cái gì, trước ngày nào, ai quyết?" }],
          ["k1", "kpi", "Chi phí", { in: "crit", t: "30%" }],
          ["k2", "kpi", "Thời gian", { in: "crit", t: "20%" }],
          ["k3", "kpi", "Tác động", { in: "crit", t: "50%" }],
          ["a", "giai-phap", "Phương án A", { in: "opts" }],
          ["b", "giai-phap", "Phương án B", { in: "opts" }],
          ["c", "giai-phap", "Phương án C — giữ nguyên", { in: "opts" }],
          ["score", "quyet-dinh", "Chấm điểm & chọn"],
          ["risk", "rui-ro", "Rủi ro của phương án chọn"],
          ["fallback", "giai-phap", "Phương án lùi"],
          ["next", "cong-viec", "Bước tiếp theo", { d: "Ai làm gì trong 7 ngày tới." }],
        ],
        edges: [
          ["q", "k1"],
          ["q", "a"],
          ["k1", "score"],
          ["k2", "score"],
          ["k3", "score"],
          ["a", "score"],
          ["b", "score"],
          ["c", "score"],
          ["score", "risk", "depends"],
          ["risk", "fallback"],
          ["score", "next"],
        ],
      }),
  },
];
