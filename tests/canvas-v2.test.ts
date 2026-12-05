/**
 * Test cho các module thuần của canvas v2: chuẩn hóa sơ đồ, thao tác
 * canvas, tự sắp xếp, kiểm tra kiến trúc, xuất văn bản, mẫu kiến trúc.
 */
import { describe, expect, it } from "vitest";
import {
  breakParentCycles,
  graphInputSchema,
  normalizeGraph,
  parseTags,
  sortParentsFirst,
  type Graph,
  type GraphNode,
} from "../src/lib/graph";
import {
  childPosition,
  extractSubgraph,
  fitGroupsToChildren,
  GROUP_PAD,
  graphBounds,
  inferEdgeKind,
  prepareInsert,
} from "../src/lib/canvas-ops";
import { layoutGraph } from "../src/lib/auto-layout";
import { lintGraph } from "../src/lib/arch-lint";
import { graphToAiPrompt, graphToMarkdown, graphToMermaid } from "../src/lib/export-text";
import { TEMPLATES } from "../src/lib/templates";
import { NODE_TYPES, searchNodeTypes } from "../src/lib/node-types";
import { flowToGraph, graphToFlow } from "../src/lib/flow-convert";

function n(id: string, type: string, label = id, extra: Partial<GraphNode> = {}): GraphNode {
  return {
    id,
    type,
    label,
    positionX: 0,
    positionY: 0,
    annotation: null,
    description: "",
    status: "idea",
    color: null,
    width: null,
    height: null,
    parentId: null,
    tags: [],
    tech: "",
    ...extra,
  };
}
const e = (id: string, s: string, t: string, kind: Graph["edges"][number]["kind"] = "flow") => ({
  id,
  sourceNodeId: s,
  targetNodeId: t,
  sourceSide: "right" as const,
  targetSide: "left" as const,
  edgeStyle: "bezier" as const,
  kind,
  animated: false,
  label: "",
  annotation: null,
});

describe("node-types", () => {
  it("giữ nguyên 20 khóa node của v1 (dữ liệu cũ không vỡ)", () => {
    const keys = new Set(NODE_TYPES.map((t) => t.key));
    for (const k of [
      "bat-dau", "kich-hoat", "webhook", "http-api", "code", "du-lieu", "ai", "email", "ghi-chu", "quyet-dinh",
      "ket-thuc", "loc", "chuyen-doi", "luu-tru", "thong-bao", "lich-hen", "bieu-mau", "tim-kiem", "tep", "binh-luan",
    ]) {
      expect(keys.has(k)).toBe(true);
    }
  });
  it("khóa không trùng", () => {
    expect(new Set(NODE_TYPES.map((t) => t.key)).size).toBe(NODE_TYPES.length);
  });
  it("tìm kiếm bỏ dấu, tìm theo từ khóa tiếng Anh", () => {
    expect(searchNodeTypes("vector").some((t) => t.key === "vector-db")).toBe(true);
    expect(searchNodeTypes("hang doi").some((t) => t.key === "queue")).toBe(true);
    expect(searchNodeTypes("mcp")[0].key).toBe("mcp");
  });
});

describe("graph.normalizeGraph", () => {
  it("điền mặc định v2, bỏ dây trỏ node không có, bỏ cha không phải vùng", () => {
    const parsed = graphInputSchema.parse({
      nodes: [
        { id: "a", type: "agent", label: "A", positionX: 0, positionY: 0 },
        { id: "b", type: "llm", label: "B", positionX: 1, positionY: 1, parentId: "a" },
      ],
      edges: [
        { id: "e1", sourceNodeId: "a", targetNodeId: "b", sourceSide: "right", targetSide: "left", edgeStyle: "bezier", label: "" },
        { id: "e2", sourceNodeId: "a", targetNodeId: "zzz", sourceSide: "right", targetSide: "left", edgeStyle: "bezier", label: "" },
      ],
    });
    const g = normalizeGraph(parsed);
    expect(g.nodes[1].parentId).toBeNull();
    expect(g.nodes[0]).toMatchObject({ status: "idea", tags: [], tech: "", description: "" });
    expect(g.edges).toHaveLength(1);
    expect(g.edges[0]).toMatchObject({ kind: "flow", animated: false });
  });
  it("cắt vòng khung lồng nhau", () => {
    const nodes = breakParentCycles([
      n("g1", "group", "g1", { parentId: "g2" }),
      n("g2", "group", "g2", { parentId: "g1" }),
    ]);
    expect(nodes.some((x) => x.parentId === null)).toBe(true);
  });
  it("sắp cha trước con", () => {
    const sorted = sortParentsFirst([n("c", "agent", "c", { parentId: "g" }), n("g", "group")]);
    expect(sorted.map((x) => x.id)).toEqual(["g", "c"]);
  });
  it("tách tag, bỏ trùng không phân biệt hoa thường", () => {
    expect(parseTags("mvp, MVP; bảo-mật\n giai đoạn 2,")).toEqual(["mvp", "bảo-mật", "giai đoạn 2"]);
  });
});

describe("flow-convert", () => {
  it("graph → React Flow → graph giữ nguyên dữ liệu", () => {
    const g: Graph = {
      nodes: [
        n("g", "group", "VPS", { width: 500, height: 300, positionX: 10, positionY: 20 }),
        n("a", "agent", "A", { parentId: "g", tech: "x", tags: ["t"], status: "risk", color: "#ff0000" }),
      ],
      edges: [{ ...e("e", "g", "a", "async"), animated: true, sourceSide: "bottom", targetSide: "top" }],
    };
    const flow = graphToFlow(g);
    expect(flow.nodes[0].type).toBe("group");
    expect(flow.nodes[1].parentId).toBe("g");
    expect(flowToGraph(flow.nodes, flow.edges)).toEqual(g);
  });
});

describe("canvas-ops", () => {
  const g: Graph = {
    nodes: [
      n("grp", "group", "G", { positionX: 100, positionY: 100, width: 400, height: 300 }),
      n("in", "agent", "In", { parentId: "grp", positionX: 10, positionY: 20 }),
      n("out", "llm", "Out", { positionX: 600, positionY: 0 }),
    ],
    edges: [e("e1", "in", "out"), e("e2", "out", "grp")],
  };

  it("extractSubgraph: chọn vùng kéo theo node con; node con lẻ tách khỏi vùng", () => {
    const withGroup = extractSubgraph(g, ["grp"]);
    expect(withGroup.nodes.map((x) => x.id).sort()).toEqual(["grp", "in"]);
    const alone = extractSubgraph(g, ["in", "out"]);
    const inNode = alone.nodes.find((x) => x.id === "in")!;
    expect(inNode.parentId).toBeNull();
    expect([inNode.positionX, inNode.positionY]).toEqual([110, 120]);
    expect(alone.edges.map((x) => x.id)).toEqual(["e1"]);
  });

  it("prepareInsert: đổi id mới, giữ liên kết cha/dây, dời tới vị trí đích", () => {
    let i = 0;
    const out = prepareInsert(g, { x: 1000, y: 500 }, () => `new-${++i}`);
    const ids = new Set(out.nodes.map((x) => x.id));
    expect(ids.has("grp")).toBe(false);
    const child = out.nodes.find((x) => x.label === "In")!;
    expect(ids.has(child.parentId!)).toBe(true);
    expect(out.edges.every((x) => ids.has(x.sourceNodeId) && ids.has(x.targetNodeId))).toBe(true);
    const b = graphBounds(out)!;
    expect([b.x, b.y]).toEqual([1000, 500]);
  });

  it("childPosition: con đầu tiên ngang hàng cha, con sau xếp dưới", () => {
    const parent = { positionX: 0, positionY: 0 };
    const size = { width: 220, height: 76 };
    const first = childPosition(parent, size, []);
    expect(first.x).toBeGreaterThan(220);
    expect(first.y).toBe(0);
    const second = childPosition(parent, size, [{ positionX: first.x, positionY: 0 }]);
    expect(second.y).toBeGreaterThan(76);
  });

  it("inferEdgeKind: đoán loại dây theo loại node", () => {
    expect(inferEdgeKind("agent", "mcp")).toBe("tool-call");
    expect(inferEdgeKind("orchestrator", "agent")).toBe("control");
    expect(inferEdgeKind("agent", "vector-db")).toBe("memory");
    expect(inferEdgeKind("api-gateway", "queue")).toBe("async");
    expect(inferEdgeKind("mcp", "secret")).toBe("depends");
    expect(inferEdgeKind("user", "guardrail")).toBe("flow");
  });
});

describe("auto-layout", () => {
  const size = { width: 200, height: 80 };
  it("xếp lớp theo hướng dây (LR): nguồn bên trái đích", () => {
    const pos = layoutGraph(
      ["a", "b", "c"].map((id) => ({ id, ...size })),
      [
        { source: "a", target: "b" },
        { source: "b", target: "c" },
      ],
    );
    expect(pos.get("a")!.x).toBeLessThan(pos.get("b")!.x);
    expect(pos.get("b")!.x).toBeLessThan(pos.get("c")!.x);
  });
  it("chịu được chu trình và node rời, không đè nhau", () => {
    const ids = ["a", "b", "c", "d"];
    const pos = layoutGraph(
      ids.map((id) => ({ id, ...size })),
      [
        { source: "a", target: "b" },
        { source: "b", target: "a" },
        { source: "a", target: "c" },
      ],
      { direction: "TB" },
    );
    expect(pos.size).toBe(4);
    const boxes = ids.map((id) => pos.get(id)!);
    for (let i = 0; i < boxes.length; i += 1) {
      for (let j = i + 1; j < boxes.length; j += 1) {
        const overlap =
          Math.abs(boxes[i].x - boxes[j].x) < size.width && Math.abs(boxes[i].y - boxes[j].y) < size.height;
        expect(overlap).toBe(false);
      }
    }
  });
});

describe("arch-lint", () => {
  it("bắt agent thiếu LLM, thiếu tracing, thiếu guardrail khi có user", () => {
    const issues = lintGraph({
      nodes: [n("u", "user"), n("a", "agent", "Agent X")],
      edges: [e("1", "u", "a")],
    });
    const ids = issues.map((i) => i.id);
    expect(ids).toContain("agent-no-llm");
    expect(ids).toContain("no-observability");
    expect(ids).toContain("no-guardrail");
    expect(issues[0].severity).toBe("error");
  });
  it("agent có ghi công nghệ thì không báo thiếu LLM", () => {
    const issues = lintGraph({ nodes: [n("a", "agent", "A", { tech: "Claude Sonnet 5.5" })], edges: [] });
    expect(issues.map((i) => i.id)).not.toContain("agent-no-llm");
  });
  it("phát hiện vòng lặp giữa các agent", () => {
    const issues = lintGraph({
      nodes: [n("a", "agent", "A", { tech: "x" }), n("b", "agent", "B", { tech: "x" })],
      edges: [e("1", "a", "b"), e("2", "b", "a")],
    });
    expect(issues.find((i) => i.id === "agent-loop")?.nodeIds.sort()).toEqual(["a", "b"]);
  });
  it("sơ đồ đầy đủ thì không có lỗi nặng", () => {
    const issues = lintGraph(TEMPLATES.find((t) => t.key === "single-agent")!.build());
    expect(issues.filter((i) => i.severity === "error")).toEqual([]);
  });
});

describe("export-text", () => {
  const g: Graph = {
    nodes: [
      n("vps", "group", "VPS \"prod\""),
      n("a", "agent", "Agent", { parentId: "vps", tech: "Claude Sonnet 5.5", description: "Làm việc A" }),
      n("v", "vector-db", "Kho vector"),
    ],
    edges: [{ ...e("1", "a", "v", "memory"), label: "tìm" }],
  };
  it("Markdown có thành phần theo nhóm, vùng, kết nối", () => {
    const md = graphToMarkdown("Dự án X", g);
    expect(md).toContain("# Dự án X");
    expect(md).toContain("**VPS \"prod\"**: Agent");
    expect(md).toContain("công nghệ: Claude Sonnet 5.5");
    expect(md).toContain("Agent → Kho vector [Đọc/ghi bộ nhớ] \"tìm\"");
  });
  it("Mermaid hợp lệ: subgraph cho vùng, không lọt dấu nháy kép trong nhãn", () => {
    const mm = graphToMermaid(g);
    expect(mm.startsWith("flowchart LR")).toBe(true);
    expect(mm).toContain("subgraph");
    expect(mm).toContain("end");
    expect(mm).toContain("-.->");
    expect(mm).not.toContain('"prod"');
  });
  it("Prompt AI gồm yêu cầu review + Markdown + Mermaid", () => {
    const p = graphToAiPrompt("Dự án X", g);
    expect(p).toContain("kiến trúc sư");
    expect(p).toContain("```mermaid");
  });
});

describe("templates", () => {
  it.each(TEMPLATES.map((t) => [t.key, t] as const))("mẫu %s hợp lệ theo schema lưu", (_key, t) => {
    const g = t.build();
    const parsed = graphInputSchema.safeParse(g);
    expect(parsed.success).toBe(true);
    const norm = normalizeGraph(parsed.data!);
    expect(norm.edges).toHaveLength(g.edges.length);
    const ids = new Set(g.nodes.map((x) => x.id));
    expect(ids.size).toBe(g.nodes.length);
    for (const x of g.nodes) {
      if (x.parentId) expect(g.nodes.find((p) => p.id === x.parentId)?.type).toBe("group");
      expect(NODE_TYPES.some((d) => d.key === x.type)).toBe(true);
    }
    // Mẫu là "bài mẫu": không được tự sinh lỗi nặng ở bộ kiểm tra kiến trúc.
    expect(lintGraph(g).filter((i) => i.severity === "error")).toEqual([]);
  });
});

describe("fitGroupsToChildren", () => {
  type B = { id: string; type?: string; parentId?: string; position: { x: number; y: number }; width?: number; height?: number };
  const size = () => ({ width: 220, height: 76 });

  it("không đổi gì khi node con nằm gọn trong vùng", () => {
    const ns: B[] = [
      { id: "g", type: "group", position: { x: 0, y: 0 }, width: 500, height: 300 },
      { id: "a", parentId: "g", position: { x: 40, y: 80 } },
    ];
    expect(fitGroupsToChildren(ns, size)).toBe(ns);
  });

  it("nới vùng khi node con tràn phải/dưới", () => {
    const ns: B[] = [
      { id: "g", type: "group", position: { x: 0, y: 0 }, width: 300, height: 200 },
      { id: "a", parentId: "g", position: { x: 200, y: 180 } },
    ];
    const out = fitGroupsToChildren(ns, size);
    const g = out.find((n) => n.id === "g")!;
    expect(g.width).toBe(200 + 220 + GROUP_PAD.side);
    expect(g.height).toBe(180 + 76 + GROUP_PAD.bottom);
  });

  it("tràn trái/trên: dời vùng, node con đứng yên trên màn hình", () => {
    const ns: B[] = [
      { id: "g", type: "group", position: { x: 100, y: 100 }, width: 500, height: 300 },
      { id: "a", parentId: "g", position: { x: -50, y: 10 } },
    ];
    const out = fitGroupsToChildren(ns, size);
    const g = out.find((n) => n.id === "g")!;
    const a = out.find((n) => n.id === "a")!;
    expect(g.position.x + a.position.x).toBe(50);
    expect(g.position.y + a.position.y).toBe(110);
    expect(a.position.x).toBe(GROUP_PAD.side);
    expect(a.position.y).toBe(GROUP_PAD.top);
  });

  it("vùng lồng nhau: vùng trong nới trước, vùng ngoài nới theo", () => {
    const ns: B[] = [
      { id: "outer", type: "group", position: { x: 0, y: 0 }, width: 400, height: 300 },
      { id: "inner", type: "group", parentId: "outer", position: { x: 40, y: 60 }, width: 300, height: 200 },
      { id: "a", parentId: "inner", position: { x: 400, y: 60 } },
    ];
    const out = fitGroupsToChildren(ns, size);
    const inner = out.find((n) => n.id === "inner")!;
    const outer = out.find((n) => n.id === "outer")!;
    expect(inner.width).toBe(400 + 220 + GROUP_PAD.side);
    expect(outer.width).toBe(40 + inner.width! + GROUP_PAD.side);
  });
});
