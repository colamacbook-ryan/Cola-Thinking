/**
 * Mẫu kiến trúc hạ tầng AI agent — điểm xuất phát để brainstorm, chèn vào
 * canvas hoặc tạo dự án mới từ mẫu. Id trong mẫu là id tạm (không phải
 * UUID); khi chèn/lưu sẽ được đổi thành UUID mới.
 */
import type { Graph, GraphEdge, GraphNode } from "./graph";
import type { EdgeKind, NodeStatus, PortSide } from "./node-types";

export interface ArchTemplate {
  key: string;
  name: string;
  icon: string;
  summary: string;
  build: () => Graph;
}

/* Lưới: 1 cột = 280px, 1 hàng = 140px. */
const COL = 280;
const ROW = 140;

type NodeOpts = Partial<
  Pick<GraphNode, "description" | "tech" | "tags" | "annotation" | "parentId" | "color">
> & { status?: NodeStatus };

function node(
  id: string,
  type: string,
  label: string,
  col: number,
  row: number,
  opts: NodeOpts = {},
): GraphNode {
  return {
    id,
    type,
    label,
    positionX: col * COL,
    positionY: row * ROW,
    annotation: opts.annotation ?? null,
    description: opts.description ?? "",
    status: opts.status ?? "idea",
    color: opts.color ?? null,
    width: null,
    height: null,
    parentId: opts.parentId ?? null,
    tags: opts.tags ?? [],
    tech: opts.tech ?? "",
  };
}

/** Khung (group). Node con dùng tọa độ lưới TƯƠNG ĐỐI với khung. */
function group(
  id: string,
  label: string,
  col: number,
  row: number,
  cols: number,
  rows: number,
  description = "",
): GraphNode {
  return {
    ...node(id, "group", label, col, row, { description }),
    width: cols * COL - 40,
    height: rows * ROW,
  };
}

/** Node con trong khung: lùi vào 30px, chừa 44px cho tiêu đề khung. */
function child(
  parentId: string,
  id: string,
  type: string,
  label: string,
  col: number,
  row: number,
  opts: NodeOpts = {},
): GraphNode {
  const n = node(id, type, label, col, row, { ...opts, parentId });
  return { ...n, positionX: n.positionX + 30, positionY: n.positionY + 50 };
}

let edgeSeq = 0;
function edge(
  source: string,
  target: string,
  kind: EdgeKind = "flow",
  label = "",
  sides: [PortSide, PortSide] = ["right", "left"],
): GraphEdge {
  edgeSeq += 1;
  return {
    id: `t-e${edgeSeq}`,
    sourceNodeId: source,
    targetNodeId: target,
    sourceSide: sides[0],
    targetSide: sides[1],
    edgeStyle: "bezier",
    kind,
    animated: kind === "async",
    label,
    annotation: null,
  };
}

const DOWN: [PortSide, PortSide] = ["bottom", "top"];
const UP: [PortSide, PortSide] = ["top", "bottom"];

export const TEMPLATES: ArchTemplate[] = [
  {
    key: "single-agent",
    name: "Agent đơn + Tools + RAG",
    icon: "🤖",
    summary: "1 agent vòng lặp ReAct: guardrail đầu vào, LLM, tool/MCP, RAG, bộ nhớ, tracing.",
    build: () => ({
      nodes: [
        node("user", "user", "Người dùng", 0, 1, { tech: "Web app / Telegram" }),
        node("guard", "guardrail", "Guardrail đầu vào", 1, 1, {
          description: "Chặn prompt injection, lọc PII trước khi vào agent.",
        }),
        node("agent", "agent", "Agent chính", 2, 1, {
          tech: "Claude Agent SDK",
          description: "Vòng lặp: suy luận → gọi tool → quan sát → lặp tới khi xong.\nĐiều kiện dừng: tối đa 20 bước.",
        }),
        node("prompt", "prompt", "System prompt + Skills", 2, -0.2),
        node("llm", "llm", "LLM", 3, 0, { tech: "Claude Sonnet 5.5" }),
        node("tool", "tool", "Tool nội bộ", 3, 1, { description: "Hàm nghiệp vụ: tra đơn, tạo ticket…" }),
        node("mcp", "mcp", "MCP servers", 3, 2, { tech: "GitHub MCP, Postgres MCP" }),
        node("secret", "secret", "Secrets", 4, 1.5, { tech: ".env (0600)" }),
        node("rag", "rag", "Retriever", 2, 2.6, { tech: "Hybrid search + rerank" }),
        node("vdb", "vector-db", "Vector DB", 3, 3.4, { tech: "pgvector" }),
        node("emb", "embedding", "Embedding", 4, 3.4),
        node("mem", "memory", "Bộ nhớ hội thoại", 1, 2.6, { tech: "Postgres" }),
        node("obs", "observability", "Tracing", 1, -0.2, { tech: "Langfuse / OpenTelemetry" }),
      ],
      edges: [
        edge("user", "guard", "flow", "yêu cầu"),
        edge("guard", "agent", "flow"),
        edge("prompt", "agent", "depends", "", DOWN),
        edge("agent", "llm", "control", "suy luận"),
        edge("agent", "tool", "tool-call"),
        edge("agent", "mcp", "tool-call"),
        edge("tool", "secret", "depends"),
        edge("mcp", "secret", "depends"),
        edge("agent", "rag", "memory", "tìm ngữ cảnh", DOWN),
        edge("rag", "vdb", "memory"),
        edge("emb", "vdb", "flow", "", ["left", "right"]),
        edge("agent", "mem", "memory", "đọc/ghi", ["bottom", "right"]),
        edge("agent", "obs", "async", "trace", ["top", "right"]),
      ],
    }),
  },
  {
    key: "supervisor",
    name: "Multi-agent Supervisor",
    icon: "🧭",
    summary: "Agent điều phối chia việc cho agent chuyên môn, bộ nhớ chung, người duyệt trước khi hành động.",
    build: () => ({
      nodes: [
        node("user", "user", "Người dùng", 0, 1.5),
        node("sup", "orchestrator", "Supervisor", 1, 1.5, {
          tech: "Claude Opus 5.5",
          description: "Chia việc, chọn agent, gom kết quả, quyết định dừng.",
        }),
        node("plan", "planner", "Lập kế hoạch", 1, 0.2, { tech: "Claude Opus 5.5 (extended thinking)" }),
        group("squad", "Cụm agent chuyên môn", 2, 0, 2, 3.6, "Mỗi agent 1 vai trò, context riêng."),
        child("squad", "a1", "agent", "Agent nghiên cứu", 0, 0, { tech: "Claude Sonnet 5.5" }),
        child("squad", "a2", "agent", "Agent viết code", 0, 1.1, { tech: "Claude Sonnet 5.5" }),
        child("squad", "a3", "agent", "Agent kiểm thử", 0, 2.2, { tech: "Claude Haiku 5.5" }),
        node("browser", "browser", "Trình duyệt", 4, 0.3),
        node("sandbox", "sandbox", "Sandbox code", 4, 1.4, { tech: "Docker" }),
        node("ci", "tool", "Chạy test / CI", 4, 2.5),
        node("mem", "memory", "Bộ nhớ chung", 1, 3, { description: "Kết quả trung gian, quyết định đã chốt." }),
        node("router", "model-router", "Model gateway", 2.5, 3.9, { tech: "LiteLLM" }),
        node("hitl", "human", "Người duyệt", 5, 1.4, { description: "Duyệt trước khi merge/deploy." }),
        node("eval", "eval", "Eval hồi quy", 5, 2.6),
        node("obs", "observability", "Tracing", 5, 3.8),
      ],
      edges: [
        edge("user", "sup", "flow", "mục tiêu"),
        edge("sup", "plan", "control", "", ["top", "bottom"]),
        edge("sup", "a1", "control", "giao việc"),
        edge("sup", "a2", "control"),
        edge("sup", "a3", "control"),
        edge("a1", "browser", "tool-call"),
        edge("a2", "sandbox", "tool-call"),
        edge("a3", "ci", "tool-call"),
        edge("sup", "mem", "memory", "", DOWN),
        edge("a2", "hitl", "flow", "đề xuất thay đổi"),
        edge("a1", "router", "depends", "", ["left", "top"]),
        edge("sup", "router", "depends", "", ["bottom", "left"]),
        edge("eval", "sup", "async", "điểm chất lượng", ["left", "bottom"]),
        edge("router", "obs", "async", "trace"),
      ],
    }),
  },
  {
    key: "event-driven",
    name: "Nền tảng agent hướng sự kiện",
    icon: "📨",
    summary: "API gateway + hàng đợi + worker agent chạy nền trên VPS/Docker, thông báo kết quả.",
    build: () => ({
      nodes: [
        node("user", "user", "Client / Kênh chat", 0, 1, { tech: "Telegram, Web" }),
        node("hook", "webhook", "Webhook ngoài", 0, 2.4),
        node("cron", "scheduler", "Lịch chạy", 0, 3.6, { tech: "cron" }),
        group("edge", "Edge", 1, 0.4, 1, 2.6),
        child("edge", "gw", "api-gateway", "API gateway", 0, 0, { tech: "Nginx + rate limit" }),
        child("edge", "auth", "auth", "Xác thực", 0, 1.1, { tech: "OAuth / API key" }),
        group("vps", "VPS — Docker Compose", 2, 0, 3, 4.6, "Mọi dịch vụ nội bộ, chỉ mở cổng 443 ra ngoài."),
        child("vps", "q", "queue", "Hàng đợi việc", 0, 1, { tech: "Redis Streams / BullMQ" }),
        child("vps", "w1", "worker", "Worker agent", 1, 0.3, { tech: "Node.js" }),
        child("vps", "w2", "agent", "Agent xử lý", 1, 1.6, { tech: "Claude Agent SDK" }),
        child("vps", "db", "du-lieu", "Database", 0, 2.6, { tech: "Postgres" }),
        child("vps", "cache", "cache", "Cache", 1, 2.9, { tech: "Redis" }),
        node("router", "model-router", "Model gateway", 5, 0.8, { tech: "LiteLLM" }),
        node("llm", "llm", "LLM", 6, 0.8, { tech: "Claude Sonnet 5.5" }),
        node("notify", "thong-bao", "Thông báo kết quả", 5, 2.2, { tech: "Telegram bot" }),
        node("obs", "observability", "Giám sát", 5, 3.4, { tech: "Grafana + Langfuse" }),
        node("cost", "cost", "Ngân sách token", 6, 2),
      ],
      edges: [
        edge("user", "gw", "flow", "HTTPS"),
        edge("hook", "gw", "async", "", ["right", "bottom"]),
        edge("gw", "auth", "depends", "", DOWN),
        edge("gw", "q", "async", "đẩy việc"),
        edge("cron", "q", "async", "việc định kỳ"),
        edge("q", "w1", "async", "lấy việc"),
        edge("w1", "w2", "control", "", DOWN),
        edge("w2", "router", "flow", "gọi model"),
        edge("router", "llm", "flow"),
        edge("router", "cost", "depends", "", ["right", "top"]),
        edge("w2", "db", "memory", "lưu kết quả", ["left", "right"]),
        edge("w2", "cache", "memory", "", DOWN),
        edge("w2", "notify", "async", "xong"),
        edge("w1", "obs", "async", "metrics", ["right", "left"]),
      ],
    }),
  },
  {
    key: "mcp-gateway",
    name: "MCP Gateway & kho tool",
    icon: "🔌",
    summary: "Nhiều agent dùng chung tool qua 1 cổng MCP có xác thực, allowlist, audit log, vault.",
    build: () => ({
      nodes: [
        node("cc", "agent", "Claude Code (dev)", 0, 0, { tech: "Claude Opus 5.5" }),
        node("bot", "agent", "Bot Telegram", 0, 1.2, { tech: "Claude Haiku 5.5" }),
        node("int", "agent", "Agent nội bộ", 0, 2.4, { tech: "Claude Agent SDK · Sonnet 5.5" }),
        node("gw", "api-gateway", "MCP Gateway", 1.2, 1.2, {
          description: "1 điểm vào cho mọi MCP server: định tuyến, xác thực, ghi log.",
        }),
        node("auth", "auth", "Xác thực agent", 1.2, 2.6, { tech: "OAuth / mTLS" }),
        node("policy", "guardrail", "Allowlist hành động", 1.2, -0.2, {
          description: "Agent nào được gọi tool nào; hành động phá hủy cần duyệt.",
        }),
        group("trust", "Ranh giới tin cậy", 2.3, -0.3, 2, 4.4, "Chỉ gateway được gọi vào đây."),
        child("trust", "m1", "mcp", "GitHub MCP", 0, 0),
        child("trust", "m2", "mcp", "Postgres MCP (chỉ đọc)", 0, 1),
        child("trust", "m3", "mcp", "Filesystem MCP", 0, 2),
        child("trust", "m4", "mcp", "Browser MCP", 0, 3),
        node("vault", "secret", "Vault", 4.4, 1.2, { tech: "HashiCorp Vault" }),
        node("hitl", "human", "Người duyệt", 4.4, 2.6),
        node("audit", "observability", "Audit log", 1.2, 3.8, { description: "Ai gọi tool gì, lúc nào, kết quả." }),
      ],
      edges: [
        edge("cc", "gw", "tool-call"),
        edge("bot", "gw", "tool-call"),
        edge("int", "gw", "tool-call"),
        edge("gw", "policy", "depends", "", UP),
        edge("gw", "auth", "depends", "", DOWN),
        edge("gw", "m1", "tool-call"),
        edge("gw", "m2", "tool-call"),
        edge("gw", "m3", "tool-call"),
        edge("gw", "m4", "tool-call"),
        edge("m1", "vault", "depends"),
        edge("m2", "vault", "depends"),
        edge("gw", "hitl", "control", "hành động rủi ro", ["right", "left"]),
        edge("auth", "audit", "async", "", DOWN),
      ],
    }),
  },
  {
    key: "rag-pipeline",
    name: "Pipeline RAG",
    icon: "📚",
    summary: "Luồng nạp tài liệu (chunk → embed → vector DB) và luồng hỏi đáp có rerank + trích nguồn.",
    build: () => ({
      nodes: [
        group("ingest", "Nạp tài liệu (chạy nền)", 0, 0, 4, 1.7),
        child("ingest", "src", "knowledge", "Nguồn tài liệu", 0, 0, { tech: "Drive, Notion, PDF" }),
        child("ingest", "chunk", "worker", "Làm sạch + chia chunk", 1, 0),
        child("ingest", "emb", "embedding", "Embedding", 2, 0, { tech: "bge-m3 / Voyage" }),
        child("ingest", "vdb", "vector-db", "Vector DB", 3, 0, { tech: "pgvector / Qdrant" }),
        node("sched", "scheduler", "Đồng bộ định kỳ", -1, 0.4),
        group("query", "Hỏi đáp", 0, 2.2, 4, 1.9),
        child("query", "user", "user", "Người dùng", 0, 0.3),
        child("query", "agent", "agent", "Agent hỏi đáp", 1, 0.3, {
          tech: "Claude Haiku 5.5",
          description: "Viết lại câu hỏi, chọn nguồn, gọi truy hồi.",
        }),
        child("query", "ret", "rag", "Hybrid search + rerank", 2, 0.3),
        child("query", "llm", "llm", "LLM trả lời", 3, 0.3, {
          tech: "Claude Sonnet 5.5",
          description: "Trả lời kèm trích nguồn; không có nguồn thì nói không biết.",
        }),
        node("eval", "eval", "Eval độ chính xác", 4.2, 2.6, { tech: "Golden Q&A" }),
      ],
      edges: [
        edge("sched", "src", "async"),
        edge("src", "chunk", "flow"),
        edge("chunk", "emb", "flow"),
        edge("emb", "vdb", "flow"),
        edge("user", "agent", "flow", "câu hỏi"),
        edge("agent", "ret", "memory"),
        edge("ret", "vdb", "memory", "top-k", UP),
        edge("ret", "llm", "flow", "ngữ cảnh"),
        edge("llm", "eval", "async", "mẫu chấm"),
      ],
    }),
  },
  {
    key: "llmops",
    name: "Vòng LLMOps: Eval & Giám sát",
    icon: "🧪",
    summary: "Trace sản xuất → chấm điểm → sửa prompt → eval hồi quy → deploy lại.",
    build: () => ({
      nodes: [
        node("agent", "agent", "Agent sản xuất", 0, 1, { tech: "Claude Sonnet 5.5" }),
        node("obs", "observability", "Trace + log", 1, 1, { tech: "Langfuse" }),
        node("human", "human", "Người gán nhãn", 2, 0),
        node("judge", "eval", "LLM-as-judge", 2, 2, { tech: "Claude Opus 5.5" }),
        node("ds", "du-lieu", "Golden dataset", 3, 1),
        node("prompt", "prompt", "Prompt registry", 4, 0),
        node("eval", "eval", "Eval hồi quy (CI)", 4, 2, { tech: "Promptfoo" }),
        node("deploy", "container", "Deploy", 5, 1, { tech: "Docker + cron update" }),
        node("cost", "cost", "Theo dõi chi phí", 1, 2.4),
      ],
      edges: [
        edge("agent", "obs", "async", "trace"),
        edge("obs", "human", "flow", "ca lỗi"),
        edge("obs", "judge", "flow", "mẫu ngẫu nhiên"),
        edge("human", "ds", "flow"),
        edge("judge", "ds", "flow"),
        edge("ds", "eval", "depends"),
        edge("prompt", "eval", "flow", "bản mới", DOWN),
        edge("eval", "deploy", "control", "đạt ngưỡng"),
        edge("deploy", "agent", "control", "phiên bản mới", ["top", "top"]),
        edge("obs", "cost", "depends", "", DOWN),
      ],
    }),
  },
  {
    key: "brainstorm",
    name: "Bản đồ brainstorm hạ tầng agent",
    icon: "💡",
    summary: "Ý tưởng trung tâm + 8 nhánh câu hỏi cần trả lời trước khi vẽ kiến trúc chi tiết.",
    build: () => {
      const center = node("c", "ghi-chu", "Ý tưởng hạ tầng AI agent", 2, 2, {
        description: "Một câu: hệ thống này giúp ai làm việc gì nhanh/rẻ/tốt hơn?",
      });
      const branches: [string, string, string, number, number][] = [
        ["goal", "user", "Mục tiêu & người dùng — ai dùng, đo thành công bằng gì?", 0.4, 0.6],
        ["agents", "agent", "Agent & vai trò — 1 agent hay nhiều? ai điều phối?", 2, 0.2],
        ["models", "llm", "Mô hình — model nào cho việc nào, fallback?", 3.6, 0.6],
        ["data", "memory", "Dữ liệu & bộ nhớ — agent cần nhớ gì, RAG từ đâu?", 4.2, 2],
        ["tools", "mcp", "Công cụ & tích hợp — tool/MCP nào, quyền tới đâu?", 3.6, 3.4],
        ["infra", "container", "Hạ tầng — chạy ở đâu, hàng đợi, scale?", 2, 3.8],
        ["safety", "guardrail", "An toàn & giám sát — guardrail, duyệt, tracing, eval?", 0.4, 3.4],
        ["cost", "cost", "Chi phí — ngân sách token/tháng, cache?", -0.2, 2],
      ];
      return {
        nodes: [
          center,
          ...branches.map(([id, type, label, col, row]) => node(id, type, label, col, row)),
          node("q", "binh-luan", "Câu hỏi mở", 5.2, 0.4, {
            description: "Ghi các giả định chưa kiểm chứng ở đây.",
          }),
        ],
        edges: [
          ...branches.map(([id, , , col, row]) => {
            const dx = col - 2;
            const dy = row - 2;
            const sides: [PortSide, PortSide] =
              Math.abs(dx) * 2 >= Math.abs(dy)
                ? dx > 0
                  ? ["right", "left"]
                  : ["left", "right"]
                : dy > 0
                  ? ["bottom", "top"]
                  : ["top", "bottom"];
            return edge("c", id, "flow", "", sides);
          }),
          // Agent nào dùng model nào — nhánh nối nhánh.
          edge("agents", "models", "control", "dùng", ["right", "left"]),
        ],
      };
    },
  },
];

export function getTemplate(key: string): ArchTemplate | undefined {
  return TEMPLATES.find((t) => t.key === key);
}
