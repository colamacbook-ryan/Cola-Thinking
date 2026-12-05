/**
 * Kiểm tra kiến trúc AI agent — các luật "kiến trúc sư hay nhắc" chạy ngay
 * trên sơ đồ, không cần AI. Mỗi phát hiện có mức độ + node liên quan để
 * bấm vào là nhảy tới.
 *
 * Luật cố ý mang tính GỢI Ý (brainstorm), không chặn lưu.
 */
import type { Graph, GraphNode } from "./graph";
import { getNodeType, isGroupType, isNoteType } from "./node-types";

export type LintSeverity = "error" | "warning" | "info";

export interface LintIssue {
  id: string;
  severity: LintSeverity;
  title: string;
  detail: string;
  nodeIds: string[];
}

const AGENT_TYPES = new Set(["agent", "orchestrator", "planner"]);
const MODEL_TYPES = new Set(["llm", "model-router", "ai"]);
const ACTION_TOOL_TYPES = new Set(["tool", "mcp", "browser", "sandbox", "http-api"]);

function name(n: GraphNode): string {
  return n.label.trim() || getNodeType(n.type).label;
}

export function lintGraph(graph: Graph): LintIssue[] {
  const issues: LintIssue[] = [];
  const nodes = graph.nodes;
  const byType = (types: Set<string>) => nodes.filter((n) => types.has(n.type));
  const hasType = (...types: string[]) => nodes.some((n) => types.includes(n.type));

  // Láng giềng vô hướng (dây theo cả 2 chiều đều tính là "nối").
  const neighbors = new Map<string, Set<string>>();
  for (const n of nodes) neighbors.set(n.id, new Set());
  for (const e of graph.edges) {
    neighbors.get(e.sourceNodeId)?.add(e.targetNodeId);
    neighbors.get(e.targetNodeId)?.add(e.sourceNodeId);
  }
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const neighborTypes = (id: string) =>
    new Set([...(neighbors.get(id) ?? [])].map((x) => byId.get(x)?.type ?? ""));

  /* 1. Node mồ côi */
  const orphans = nodes.filter(
    (n) => !isNoteType(n.type) && (neighbors.get(n.id)?.size ?? 0) === 0,
  );
  if (orphans.length > 0 && nodes.length > 1) {
    issues.push({
      id: "orphan",
      severity: "warning",
      title: `${orphans.length} thành phần chưa nối với gì`,
      detail: `Chưa rõ vai trò trong luồng: ${orphans.slice(0, 6).map(name).join(", ")}${orphans.length > 6 ? "…" : ""}.`,
      nodeIds: orphans.map((n) => n.id),
    });
  }

  /* 2. Agent không có mô hình */
  const agents = byType(AGENT_TYPES);
  const brainless = agents.filter((a) => {
    const nt = neighborTypes(a.id);
    return ![...MODEL_TYPES].some((t) => nt.has(t)) && !a.tech.trim();
  });
  if (brainless.length > 0) {
    issues.push({
      id: "agent-no-llm",
      severity: "error",
      title: "Agent chưa có mô hình (LLM)",
      detail: `${brainless.map(name).join(", ")} chưa nối tới LLM / Model gateway và chưa ghi công nghệ — agent dùng model nào?`,
      nodeIds: brainless.map((n) => n.id),
    });
  }

  /* 3. Có agent/LLM nhưng không có giám sát */
  if ((agents.length > 0 || hasType("llm")) && !hasType("observability")) {
    issues.push({
      id: "no-observability",
      severity: "warning",
      title: "Chưa có Giám sát / Tracing",
      detail:
        "Agent chạy nhiều bước rất khó gỡ lỗi nếu không trace từng lần gọi model/tool (token, độ trễ, lỗi). Thêm node Giám sát.",
      nodeIds: [],
    });
  }

  /* 4. Nhận input từ người dùng nhưng không có guardrail */
  if (hasType("user") && (agents.length > 0 || hasType("llm")) && !hasType("guardrail")) {
    issues.push({
      id: "no-guardrail",
      severity: "warning",
      title: "Input người dùng đi thẳng vào agent, chưa có Guardrail",
      detail:
        "Cân nhắc lớp lọc prompt injection / PII / nội dung cấm ở đầu vào và kiểm tra đầu ra trước khi hành động.",
      nodeIds: byType(new Set(["user"])).map((n) => n.id),
    });
  }

  /* 5. Agent có tool hành động nhưng không có người duyệt / guardrail */
  const actingAgents = agents.filter((a) =>
    [...ACTION_TOOL_TYPES].some((t) => neighborTypes(a.id).has(t)),
  );
  if (actingAgents.length > 0 && !hasType("human") && !hasType("guardrail")) {
    issues.push({
      id: "no-hitl",
      severity: "info",
      title: "Agent có tool hành động nhưng chưa có điểm duyệt",
      detail: `${actingAgents.map(name).join(", ")} gọi tool/MCP/trình duyệt/sandbox. Việc rủi ro (xóa, gửi, thanh toán, deploy) nên qua Con người duyệt (HITL) hoặc allowlist.`,
      nodeIds: actingAgents.map((n) => n.id),
    });
  }

  /* 6. Vector DB không có embedding */
  if (hasType("vector-db") && !hasType("embedding")) {
    issues.push({
      id: "vector-no-embedding",
      severity: "info",
      title: "Có Vector DB nhưng chưa có Embedding",
      detail: "Ai tạo vector để ghi vào Vector DB? Thêm node Embedding (và luồng nạp tài liệu).",
      nodeIds: byType(new Set(["vector-db"])).map((n) => n.id),
    });
  }

  /* 7. Tool / API ngoài nhưng chưa có chỗ giữ secret */
  if (hasType("mcp", "http-api", "tool") && !hasType("secret")) {
    issues.push({
      id: "no-secret",
      severity: "info",
      title: "API key / token để ở đâu?",
      detail:
        "Có tool/MCP/API ngoài nhưng chưa có node Secrets/Vault. Agent không nên thấy giá trị key thật.",
      nodeIds: [],
    });
  }

  /* 8. Nhiều LLM nhưng không có kiểm soát chi phí */
  const llmCount = byType(new Set(["llm"])).length + agents.length;
  if (llmCount >= 3 && !hasType("cost", "model-router")) {
    issues.push({
      id: "no-cost",
      severity: "info",
      title: "Chưa kiểm soát chi phí token",
      detail:
        "Nhiều agent/LLM gọi song song dễ đội chi phí. Thêm Model gateway (cache, fallback, giới hạn) hoặc node Chi phí / Quota.",
      nodeIds: [],
    });
  }

  /* 9. Agent có nhưng chưa có eval */
  if (agents.length >= 2 && !hasType("eval")) {
    issues.push({
      id: "no-eval",
      severity: "info",
      title: "Chưa có Đánh giá (Eval)",
      detail:
        "Hệ nhiều agent cần bộ test hồi quy (golden set / LLM-as-judge) để đổi prompt/model mà không vỡ chất lượng.",
      nodeIds: [],
    });
  }

  /* 10. Vòng lặp giữa các agent → cần điều kiện dừng */
  const agentIds = new Set(agents.map((a) => a.id));
  const cycle = findAgentCycle(graph, agentIds);
  if (cycle.length > 0) {
    issues.push({
      id: "agent-loop",
      severity: "info",
      title: "Có vòng lặp giữa các agent",
      detail: `${cycle.map((id) => name(byId.get(id)!)).join(" → ")} → … Ghi rõ điều kiện dừng / số vòng tối đa để tránh lặp vô hạn tốn token.`,
      nodeIds: cycle,
    });
  }

  /* 11. Thành phần đánh dấu rủi ro */
  const risky = nodes.filter((n) => n.status === "risk");
  if (risky.length > 0) {
    issues.push({
      id: "risk",
      severity: "warning",
      title: `${risky.length} thành phần đánh dấu Rủi ro`,
      detail: risky.map(name).join(", "),
      nodeIds: risky.map((n) => n.id),
    });
  }

  /* 12. Kế hoạch: mục tiêu chưa có thước đo */
  const goals = byType(new Set(["muc-tieu"]));
  const unmeasured = goals.filter((g) => !neighborTypes(g.id).has("kpi"));
  if (unmeasured.length > 0) {
    issues.push({
      id: "goal-no-kpi",
      severity: "info",
      title: "Mục tiêu chưa có chỉ số đo",
      detail: `${unmeasured.map(name).join(", ")} — làm sao biết đã đạt? Nối tới node Chỉ số / KPI (con số + hạn chót).`,
      nodeIds: unmeasured.map((n) => n.id),
    });
  }

  /* 13. Kế hoạch: rủi ro chưa có phương án */
  const RESPONSE_TYPES = ["giai-phap", "cong-viec", "quyet-dinh", "vai-tro", "guardrail", "human"];
  const unhandled = byType(new Set(["rui-ro"])).filter(
    (r) => !RESPONSE_TYPES.some((t) => neighborTypes(r.id).has(t)),
  );
  if (unhandled.length > 0) {
    issues.push({
      id: "risk-no-plan",
      severity: "info",
      title: "Rủi ro chưa có phương án xử lý",
      detail: `${unhandled.map(name).join(", ")} — nối tới Giải pháp / Công việc, hoặc người chịu trách nhiệm.`,
      nodeIds: unhandled.map((n) => n.id),
    });
  }

  /* 14. Node chưa đặt tên */
  const unnamed = nodes.filter((n) => !isGroupType(n.type) && !n.label.trim());
  if (unnamed.length > 0) {
    issues.push({
      id: "unnamed",
      severity: "info",
      title: `${unnamed.length} node chưa đặt tên`,
      detail: "Đặt tên rõ vai trò giúp người khác (và AI) đọc sơ đồ.",
      nodeIds: unnamed.map((n) => n.id),
    });
  }

  const order: Record<LintSeverity, number> = { error: 0, warning: 1, info: 2 };
  return issues.sort((a, b) => order[a.severity] - order[b.severity]);
}

/** Tìm 1 chu trình có hướng chỉ gồm agent (DFS). Rỗng nếu không có. */
function findAgentCycle(graph: Graph, agentIds: Set<string>): string[] {
  const out = new Map<string, string[]>();
  for (const e of graph.edges) {
    if (agentIds.has(e.sourceNodeId) && agentIds.has(e.targetNodeId)) {
      const list = out.get(e.sourceNodeId) ?? [];
      list.push(e.targetNodeId);
      out.set(e.sourceNodeId, list);
    }
  }
  const state = new Map<string, 1 | 2>();
  const stack: string[] = [];
  let found: string[] = [];
  const dfs = (id: string): boolean => {
    state.set(id, 1);
    stack.push(id);
    for (const next of out.get(id) ?? []) {
      if (state.get(next) === 1) {
        found = stack.slice(stack.indexOf(next));
        return true;
      }
      if (!state.has(next) && dfs(next)) return true;
    }
    stack.pop();
    state.set(id, 2);
    return false;
  };
  for (const id of agentIds) {
    if (!state.has(id) && dfs(id)) break;
  }
  return found;
}
