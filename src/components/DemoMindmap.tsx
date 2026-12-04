/**
 * DemoMindmap — sơ đồ mẫu CHỈ-ĐỌC trên landing, vẽ bằng SVG thật từ dữ
 * liệu node/dây (không phải ảnh tĩnh). Dây có chấm chạy (animate-flow)
 * để thấy được "sống". Không dùng React Flow ở đây để landing nhẹ.
 */

const NODES = [
  { id: "start", x: 16, y: 141, icon: "▶", color: "#16a34a", label: "Bắt đầu", sub: "Khách gửi yêu cầu" },
  { id: "webhook", x: 216, y: 141, icon: "🔗", color: "#0ea5e9", label: "Webhook", sub: "Nhận form liên hệ" },
  { id: "decide", x: 416, y: 141, icon: "◆", color: "#ea580c", label: "Quyết định", sub: "Khách mới hay cũ?" },
  { id: "ai", x: 616, y: 41, icon: "✦", color: "#db2777", label: "AI tóm tắt", sub: "Tóm tắt nội dung" },
  { id: "email", x: 616, y: 241, icon: "✉", color: "#dc2626", label: "Email", sub: "Gửi báo cáo cho sale" },
] as const;

const NODE_W = 168;
const NODE_H = 58;

export default function DemoMindmap() {
  return (
    <div className="overflow-hidden rounded-xl border border-line bg-surface">
      {/* Thanh tiêu đề kiểu cửa sổ app */}
      <div className="flex items-center gap-2 border-b border-line px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-line-strong" />
        <span className="h-2.5 w-2.5 rounded-full bg-accent" />
        <span className="ml-2 truncate text-xs font-medium text-ink-2">
          Sơ đồ mẫu — Quy trình chăm sóc khách hàng
        </span>
        <span className="ml-auto hidden rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success sm:inline">
          Chỉ xem
        </span>
      </div>

      <svg
        viewBox="0 0 800 340"
        className="h-auto w-full"
        role="img"
        aria-label="Sơ đồ mẫu: Bắt đầu nối tới Webhook, tới Quyết định, rồi rẽ nhánh lên AI tóm tắt và xuống Email gửi báo cáo."
      >
        <defs>
          <marker id="demo-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L0,8 L8,4 z" fill="#52525b" />
          </marker>
        </defs>

        {/* Lưới chấm nền canvas */}
        <pattern id="demo-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r="1" fill="#e4e4e7" />
        </pattern>
        <rect width="800" height="340" fill="url(#demo-dots)" />

        {/* Dây */}
        <g fill="none" stroke="#52525b" strokeWidth="2">
          <path d="M184,170 H216" markerEnd="url(#demo-arrow)" />
          <path d="M384,170 H416" markerEnd="url(#demo-arrow)" />
          <path d="M584,155 C640,155 640,70 616,70" markerEnd="url(#demo-arrow)" />
          <path d="M584,185 C640,185 640,270 616,270" markerEnd="url(#demo-arrow)" />
        </g>
        {/* Chấm chạy trên dây */}
        <g fill="none" stroke="#6d5ef0" strokeWidth="2" strokeDasharray="1 15" strokeLinecap="round">
          <path className="animate-flow" d="M184,170 H216" />
          <path className="animate-flow" d="M384,170 H416" />
          <path className="animate-flow" d="M584,155 C640,155 640,70 616,70" />
          <path className="animate-flow" d="M584,185 C640,185 640,270 616,270" />
        </g>

        {/* Node */}
        {NODES.map((n) => (
          <g key={n.id}>
            <rect
              x={n.x}
              y={n.y}
              width={NODE_W}
              height={NODE_H}
              rx="10"
              fill="#ffffff"
              stroke="#e4e4e7"
              strokeWidth="1"
            />
            <rect x={n.x} y={n.y} width={NODE_W} height="4" rx="2" fill={n.color} />
            <rect x={n.x + 12} y={n.y + 16} width="28" height="28" rx="7" fill={n.color} />
            <text
              x={n.x + 26}
              y={n.y + 35}
              textAnchor="middle"
              fontSize="14"
              fill="#ffffff"
            >
              {n.icon}
            </text>
            <text x={n.x + 50} y={n.y + 28} fontSize="13" fontWeight="600" fill="#18181b">
              {n.label}
            </text>
            <text x={n.x + 50} y={n.y + 45} fontSize="11" fill="#71717a">
              {n.sub}
            </text>
            {/* Bong bóng chú thích (i) */}
            {n.id === "decide" ? (
              <g>
                <circle cx={n.x + NODE_W - 4} cy={n.y - 4} r="9" fill="#fffbeb" stroke="#d97706" />
                <text x={n.x + NODE_W - 4} y={n.y} textAnchor="middle" fontSize="11" fontWeight="700" fill="#b45309">
                  i
                </text>
              </g>
            ) : null}
          </g>
        ))}

        {/* Nhãn dây */}
        <text x="500" y="128" fontSize="11" fill="#71717a" textAnchor="middle">
          khách mới
        </text>
        <text x="500" y="215" fontSize="11" fill="#71717a" textAnchor="middle">
          khách cũ
        </text>
      </svg>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2.5 text-xs text-ink-3">
        <span>5 node · 4 dây · 1 chú thích</span>
        <span className="ml-auto">Kéo thả, nối dây, xuất PNG / PDF / JSON</span>
      </div>
    </div>
  );
}
