/**
 * Đường dây (path SVG) cho canvas: 3 kiểu cong / góc vuông / thẳng,
 * có hỗ trợ "xòe" khi 2 node nối nhiều dây chung một phía.
 *
 * `fanOffset`: độ lệch vuông góc (px) so với đường thẳng tâm — dây thứ n
 * trong nhóm dây song song nhận offset khác nhau để không đè lên nhau.
 * `fanIndex`/`fanTotal`: vị trí của dây trong nhóm (0..total-1).
 */

export type EdgeStyle = "bezier" | "step" | "straight";
export type PortSide = "top" | "right" | "bottom" | "left";

export interface EdgePoint {
  x: number;
  y: number;
}

export const FAN_GAP_PX = 18;

/** Độ lệch của dây thứ `index` trong nhóm `total` dây song song. */
export function fanOffsetFor(index: number, total: number): number {
  if (total <= 1) return 0;
  const middle = (total - 1) / 2;
  return (index - middle) * FAN_GAP_PX;
}

/** Vector đơn vị hướng ra khỏi cổng nối ở phía `side`. */
export function sideDirection(side: PortSide): EdgePoint {
  switch (side) {
    case "top":
      return { x: 0, y: -1 };
    case "right":
      return { x: 1, y: 0 };
    case "bottom":
      return { x: 0, y: 1 };
    case "left":
      return { x: -1, y: 0 };
  }
}

function midpoint(a: EdgePoint, b: EdgePoint): EdgePoint {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

/**
 * Tính đường path SVG cho một dây.
 * - bezier: đường cong cubic, điểm điều khiển kéo theo hướng cổng ra/vào.
 * - straight: đoạn thẳng, lệch vuông góc theo fanOffset.
 * - step: đường gấp khúc vuông góc (đi ngang rồi dọc, hoặc dọc rồi ngang),
 *   lệch theo fanOffset ở đoạn giữa.
 */
export function edgePath(
  source: EdgePoint,
  target: EdgePoint,
  sourceSide: PortSide,
  targetSide: PortSide,
  style: EdgeStyle,
  fanOffset = 0,
): string {
  const sDir = sideDirection(sourceSide);
  const tDir = sideDirection(targetSide);
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.max(Math.hypot(dx, dy), 1);
  const bend = Math.max(40, dist * 0.4);

  if (style === "straight") {
    // Lệch vuông góc với hướng dây.
    const nx = -dy / dist;
    const ny = dx / dist;
    const sx = source.x + nx * fanOffset;
    const sy = source.y + ny * fanOffset;
    const tx = target.x + nx * fanOffset;
    const ty = target.y + ny * fanOffset;
    return `M ${sx} ${sy} L ${tx} ${ty}`;
  }

  if (style === "step") {
    const mid = midpoint(source, target);
    const horizontalFirst = sourceSide === "left" || sourceSide === "right";
    if (horizontalFirst) {
      const mx = mid.x + fanOffset;
      return `M ${source.x} ${source.y} L ${mx} ${source.y} L ${mx} ${target.y} L ${target.x} ${target.y}`;
    }
    const my = mid.y + fanOffset;
    return `M ${source.x} ${source.y} L ${source.x} ${my} L ${target.x} ${my} L ${target.x} ${target.y}`;
  }

  // bezier (cong): điểm điều khiển theo hướng cổng, cộng lệch fan.
  const c1: EdgePoint = {
    x: source.x + sDir.x * bend,
    y: source.y + sDir.y * bend,
  };
  const c2: EdgePoint = {
    x: target.x + tDir.x * bend,
    y: target.y + tDir.y * bend,
  };
  // Lệch vuông góc tại điểm giữa để dây song song xòe ra.
  const nx = -dy / dist;
  const ny = dx / dist;
  const ox = nx * fanOffset;
  const oy = ny * fanOffset;
  return (
    `M ${source.x} ${source.y} ` +
    `C ${c1.x + ox} ${c1.y + oy}, ${c2.x + ox} ${c2.y + oy}, ${target.x} ${target.y}`
  );
}

/** Điểm giữa của dây (đặt bong bóng chú thích + nhãn). */
export function edgeMidpoint(
  source: EdgePoint,
  target: EdgePoint,
  fanOffset = 0,
): EdgePoint {
  const mid = midpoint(source, target);
  const dx = target.x - source.x;
  const dy = target.y - source.y;
  const dist = Math.max(Math.hypot(dx, dy), 1);
  return { x: mid.x + (-dy / dist) * fanOffset, y: mid.y + (dx / dist) * fanOffset };
}
