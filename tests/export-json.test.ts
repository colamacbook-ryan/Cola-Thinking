import { describe, expect, it } from "vitest";
import {
  buildDiagramExport,
  validateDiagramExport,
} from "../src/lib/export-json";

const project = { id: "11111111-1111-1111-1111-111111111111", name: "Demo" };
const nodes = [
  { id: "a", type: "bat-dau", label: "Bắt đầu", positionX: 0, positionY: 0, annotation: "Điểm vào" },
  { id: "b", type: "ai", label: "Gọi AI", positionX: 200, positionY: 0, annotation: null },
];
const edges = [
  {
    id: "e1",
    sourceNodeId: "a",
    targetNodeId: "b",
    sourceSide: "right" as const,
    targetSide: "left" as const,
    edgeStyle: "bezier" as const,
    label: "chạy",
    annotation: "khi có tín hiệu",
  },
];

describe("buildDiagramExport", () => {
  it("ghi đủ nodes/edges kèm nhãn 2 đầu, phía nối, kiểu dây, vị trí, chú thích", () => {
    const out = buildDiagramExport(project, nodes, edges, new Date("2026-12-04T00:00:00Z"));
    expect(out.format).toBe("cola-thinking-diagram");
    expect(out.version).toBe(1);
    expect(out.project.name).toBe("Demo");
    expect(out.stats).toEqual({ nodeCount: 2, edgeCount: 1 });
    expect(out.nodes[0]).toMatchObject({
      id: "a",
      type: "bat-dau",
      typeLabel: "Bắt đầu",
      label: "Bắt đầu",
      position: { x: 0, y: 0 },
      annotation: "Điểm vào",
    });
    expect(out.edges[0]).toMatchObject({
      id: "e1",
      from: { nodeId: "a", nodeLabel: "Bắt đầu", side: "right" },
      to: { nodeId: "b", nodeLabel: "Gọi AI", side: "left" },
      style: "bezier",
      label: "chạy",
      annotation: "khi có tín hiệu",
    });
  });

  it("bản xuất ra phải tự validate được (round-trip)", () => {
    const out = buildDiagramExport(project, nodes, edges);
    expect(validateDiagramExport(out)).toEqual([]);
  });

  it("dây rỗng vẫn xuất được", () => {
    const out = buildDiagramExport(project, nodes, []);
    expect(out.stats.edgeCount).toBe(0);
    expect(validateDiagramExport(out)).toEqual([]);
  });
});

describe("validateDiagramExport", () => {
  it("bắt lỗi format sai", () => {
    expect(validateDiagramExport({ format: "khac", version: 1, nodes: [], edges: [] }).length).toBeGreaterThan(0);
  });
  it("bắt dây trỏ tới node không tồn tại", () => {
    const bad = buildDiagramExport(project, nodes, edges);
    bad.edges[0].to.nodeId = "khong-co";
    const errors = validateDiagramExport(bad);
    expect(errors.some((e) => e.includes("không tồn tại"))).toBe(true);
  });
  it("bắt dữ liệu không phải object", () => {
    expect(validateDiagramExport(null).length).toBeGreaterThan(0);
    expect(validateDiagramExport("chuoi").length).toBeGreaterThan(0);
  });
});
