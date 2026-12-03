import { describe, expect, it } from "vitest";
import { edgePath, fanOffsetFor } from "../src/lib/edge-path";

describe("fanOffsetFor", () => {
  it("1 dây thì không lệch", () => {
    expect(fanOffsetFor(0, 1)).toBe(0);
  });
  it("2 dây lệch đối xứng ±9", () => {
    expect(fanOffsetFor(0, 2)).toBe(-9);
    expect(fanOffsetFor(1, 2)).toBe(9);
  });
  it("3 dây: giữa 0, hai bên ±18", () => {
    expect(fanOffsetFor(0, 3)).toBe(-18);
    expect(fanOffsetFor(1, 3)).toBe(0);
    expect(fanOffsetFor(2, 3)).toBe(18);
  });
});

describe("edgePath", () => {
  const s = { x: 0, y: 0 };
  const t = { x: 200, y: 0 };

  it("bezier bắt đầu ở source, kết thúc ở target", () => {
    const p = edgePath(s, t, "right", "left", "bezier");
    expect(p.startsWith("M 0 0")).toBe(true);
    expect(p.endsWith("200 0")).toBe(true);
    expect(p).toContain("C");
  });
  it("straight là đoạn thẳng M..L", () => {
    expect(edgePath(s, t, "right", "left", "straight")).toBe("M 0 0 L 200 0");
  });
  it("step là đường gấp khúc có 4 điểm", () => {
    const p = edgePath(s, t, "right", "left", "step");
    expect(p.split("L").length).toBe(4); // M + 3 đoạn L
  });
  it("fanOffset làm dây song song khác nhau", () => {
    const a = edgePath(s, t, "right", "left", "bezier", -18);
    const b = edgePath(s, t, "right", "left", "bezier", 18);
    expect(a).not.toBe(b);
  });
});
