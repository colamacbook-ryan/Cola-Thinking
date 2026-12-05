/**
 * Thư viện node của canvas — v2 (05/12/2026): chuyên cho phác thảo kiến
 * trúc hạ tầng AI agent, vẫn giữ nguyên 20 loại node chung của v1.
 *
 * Mỗi loại: khóa ổn định (lưu DB — KHÔNG đổi khóa cũ), nhãn tiếng Việt,
 * biểu tượng (ký tự/emoji, không phụ thuộc thư viện icon), màu, nhóm,
 * gợi ý mô tả + gợi ý công nghệ (datalist ở panel bên phải).
 */

export type NodeCategory =
  | "agent"
  | "model"
  | "tool"
  | "data"
  | "infra"
  | "ops"
  | "general"
  | "frame";

export interface NodeTypeDef {
  key: string;
  label: string;
  icon: string;
  color: string;
  category: NodeCategory;
  /** Một câu giải thích loại node — hiện trong thư viện / bảng lệnh. */
  hint?: string;
  /** Gợi ý ô "Công nghệ / stack" cho loại node này. */
  techSuggestions?: string[];
  /** Từ khóa tìm kiếm thêm (tiếng Anh, viết tắt). */
  keywords?: string;
}

export const NODE_CATEGORIES: { key: NodeCategory; label: string }[] = [
  { key: "agent", label: "Agent & con người" },
  { key: "model", label: "Mô hình & prompt" },
  { key: "tool", label: "Công cụ & tích hợp" },
  { key: "data", label: "Bộ nhớ & dữ liệu" },
  { key: "infra", label: "Hạ tầng" },
  { key: "ops", label: "Vận hành & an toàn" },
  { key: "frame", label: "Khung & ghi chú" },
  { key: "general", label: "Workflow chung" },
];

const LLM_TECH = [
  "Claude Opus 5.5",
  "Claude Sonnet 5.5",
  "Claude Haiku 5.5",
  "GPT",
  "Gemini",
  "Llama (self-host)",
  "Qwen (self-host)",
  "vLLM",
  "Ollama",
];

export const NODE_TYPES: NodeTypeDef[] = [
  /* --- Agent & con người ------------------------------------------ */
  {
    key: "agent",
    label: "Agent",
    icon: "🤖",
    color: "#7c3aed",
    category: "agent",
    hint: "Một agent tự chủ: nhận mục tiêu, suy luận, gọi tool, trả kết quả.",
    techSuggestions: ["Claude Agent SDK", "LangGraph", "CrewAI", "AutoGen", "OpenAI Agents SDK", "Tự viết (loop + tool use)"],
    keywords: "agent react autonomous",
  },
  {
    key: "orchestrator",
    label: "Điều phối (Supervisor)",
    icon: "🧭",
    color: "#6d28d9",
    category: "agent",
    hint: "Agent trưởng chia việc cho agent con, gom kết quả, quyết định khi nào dừng.",
    techSuggestions: ["LangGraph supervisor", "Claude Agent SDK subagents", "Temporal workflow", "Tự viết"],
    keywords: "orchestrator supervisor router coordinator manager",
  },
  {
    key: "planner",
    label: "Lập kế hoạch",
    icon: "🗺️",
    color: "#8b5cf6",
    category: "agent",
    hint: "Bước tách mục tiêu thành kế hoạch/việc con trước khi thực thi.",
    keywords: "planner plan task decomposition",
  },
  {
    key: "human",
    label: "Con người duyệt (HITL)",
    icon: "🙋",
    color: "#0f766e",
    category: "agent",
    hint: "Điểm dừng chờ người duyệt/sửa trước khi agent làm việc rủi ro.",
    techSuggestions: ["Slack approval", "Telegram bot", "Trang duyệt nội bộ", "Email"],
    keywords: "human in the loop hitl approval review",
  },
  {
    key: "user",
    label: "Người dùng / Client",
    icon: "👤",
    color: "#0369a1",
    category: "agent",
    hint: "Nguồn yêu cầu: người dùng cuối, app, kênh chat.",
    techSuggestions: ["Web app", "Mobile app", "Telegram", "Zalo OA", "Slack", "CLI"],
    keywords: "user client customer frontend channel",
  },

  /* --- Mô hình & prompt -------------------------------------------- */
  {
    key: "llm",
    label: "LLM",
    icon: "🧠",
    color: "#db2777",
    category: "model",
    hint: "Mô hình ngôn ngữ mà agent gọi để suy luận/sinh văn bản.",
    techSuggestions: LLM_TECH,
    keywords: "llm model claude gpt gemini inference",
  },
  {
    key: "model-router",
    label: "Model gateway / Router",
    icon: "🔀",
    color: "#be185d",
    category: "model",
    hint: "Lớp chọn model, fallback, cache, giới hạn chi phí trước khi gọi LLM.",
    techSuggestions: ["LiteLLM", "OpenRouter", "Portkey", "Cloudflare AI Gateway", "Tự viết"],
    keywords: "router gateway fallback litellm proxy",
  },
  {
    key: "embedding",
    label: "Embedding",
    icon: "🧬",
    color: "#c026d3",
    category: "model",
    hint: "Mô hình biến văn bản thành vector để tìm kiếm ngữ nghĩa.",
    techSuggestions: ["Voyage", "OpenAI text-embedding", "bge-m3", "multilingual-e5", "Cohere embed"],
    keywords: "embedding vectorize encoder",
  },
  {
    key: "prompt",
    label: "Prompt / Skill",
    icon: "📝",
    color: "#e11d48",
    category: "model",
    hint: "System prompt, skill, template — phần hướng dẫn cho agent.",
    techSuggestions: ["System prompt", "Agent Skills", "Prompt registry", "CLAUDE.md"],
    keywords: "prompt system template skill instruction",
  },

  /* --- Công cụ & tích hợp ------------------------------------------ */
  {
    key: "tool",
    label: "Tool / Function",
    icon: "🔧",
    color: "#2563eb",
    category: "tool",
    hint: "Một hàm agent được phép gọi (tool use / function calling).",
    keywords: "tool function calling action",
  },
  {
    key: "mcp",
    label: "MCP server",
    icon: "🔌",
    color: "#1d4ed8",
    category: "tool",
    hint: "Server Model Context Protocol cung cấp tool/tài nguyên cho agent.",
    techSuggestions: ["GitHub MCP", "Postgres MCP", "Filesystem MCP", "Browser MCP", "MCP tự viết"],
    keywords: "mcp model context protocol server",
  },
  {
    key: "browser",
    label: "Trình duyệt tự động",
    icon: "🌍",
    color: "#0284c7",
    category: "tool",
    hint: "Agent điều khiển trình duyệt (computer use / Playwright).",
    techSuggestions: ["Playwright", "Computer use", "Browserbase", "Puppeteer"],
    keywords: "browser playwright computer use scraping",
  },
  {
    key: "sandbox",
    label: "Sandbox chạy code",
    icon: "📦",
    color: "#0e7490",
    category: "tool",
    hint: "Môi trường cô lập để agent chạy code/lệnh an toàn.",
    techSuggestions: ["Docker", "Firecracker", "E2B", "gVisor", "Code execution tool"],
    keywords: "sandbox code execution interpreter isolate",
  },
  {
    key: "http-api",
    label: "HTTP / API ngoài",
    icon: "🌐",
    color: "#2563eb",
    category: "tool",
    hint: "Dịch vụ bên thứ ba gọi qua HTTP.",
    keywords: "http api rest external service",
  },
  {
    key: "webhook",
    label: "Webhook",
    icon: "🔗",
    color: "#0ea5e9",
    category: "tool",
    keywords: "webhook callback",
  },

  /* --- Bộ nhớ & dữ liệu -------------------------------------------- */
  {
    key: "memory",
    label: "Bộ nhớ agent",
    icon: "💾",
    color: "#059669",
    category: "data",
    hint: "Trí nhớ ngắn hạn (hội thoại) / dài hạn (sự kiện, sở thích) của agent.",
    techSuggestions: ["Memory tool (file)", "Mem0", "Zep", "Redis", "Postgres"],
    keywords: "memory short long term context",
  },
  {
    key: "vector-db",
    label: "Vector DB",
    icon: "🧮",
    color: "#047857",
    category: "data",
    hint: "Kho vector để tìm kiếm ngữ nghĩa.",
    techSuggestions: ["pgvector", "Qdrant", "Weaviate", "Milvus", "Pinecone", "Chroma"],
    keywords: "vector database pgvector qdrant similarity",
  },
  {
    key: "rag",
    label: "RAG / Retriever",
    icon: "📚",
    color: "#10b981",
    category: "data",
    hint: "Lấy ngữ cảnh liên quan (search + rerank) đưa vào prompt.",
    techSuggestions: ["Hybrid search (BM25 + vector)", "Reranker", "LlamaIndex", "Contextual retrieval"],
    keywords: "rag retriever retrieval rerank search",
  },
  {
    key: "knowledge",
    label: "Kho tri thức",
    icon: "📖",
    color: "#15803d",
    category: "data",
    hint: "Nguồn tài liệu gốc: wiki, file, Drive, Notion…",
    techSuggestions: ["Google Drive", "Notion", "Confluence", "Website", "PDF"],
    keywords: "knowledge base docs wiki source",
  },
  {
    key: "du-lieu",
    label: "Database",
    icon: "🗄️",
    color: "#7c3aed",
    category: "data",
    techSuggestions: ["Postgres", "MySQL", "MongoDB", "SQLite", "ClickHouse"],
    keywords: "database db sql data postgres",
  },
  {
    key: "cache",
    label: "Cache",
    icon: "🧊",
    color: "#0891b2",
    category: "data",
    hint: "Cache kết quả / prompt cache để giảm độ trễ và chi phí.",
    techSuggestions: ["Redis", "Valkey", "Prompt caching", "CDN"],
    keywords: "cache redis prompt caching",
  },
  {
    key: "luu-tru",
    label: "Lưu trữ file",
    icon: "🪣",
    color: "#059669",
    category: "data",
    techSuggestions: ["S3", "Cloudflare R2", "GCS", "MinIO"],
    keywords: "storage object s3 bucket file",
  },

  /* --- Hạ tầng ----------------------------------------------------- */
  {
    key: "api-gateway",
    label: "API gateway",
    icon: "🚪",
    color: "#475569",
    category: "infra",
    hint: "Cửa vào hệ thống: định tuyến, xác thực, rate limit.",
    techSuggestions: ["Nginx", "Kong", "Cloudflare", "Traefik", "Next.js API"],
    keywords: "gateway api ingress nginx load balancer",
  },
  {
    key: "queue",
    label: "Hàng đợi / Event bus",
    icon: "📨",
    color: "#ea580c",
    category: "infra",
    hint: "Tách việc dài ra chạy nền, nhận sự kiện bất đồng bộ.",
    techSuggestions: ["Redis Streams", "BullMQ", "RabbitMQ", "Kafka", "NATS", "SQS", "Temporal"],
    keywords: "queue event bus kafka pubsub async message",
  },
  {
    key: "worker",
    label: "Worker",
    icon: "⚙️",
    color: "#64748b",
    category: "infra",
    hint: "Tiến trình chạy nền lấy việc từ hàng đợi.",
    keywords: "worker background job consumer",
  },
  {
    key: "scheduler",
    label: "Lịch chạy / Cron",
    icon: "⏰",
    color: "#d97706",
    category: "infra",
    techSuggestions: ["cron", "systemd timer", "Temporal schedule", "Cloud Scheduler"],
    keywords: "scheduler cron schedule timer",
  },
  {
    key: "container",
    label: "Container / Máy chủ",
    icon: "🐳",
    color: "#0369a1",
    category: "infra",
    hint: "Nơi chạy dịch vụ: VPS, container, cụm Kubernetes, serverless.",
    techSuggestions: ["Docker Compose", "Kubernetes", "VPS", "Cloud Run", "Fly.io", "Vercel"],
    keywords: "container docker kubernetes k8s server vps deploy",
  },
  {
    key: "auth",
    label: "Xác thực / IAM",
    icon: "🔑",
    color: "#a16207",
    category: "infra",
    techSuggestions: ["OAuth / OIDC", "BetterAuth", "API key", "mTLS", "Tailscale"],
    keywords: "auth iam oauth identity permission",
  },
  {
    key: "secret",
    label: "Secrets / Vault",
    icon: "🔐",
    color: "#854d0e",
    category: "infra",
    hint: "Nơi giữ API key, token — agent không được thấy giá trị thật.",
    techSuggestions: ["HashiCorp Vault", "Doppler", "1Password", ".env (0600)", "GCP Secret Manager"],
    keywords: "secret vault key token credential",
  },

  /* --- Vận hành & an toàn ------------------------------------------ */
  {
    key: "guardrail",
    label: "Guardrail",
    icon: "🛡️",
    color: "#b91c1c",
    category: "ops",
    hint: "Lọc đầu vào/đầu ra: prompt injection, PII, nội dung cấm, quyền hành động.",
    techSuggestions: ["Bộ phân loại prompt injection", "Lọc PII", "Allowlist hành động", "Policy engine"],
    keywords: "guardrail safety filter moderation injection pii policy",
  },
  {
    key: "eval",
    label: "Đánh giá (Eval)",
    icon: "🧪",
    color: "#9333ea",
    category: "ops",
    hint: "Bộ test chất lượng agent: golden set, LLM-as-judge, hồi quy.",
    techSuggestions: ["Golden dataset", "LLM-as-judge", "Promptfoo", "Braintrust", "Inspect"],
    keywords: "eval evaluation test benchmark judge",
  },
  {
    key: "observability",
    label: "Giám sát / Tracing",
    icon: "📈",
    color: "#0d9488",
    category: "ops",
    hint: "Log, trace từng bước agent, token, độ trễ, lỗi.",
    techSuggestions: ["OpenTelemetry", "Langfuse", "LangSmith", "Grafana", "Sentry"],
    keywords: "observability tracing logging monitoring metrics otel",
  },
  {
    key: "cost",
    label: "Chi phí / Quota",
    icon: "💰",
    color: "#ca8a04",
    category: "ops",
    hint: "Ngân sách token, giới hạn theo user/agent, cảnh báo chi phí.",
    keywords: "cost budget quota billing token usage",
  },
  {
    key: "thong-bao",
    label: "Thông báo / Cảnh báo",
    icon: "🔔",
    color: "#d97706",
    category: "ops",
    techSuggestions: ["Telegram", "Slack", "Email", "PagerDuty"],
    keywords: "notification alert",
  },

  /* --- Khung & ghi chú --------------------------------------------- */
  {
    key: "group",
    label: "Nhóm / Vùng",
    icon: "▢",
    color: "#6d5ef0",
    category: "frame",
    hint: "Khung bao các node: một VPS, một cụm, một ranh giới tin cậy.",
    keywords: "group frame zone boundary cluster subgraph",
  },
  {
    key: "sticky",
    label: "Giấy nhớ",
    icon: "🗒️",
    color: "#eab308",
    category: "frame",
    hint: "Ghi ý tưởng tự do, câu hỏi mở, giả định.",
    keywords: "sticky note idea memo",
  },
  {
    key: "ghi-chu",
    label: "Ý tưởng",
    icon: "💡",
    color: "#ca8a04",
    category: "frame",
    keywords: "idea note thought",
  },
  {
    key: "binh-luan",
    label: "Câu hỏi mở",
    icon: "❓",
    color: "#be185d",
    category: "frame",
    keywords: "question comment open",
  },

  /* --- Workflow chung (v1) ----------------------------------------- */
  { key: "bat-dau", label: "Bắt đầu", icon: "▶", color: "#16a34a", category: "general", keywords: "start begin" },
  { key: "kich-hoat", label: "Kích hoạt", icon: "⚡", color: "#eab308", category: "general", keywords: "trigger" },
  { key: "code", label: "Code", icon: "</>", color: "#475569", category: "general", keywords: "code script" },
  { key: "ai", label: "AI (chung)", icon: "✦", color: "#db2777", category: "general", keywords: "ai" },
  { key: "email", label: "Email", icon: "✉", color: "#dc2626", category: "general", keywords: "email mail" },
  { key: "quyet-dinh", label: "Quyết định", icon: "◆", color: "#ea580c", category: "general", keywords: "decision if branch" },
  { key: "ket-thuc", label: "Kết thúc", icon: "■", color: "#166534", category: "general", keywords: "end stop" },
  { key: "loc", label: "Lọc", icon: "⧩", color: "#0891b2", category: "general", keywords: "filter" },
  { key: "chuyen-doi", label: "Chuyển đổi", icon: "⇄", color: "#4f46e5", category: "general", keywords: "transform map" },
  { key: "lich-hen", label: "Lịch hẹn", icon: "📅", color: "#0284c7", category: "general", keywords: "calendar" },
  { key: "bieu-mau", label: "Biểu mẫu", icon: "☰", color: "#9333ea", category: "general", keywords: "form" },
  { key: "tim-kiem", label: "Tìm kiếm", icon: "🔍", color: "#0d9488", category: "general", keywords: "search" },
  { key: "tep", label: "Tệp", icon: "📄", color: "#64748b", category: "general", keywords: "file document" },
];

export const NODE_TYPE_MAP: Record<string, NodeTypeDef> = Object.fromEntries(
  NODE_TYPES.map((t) => [t.key, t]),
);

export function getNodeType(key: string): NodeTypeDef {
  return (
    NODE_TYPE_MAP[key] ?? { key, label: key, icon: "•", color: "#64748b", category: "general" }
  );
}

/** Loại node là khung (chứa node con) — vẽ khác, không có cổng nối. */
export function isGroupType(key: string): boolean {
  return key === "group";
}

/** Loại node chỉ để ghi chú — không bị kiểm tra "node mồ côi". */
export function isNoteType(key: string): boolean {
  return key === "sticky" || key === "ghi-chu" || key === "binh-luan" || key === "group";
}

/** Bỏ dấu tiếng Việt + chữ thường — dùng cho tìm kiếm mờ. */
export function normalizeSearch(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
}

/** Lọc thư viện node theo chuỗi tìm (nhãn, khóa, từ khóa, gợi ý). */
export function searchNodeTypes(query: string): NodeTypeDef[] {
  const q = normalizeSearch(query.trim());
  if (!q) return NODE_TYPES;
  return NODE_TYPES.filter((t) =>
    normalizeSearch(`${t.label} ${t.key} ${t.keywords ?? ""} ${t.hint ?? ""}`).includes(q),
  );
}

/** 4 phía nối của node. */
export type PortSide = "top" | "right" | "bottom" | "left";
export const PORT_SIDES: PortSide[] = ["top", "right", "bottom", "left"];

/** 3 kiểu đường dây. */
export type EdgeStyle = "bezier" | "step" | "straight";
export const EDGE_STYLES: { key: EdgeStyle; label: string }[] = [
  { key: "bezier", label: "Cong" },
  { key: "step", label: "Góc vuông" },
  { key: "straight", label: "Thẳng" },
];

/**
 * Loại liên kết (ngữ nghĩa của dây) — v2. Mỗi loại có màu + nét riêng để
 * nhìn sơ đồ là biết dây nào là dữ liệu, điều khiển, gọi tool, sự kiện…
 */
export type EdgeKind = "flow" | "control" | "tool-call" | "async" | "memory" | "depends";

export interface EdgeKindDef {
  key: EdgeKind;
  label: string;
  hint: string;
  color: string;
  /** stroke-dasharray SVG; rỗng = nét liền. */
  dash: string;
}

export const EDGE_KINDS: EdgeKindDef[] = [
  { key: "flow", label: "Luồng dữ liệu", hint: "Dữ liệu/yêu cầu đi từ A sang B", color: "#52525b", dash: "" },
  { key: "control", label: "Điều khiển", hint: "A giao việc / ra lệnh cho B", color: "#6d5ef0", dash: "" },
  { key: "tool-call", label: "Gọi tool", hint: "Agent gọi tool / MCP / API", color: "#2563eb", dash: "6 4" },
  { key: "async", label: "Sự kiện bất đồng bộ", hint: "Qua hàng đợi, webhook, không chờ", color: "#ea580c", dash: "8 5" },
  { key: "memory", label: "Đọc/ghi bộ nhớ", hint: "Truy xuất hoặc lưu vào bộ nhớ/kho", color: "#059669", dash: "2 4" },
  { key: "depends", label: "Phụ thuộc", hint: "A cần B để chạy (không phải luồng)", color: "#a1a1aa", dash: "3 3" },
];

export const EDGE_KIND_MAP: Record<string, EdgeKindDef> = Object.fromEntries(
  EDGE_KINDS.map((k) => [k.key, k]),
);

export function getEdgeKind(key: string | null | undefined): EdgeKindDef {
  return EDGE_KIND_MAP[key ?? "flow"] ?? EDGE_KINDS[0];
}

/** Trạng thái của một thành phần trong kiến trúc. */
export type NodeStatus = "idea" | "planned" | "building" | "done" | "risk";

export const NODE_STATUSES: { key: NodeStatus; label: string; color: string }[] = [
  { key: "idea", label: "Ý tưởng", color: "#a1a1aa" },
  { key: "planned", label: "Đã chốt", color: "#6d5ef0" },
  { key: "building", label: "Đang làm", color: "#d97706" },
  { key: "done", label: "Đang chạy", color: "#16a34a" },
  { key: "risk", label: "Rủi ro / xem lại", color: "#dc2626" },
];

export function getNodeStatus(key: string | null | undefined) {
  return NODE_STATUSES.find((s) => s.key === key) ?? NODE_STATUSES[0];
}

/** Bảng màu tùy chọn cho node (ghi đè màu theo loại). */
export const NODE_COLORS = [
  "#6d5ef0",
  "#7c3aed",
  "#db2777",
  "#dc2626",
  "#ea580c",
  "#ca8a04",
  "#16a34a",
  "#0d9488",
  "#0284c7",
  "#2563eb",
  "#475569",
];
