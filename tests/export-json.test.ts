import { describe, expect, it } from "vitest";
import {
  buildDiagramExport,
  parseDiagramImport,
  validateDiagramExport,
} from "../src/lib/export-json";
import type { Graph, GraphNode } from "../src/lib/graph";

const project = { id: "11111111-1111-1111-1111-111111111111", name: "Demo" };

function n(id: string, type: string, label: string, x: number, y: number, extra: Partial<GraphNode> = {}): GraphNode {
  return {
    id,
    type,
    label,
    positionX: x,
    positionY: y,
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

const graph: Graph = {
  nodes: [
    n("vps", "group", "VPS", 100, 100, { width: 600, height: 300 }),
    n("a", "bat-dau", "Bắt đầu", 0, 0, { annotation: "Điểm vào" }),
    n("b", "agent", "Agent", 50, 60, { parentId: "vps", tech: "Claude Sonnet 5.5", status: "planned", tags: ["mvp"] }),
  ],
  edges: [
    {
      id: "e1",
      sourceNodeId: "a",
      targetNodeId: "b",
      sourceSide: "right",
      targetSide: "left",
      edgeStyle: "bezier",
      kind: "control",
      animated: false,
      label: "chạy",
      annotation: "khi có tín hiệu",
    },
  ],
};

describe("buildDiagramExport v2", () => {
  it("ghi đủ node/dây kèm nhãn 2 đầu, loại liên kết, công nghệ, trạng thái, khung cha", () => {
    const out = buildDiagramExport(project, graph, new Date("2026-12-05T00:00:00Z"));
    expect(out.format).toBe("cola-thinking-diagram");
    expect(out.version).toBe(2);
    expect(out.stats).toEqual({ nodeCount: 3, edgeCount: 1 });
    expect(out.legend.edgeKinds.length).toBeGreaterThan(3);
    const agent = out.nodes.find((x) => x.id === "b")!;
    expect(agent).toMatchObject({
      typeLabel: "Agent",
      category: "agent",
      tech: "Claude Sonnet 5.5",
      status: "planned",
      statusLabel: "Đã chốt",
      tags: ["mvp"],
      parentId: "vps",
      parentLabel: "VPS",
      // vị trí tuyệt đối = vị trí khung + vị trí tương đối
      position: { x: 150, y: 160 },
    });
    expect(out.nodes.find((x) => x.id === "vps")!.size).toEqual({ width: 600, height: 300 });
    expect(out.edges[0]).toMatchObject({
      from: { nodeId: "a", nodeLabel: "Bắt đầu", side: "right" },
      to: { nodeId: "b", nodeLabel: "Agent", side: "left" },
      kind: "control",
      kindLabel: "Điều khiển",
      label: "chạy",
      annotation: "khi có tín hiệu",
    });
  });

  it("bản xuất tự validate được và nhập lại ra đúng sơ đồ (round-trip)", () => {
    const out = buildDiagramExport(project, graph);
    expect(validateDiagramExport(out)).toEqual([]);
    const back = parseDiagramImport(JSON.parse(JSON.stringify(out)));
    const agent = back.nodes.find((x) => x.id === "b")!;
    expect(agent.parentId).toBe("vps");
    expect(agent.positionX).toBe(50);
    expect(agent.positionY).toBe(60);
    expect(agent.tech).toBe("Claude Sonnet 5.5");
    expect(back.nodes.find((x) => x.id === "vps")!.width).toBe(600);
    expect(back.edges[0].kind).toBe("control");
  });

  it("dây rỗng vẫn xuất được", () => {
    const out = buildDiagramExport(project, { nodes: graph.nodes, edges: [] });
    expect(out.stats.edgeCount).toBe(0);
    expect(validateDiagramExport(out)).toEqual([]);
  });
});

describe("parseDiagramImport", () => {
  it("đọc được file v1 cũ (thiếu trường v2 → mặc định)", () => {
    const v1 = {
      format: "cola-thinking-diagram",
      version: 1,
      nodes: [
        { id: "a", type: "bat-dau", label: "A", position: { x: 1, y: 2 }, annotation: null },
        { id: "b", type: "ai", label: "B", position: { x: 3, y: 4 }, annotation: "ghi chú" },
      ],
      edges: [
        { id: "e", from: { nodeId: "a", side: "right" }, to: { nodeId: "b", side: "left" }, style: "step", label: "" },
      ],
    };
    const g = parseDiagramImport(v1);
    expect(g.nodes).toHaveLength(2);
    expect(g.nodes[0].status).toBe("idea");
    expect(g.edges[0]).toMatchObject({ kind: "flow", edgeStyle: "step" });
  });

  it("từ chối file sai định dạng", () => {
    expect(() => parseDiagramImport({ format: "khac" })).toThrow(/không hợp lệ/);
  });
});

describe("validateDiagramExport", () => {
  it("bắt lỗi format sai", () => {
    expect(validateDiagramExport({ format: "khac", version: 1, nodes: [], edges: [] }).length).toBeGreaterThan(0);
  });
  it("bắt dây trỏ tới node không tồn tại", () => {
    const bad = buildDiagramExport(project, graph);
    bad.edges[0].to.nodeId = "khong-co";
    expect(validateDiagramExport(bad).some((e) => e.includes("không tồn tại"))).toBe(true);
  });
  it("bắt dữ liệu không phải object", () => {
    expect(validateDiagramExport(null).length).toBeGreaterThan(0);
    expect(validateDiagramExport("chuoi").length).toBeGreaterThan(0);
  });
});
