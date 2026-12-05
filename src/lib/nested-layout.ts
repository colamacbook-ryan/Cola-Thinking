/**
 * Tự sắp xếp có vùng lồng nhau: xếp bên trong từng vùng trước (vùng sâu
 * nhất trước), vùng ôm vừa khít node con, rồi xếp cấp ngoài cùng với kích
 * thước vùng mới. Dây nối xuyên vùng được tính cho "tổ tiên" cùng cấp.
 * Thuần hàm — editor và thư viện mẫu dùng chung.
 */
import { layoutGraph, type LayoutDirection } from "./auto-layout";
import { GROUP_PAD, type Size } from "./canvas-ops";

export interface NestNode {
  id: string;
  parentId?: string | null;
  type?: string;
}

export interface NestedLayoutOptions {
  direction: LayoutDirection;
  rankGap?: number;
  nodeGap?: number;
  /** Hướng xếp bên trong vùng (mặc định = `direction`). */
  innerDirection?: LayoutDirection;
  /** Kích thước tối thiểu của vùng. */
  minGroup?: Size;
}

export interface NestedLayoutResult {
  /** Vị trí mới (tương đối với vùng cha, hoặc tuyệt đối nếu ở cấp ngoài). */
  positions: Map<string, { x: number; y: number }>;
  /** Kích thước mới của các vùng có node con. */
  groupSizes: Map<string, Size>;
}

export function layoutNested<T extends NestNode>(
  nodes: T[],
  edges: { source: string; target: string }[],
  sizeOf: (n: T) => Size,
  options: NestedLayoutOptions,
): NestedLayoutResult {
  const { direction } = options;
  const rankGap = options.rankGap ?? (direction === "LR" ? 110 : 90);
  const nodeGap = options.nodeGap ?? 36;
  const minGroup = options.minGroup ?? { width: 200, height: 140 };
  const parentOf = new Map(nodes.map((n) => [n.id, n.parentId ?? null]));

  /** Tổ tiên của `id` nằm ngay trong `scope` (null = cấp ngoài cùng). */
  const ancestorIn = (id: string, scope: string | null): string | null => {
    let cur = id;
    for (let i = 0; i < 50; i += 1) {
      if (!parentOf.has(cur)) return null;
      const p = parentOf.get(cur) ?? null;
      if (p === scope) return cur;
      if (!p) return null;
      cur = p;
    }
    return null;
  };
  const depthOf = (id: string) => {
    let d = 0;
    for (let p = parentOf.get(id); p && d < 50; p = parentOf.get(p)) d += 1;
    return d;
  };

  const sizes = new Map(nodes.map((n) => [n.id, sizeOf(n)]));
  const positions = new Map<string, { x: number; y: number }>();
  const groupSizes = new Map<string, Size>();

  const layoutScope = (scope: string | null) => {
    const dir = scope ? (options.innerDirection ?? direction) : direction;
    const members = nodes.filter((n) => (n.parentId ?? null) === scope);
    if (members.length === 0) return null;
    const scoped = edges
      .map((e) => ({ source: ancestorIn(e.source, scope), target: ancestorIn(e.target, scope) }))
      .filter((e): e is { source: string; target: string } => !!e.source && !!e.target && e.source !== e.target);
    const pos = layoutGraph(
      members.map((n) => ({ id: n.id, ...sizes.get(n.id)! })),
      scoped,
      { direction: dir, rankGap: dir === direction ? rankGap : dir === "LR" ? 110 : 60, nodeGap },
    );
    let maxR = 0;
    let maxB = 0;
    for (const m of members) {
      const p = pos.get(m.id)!;
      const s = sizes.get(m.id)!;
      maxR = Math.max(maxR, p.x + s.width);
      maxB = Math.max(maxB, p.y + s.height);
    }
    return { pos, maxR, maxB };
  };

  const groups = nodes.filter((n) => n.type === "group").sort((a, b) => depthOf(b.id) - depthOf(a.id));
  for (const g of groups) {
    const r = layoutScope(g.id);
    if (!r) continue;
    for (const [id, p] of r.pos) positions.set(id, { x: p.x + GROUP_PAD.side, y: p.y + GROUP_PAD.top });
    const size = {
      width: Math.max(minGroup.width, r.maxR + GROUP_PAD.side * 2),
      height: Math.max(minGroup.height, r.maxB + GROUP_PAD.top + GROUP_PAD.bottom),
    };
    groupSizes.set(g.id, size);
    sizes.set(g.id, size);
  }
  const top = layoutScope(null);
  if (top) for (const [id, p] of top.pos) positions.set(id, p);
  return { positions, groupSizes };
}
