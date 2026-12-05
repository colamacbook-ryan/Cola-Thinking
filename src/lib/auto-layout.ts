/**
 * Tự sắp xếp bố cục sơ đồ theo lớp (kiểu Sugiyama rút gọn, không cần thư
 * viện ngoài):
 *  1. Cắt cạnh ngược để đồ thị không còn chu trình (DFS).
 *  2. Xếp lớp theo đường dài nhất từ gốc.
 *  3. Giảm giao cắt bằng vài vòng barycenter (trung bình vị trí láng giềng).
 *  4. Gán tọa độ: mỗi lớp 1 cột (LR) hoặc 1 hàng (TB), canh giữa.
 * Thành phần rời nhau xếp chồng lên nhau theo trục phụ.
 */

export interface LayoutNode {
  id: string;
  width: number;
  height: number;
}

export interface LayoutEdge {
  source: string;
  target: string;
}

export type LayoutDirection = "LR" | "TB";

export interface LayoutOptions {
  direction?: LayoutDirection;
  /** Khoảng cách giữa 2 lớp (trục chính). */
  rankGap?: number;
  /** Khoảng cách giữa 2 node trong cùng lớp (trục phụ). */
  nodeGap?: number;
}

export function layoutGraph(
  nodes: LayoutNode[],
  edges: LayoutEdge[],
  options: LayoutOptions = {},
): Map<string, { x: number; y: number }> {
  const direction = options.direction ?? "LR";
  const rankGap = options.rankGap ?? 120;
  const nodeGap = options.nodeGap ?? 40;
  const result = new Map<string, { x: number; y: number }>();
  if (nodes.length === 0) return result;

  const ids = nodes.map((n) => n.id);
  const idSet = new Set(ids);
  const size = new Map(nodes.map((n) => [n.id, n]));
  const validEdges = edges.filter(
    (e) => idSet.has(e.source) && idSet.has(e.target) && e.source !== e.target,
  );

  /* 1. Bỏ cạnh ngược (tạo chu trình). */
  const out = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of validEdges) out.get(e.source)!.push(e.target);
  const state = new Map<string, 1 | 2>();
  const dag: LayoutEdge[] = [];
  const visit = (id: string) => {
    state.set(id, 1);
    for (const t of out.get(id)!) {
      const s = state.get(t);
      if (s === 1) continue; // cạnh ngược → bỏ
      dag.push({ source: id, target: t });
      if (!s) visit(t);
    }
    state.set(id, 2);
  };
  // Duyệt từ node không có cạnh vào trước để giữ hướng tự nhiên.
  const indeg = new Map(ids.map((id) => [id, 0]));
  for (const e of validEdges) indeg.set(e.target, indeg.get(e.target)! + 1);
  for (const id of [...ids].sort((a, b) => indeg.get(a)! - indeg.get(b)!)) {
    if (!state.has(id)) visit(id);
  }
  const dagKey = new Set<string>();
  const dagEdges = dag.filter((e) => {
    const k = `${e.source}>${e.target}`;
    if (dagKey.has(k)) return false;
    dagKey.add(k);
    return true;
  });

  /* 2. Xếp lớp: đường dài nhất (topo theo Kahn). */
  const preds = new Map<string, string[]>(ids.map((id) => [id, []]));
  const succs = new Map<string, string[]>(ids.map((id) => [id, []]));
  for (const e of dagEdges) {
    preds.get(e.target)!.push(e.source);
    succs.get(e.source)!.push(e.target);
  }
  const rank = new Map<string, number>();
  const remaining = new Map(ids.map((id) => [id, preds.get(id)!.length]));
  const queue = ids.filter((id) => remaining.get(id) === 0);
  for (const id of queue) rank.set(id, 0);
  while (queue.length > 0) {
    const id = queue.shift()!;
    for (const t of succs.get(id)!) {
      rank.set(t, Math.max(rank.get(t) ?? 0, rank.get(id)! + 1));
      remaining.set(t, remaining.get(t)! - 1);
      if (remaining.get(t) === 0) queue.push(t);
    }
  }
  for (const id of ids) if (!rank.has(id)) rank.set(id, 0);

  /* Thành phần liên thông (vô hướng) — xếp riêng từng cụm. */
  const comp = new Map<string, number>();
  let compCount = 0;
  for (const id of ids) {
    if (comp.has(id)) continue;
    const stack = [id];
    comp.set(id, compCount);
    while (stack.length) {
      const cur = stack.pop()!;
      for (const nb of [...preds.get(cur)!, ...succs.get(cur)!]) {
        if (!comp.has(nb)) {
          comp.set(nb, compCount);
          stack.push(nb);
        }
      }
    }
    compCount += 1;
  }

  const mainSize = (id: string) =>
    direction === "LR" ? size.get(id)!.width : size.get(id)!.height;
  const crossSize = (id: string) =>
    direction === "LR" ? size.get(id)!.height : size.get(id)!.width;

  let crossOffset = 0;
  for (let c = 0; c < compCount; c += 1) {
    const members = ids.filter((id) => comp.get(id) === c);
    const maxRank = Math.max(...members.map((id) => rank.get(id)!));
    const layers: string[][] = Array.from({ length: maxRank + 1 }, () => []);
    for (const id of members) layers[rank.get(id)!].push(id);

    /* 3. Barycenter: 4 vòng xuôi/ngược. */
    const order = new Map<string, number>();
    const reindex = () => layers.forEach((l) => l.forEach((id, i) => order.set(id, i)));
    reindex();
    const bary = (id: string, neighbors: string[]) => {
      const ps = neighbors.filter((n) => order.has(n));
      if (ps.length === 0) return order.get(id)!;
      return ps.reduce((s, n) => s + order.get(n)!, 0) / ps.length;
    };
    for (let pass = 0; pass < 4; pass += 1) {
      const down = pass % 2 === 0;
      const seq = down ? layers.slice(1) : layers.slice(0, -1).reverse();
      for (const layer of seq) {
        const score = new Map(
          layer.map((id) => [id, bary(id, down ? preds.get(id)! : succs.get(id)!)]),
        );
        layer.sort((a, b) => score.get(a)! - score.get(b)!);
        reindex();
      }
    }

    /* 4. Tọa độ. */
    const layerMain: number[] = [];
    let mainPos = 0;
    for (const layer of layers) {
      layerMain.push(mainPos);
      mainPos += Math.max(0, ...layer.map(mainSize)) + rankGap;
    }
    const layerSpan = layers.map(
      (l) => l.reduce((s, id) => s + crossSize(id), 0) + Math.max(0, l.length - 1) * nodeGap,
    );
    const compSpan = Math.max(...layerSpan);
    layers.forEach((layer, li) => {
      let cross = crossOffset + (compSpan - layerSpan[li]) / 2;
      for (const id of layer) {
        const main = layerMain[li];
        result.set(id, direction === "LR" ? { x: main, y: cross } : { x: cross, y: main });
        cross += crossSize(id) + nodeGap;
      }
    });
    crossOffset += compSpan + nodeGap * 2;
  }
  return result;
}
