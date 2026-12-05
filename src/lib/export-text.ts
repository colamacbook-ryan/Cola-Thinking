/**
 * Xuất sơ đồ ra văn bản: Markdown (đọc / dán cho AI), Mermaid (dán vào
 * GitHub, Notion, Obsidian…), và prompt hoàn chỉnh để nhờ AI review kiến
 * trúc. Thuần hàm — dùng được cả client lẫn server, có test.
 */
import type { Graph, GraphNode } from "./graph";
import {
  AI_CATEGORIES,
  NODE_CATEGORIES,
  getEdgeKind,
  getNodeStatus,
  getNodeType,
  isGroupType,
} from "./node-types";

function nodeName(n: GraphNode | undefined): string {
  if (!n) return "?";
  return n.label.trim() || getNodeType(n.type).label;
}

/** Markdown có cấu trúc: thành phần theo nhóm/khung, kết nối, ghi chú. */
export function graphToMarkdown(projectName: string, graph: Graph): string {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const lines: string[] = [];
  lines.push(`# ${projectName}`);
  lines.push("");
  lines.push(
    `_${graph.nodes.length} thành phần · ${graph.edges.length} kết nối — xuất từ Cola-Thinking_`,
  );

  const groups = graph.nodes.filter((n) => isGroupType(n.type));
  if (groups.length > 0) {
    lines.push("", "## Vùng / ranh giới");
    for (const g of groups) {
      const members = graph.nodes.filter((n) => n.parentId === g.id).map(nodeName);
      lines.push(`- **${nodeName(g)}**${members.length ? `: ${members.join(", ")}` : " (trống)"}`);
      if (g.description.trim()) lines.push(`  - ${g.description.trim().replace(/\n+/g, " ")}`);
    }
  }

  lines.push("", "## Thành phần");
  for (const cat of NODE_CATEGORIES) {
    const items = graph.nodes.filter(
      (n) => !isGroupType(n.type) && getNodeType(n.type).category === cat.key,
    );
    if (items.length === 0) continue;
    lines.push("", `### ${cat.label}`);
    for (const n of items) {
      const def = getNodeType(n.type);
      const meta: string[] = [def.label];
      if (n.tech.trim()) meta.push(`công nghệ: ${n.tech.trim()}`);
      meta.push(`trạng thái: ${getNodeStatus(n.status).label}`);
      const parent = n.parentId ? byId.get(n.parentId) : undefined;
      if (parent) meta.push(`thuộc: ${nodeName(parent)}`);
      if (n.tags.length) meta.push(`tag: ${n.tags.join(", ")}`);
      lines.push(`- **${nodeName(n)}** (${meta.join(" · ")})`);
      if (n.description.trim()) {
        for (const l of n.description.trim().split(/\n/)) lines.push(`  ${l}`);
      }
      if (n.annotation?.trim()) lines.push(`  > ${n.annotation.trim().replace(/\n+/g, " ")}`);
    }
  }

  if (graph.edges.length > 0) {
    lines.push("", "## Kết nối");
    for (const e of graph.edges) {
      const kind = getEdgeKind(e.kind).label;
      const label = e.label.trim() ? ` "${e.label.trim()}"` : "";
      lines.push(
        `- ${nodeName(byId.get(e.sourceNodeId))} → ${nodeName(byId.get(e.targetNodeId))} [${kind}]${label}`,
      );
      if (e.annotation?.trim()) lines.push(`  > ${e.annotation.trim().replace(/\n+/g, " ")}`);
    }
  }
  lines.push("");
  return lines.join("\n");
}

/** Id an toàn cho Mermaid (chỉ chữ/số/_). */
function mermaidId(id: string, index: Map<string, string>): string {
  if (!index.has(id)) index.set(id, `n${index.size + 1}`);
  return index.get(id)!;
}

/** Chuỗi an toàn trong nhãn Mermaid "...". */
function mermaidText(text: string): string {
  return text.replace(/"/g, "'").replace(/[\r\n]+/g, " ").replace(/[<>]/g, "").trim() || " ";
}

/** Mermaid flowchart: khung → subgraph, loại dây → kiểu mũi tên. */
export function graphToMermaid(graph: Graph, direction: "LR" | "TB" = "LR"): string {
  const ids = new Map<string, string>();
  const lines: string[] = [`flowchart ${direction}`];
  const childrenOf = new Map<string | null, GraphNode[]>();
  for (const n of graph.nodes) {
    const key = n.parentId ?? null;
    const list = childrenOf.get(key) ?? [];
    list.push(n);
    childrenOf.set(key, list);
  }
  const emit = (parentId: string | null, indent: string) => {
    for (const n of childrenOf.get(parentId) ?? []) {
      const def = getNodeType(n.type);
      const text = mermaidText(`${def.icon} ${nodeName(n)}${n.tech.trim() ? ` (${n.tech.trim()})` : ""}`);
      if (isGroupType(n.type)) {
        lines.push(`${indent}subgraph ${mermaidId(n.id, ids)}["${mermaidText(nodeName(n))}"]`);
        emit(n.id, `${indent}  `);
        lines.push(`${indent}end`);
      } else if (def.category === "data" && n.type !== "rag") {
        lines.push(`${indent}${mermaidId(n.id, ids)}[("${text}")]`);
      } else if (n.type === "quyet-dinh") {
        lines.push(`${indent}${mermaidId(n.id, ids)}{"${text}"}`);
      } else if (def.category === "agent") {
        lines.push(`${indent}${mermaidId(n.id, ids)}(["${text}"])`);
      } else {
        lines.push(`${indent}${mermaidId(n.id, ids)}["${text}"]`);
      }
    }
  };
  emit(null, "  ");
  const known = new Set(graph.nodes.map((n) => n.id));
  for (const e of graph.edges) {
    if (!known.has(e.sourceNodeId) || !known.has(e.targetNodeId)) continue;
    const arrow =
      e.kind === "async" || e.kind === "tool-call" || e.kind === "memory" || e.kind === "depends"
        ? "-.->"
        : e.kind === "control"
          ? "==>"
          : "-->";
    const label = e.label.trim() ? `|"${mermaidText(e.label)}"|` : "";
    lines.push(`  ${mermaidId(e.sourceNodeId, ids)} ${arrow}${label} ${mermaidId(e.targetNodeId, ids)}`);
  }
  return lines.join("\n") + "\n";
}

/** Prompt hoàn chỉnh để dán cho AI (Claude…) nhờ review / phát triển tiếp. */
/** Sơ đồ có thành phần AI agent không — để chọn lời nhắc review phù hợp. */
export function isAiGraph(graph: Graph): boolean {
  return graph.nodes.some((n) => AI_CATEGORIES.has(getNodeType(n.type).category));
}

export function graphToAiPrompt(projectName: string, graph: Graph): string {
  const intro = isAiGraph(graph)
    ? [
        "Bạn là kiến trúc sư hạ tầng AI agent giàu kinh nghiệm.",
        `Dưới đây là bản phác thảo kiến trúc "${projectName}" tôi vẽ trên Cola-Thinking (dạng Markdown, kèm sơ đồ Mermaid).`,
        "",
        "Hãy:",
        "1. Tóm tắt kiến trúc trong 3–5 câu (luồng chính, agent nào làm gì).",
        "2. Chỉ ra điểm yếu: điểm lỗi đơn lẻ, thiếu guardrail/human-in-the-loop, thiếu giám sát/eval, rủi ro chi phí token, rủi ro bảo mật (prompt injection, lộ secret, quyền tool quá rộng).",
        "3. Đề xuất cải tiến cụ thể, xếp theo mức ưu tiên, kèm công nghệ gợi ý.",
        "4. Liệt kê câu hỏi mở tôi cần trả lời trước khi xây.",
      ]
    : [
        "Bạn là cố vấn chiến lược và lập kế hoạch giàu kinh nghiệm.",
        `Dưới đây là sơ đồ "${projectName}" tôi phác thảo trên Cola-Thinking (dạng Markdown, kèm sơ đồ Mermaid).`,
        "",
        "Hãy:",
        "1. Tóm tắt nội dung trong 3–5 câu (mục tiêu, luồng chính, ai làm gì).",
        "2. Chỉ ra lỗ hổng: bước còn thiếu, mục tiêu chưa đo được, rủi ro chưa có phương án, nguồn lực/ngân sách/thời gian chưa rõ, điểm nghẽn.",
        "3. Đề xuất bổ sung cụ thể, xếp theo mức ưu tiên.",
        "4. Liệt kê câu hỏi mở tôi cần trả lời trước khi triển khai.",
      ];
  return [
    ...intro,
    "",
    "---",
    "",
    graphToMarkdown(projectName, graph),
    "## Sơ đồ Mermaid",
    "",
    "```mermaid",
    graphToMermaid(graph).trimEnd(),
    "```",
    "",
  ].join("\n");
}
