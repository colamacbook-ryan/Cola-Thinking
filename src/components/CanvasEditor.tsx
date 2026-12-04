"use client";

/**
 * CanvasEditor — trình soạn sơ đồ kiểu n8n.
 *
 * - Node: thêm bằng nút thư viện / nhấp đúp lên canvas; kéo thả (chuột +
 *   chạm); sửa chữ trực tiếp trên node (nhấp đúp); đổi icon/loại trong panel.
 * - Dây: kéo từ cổng nào dây bám phía đó (4 phía, source + target riêng);
 *   2 node nối được nhiều dây — dây chung phía tự xòe (fanOffset);
 *   đổi kiểu dây, đảo chiều, xóa dây.
 * - Chú thích: bong bóng (i) màu kem kế bên node/dây, bấm mới mở nội dung;
 *   nút Mở hết / Ẩn hết toàn sơ đồ.
 * - Tự lưu (debounce 800ms) qua PUT /api/projects/[id]/graph.
 * - Xuất: PNG toàn bộ sơ đồ, PDF 1 trang, JSON (qua API export).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge as RFEdge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import Link from "next/link";
import { EDGE_STYLES, NODE_TYPES, getNodeType, type EdgeStyle } from "@/lib/node-types";
import { btnDanger, btnPrimary, btnSecondary, cx, inputCls, labelCls } from "@/components/ui";
import { fanOffsetFor } from "@/lib/edge-path";
import { buildDiagramExport } from "@/lib/export-json";
import {
  ColaEdge as ColaEdgeComponent,
  ColaNode as ColaNodeComponent,
  type ColaEdgeData,
  type ColaNode,
} from "./flow-parts";

type RFColaEdge = RFEdge<ColaEdgeData, "cola">;

/** Chuẩn hóa data của dây (React Flow để data optional) về đủ trường. */
function fullEdgeData(e: RFColaEdge): ColaEdgeData {
  return {
    edgeStyle: e.data?.edgeStyle ?? "bezier",
    label: e.data?.label ?? "",
    annotation: e.data?.annotation ?? null,
    fanOffset: e.data?.fanOffset ?? 0,
    showNote: e.data?.showNote ?? false,
  };
}

function patchEdge(e: RFColaEdge, patch: Partial<ColaEdgeData>): RFColaEdge {
  return { ...e, data: { ...fullEdgeData(e), ...patch } };
}

const nodeTypes = { cola: ColaNodeComponent };
const edgeTypes = { cola: ColaEdgeComponent };

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function Editor({
  projectId,
  projectName,
  initialNodes,
  initialEdges,
}: {
  projectId: string;
  projectName: string;
  initialNodes: ColaNode[];
  initialEdges: RFColaEdge[];
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<"saved" | "saving" | "error">("saved");
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [libraryOpen, setLibraryOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const flowWrapper = useRef<HTMLDivElement>(null);
  const reactFlow = useReactFlow();
  const firstSave = useRef(true);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null;

  /* Dây song song giữa cùng 2 node tự xòe ra (fanOffset theo thứ tự). */
  const edgesWithFan = useMemo(() => {
    const groups = new Map<string, RFColaEdge[]>();
    for (const e of edges) {
      const key = [e.source, e.target].sort().join("|");
      const list = groups.get(key) ?? [];
      list.push(e);
      groups.set(key, list);
    }
    return edges.map((e) => {
      const key = [e.source, e.target].sort().join("|");
      const group = groups.get(key)!;
      const index = group.indexOf(e);
      return patchEdge(e, { fanOffset: fanOffsetFor(index, group.length) });
    });
  }, [edges]);

  /* --- Tự lưu --- */
  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false;
      return;
    }
    setSaveState("saving");
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/projects/${projectId}/graph`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            nodes: nodes.map((n) => ({
              id: n.id,
              type: n.data.nodeType,
              label: n.data.label,
              positionX: n.position.x,
              positionY: n.position.y,
              annotation: n.data.annotation ?? undefined,
            })),
            edges: edges.map((e) => {
              const d = fullEdgeData(e);
              return {
                id: e.id,
                sourceNodeId: e.source,
                targetNodeId: e.target,
                sourceSide: (e.sourceHandle ?? "right").split("-")[0],
                targetSide: (e.targetHandle ?? "left").split("-")[0],
                edgeStyle: d.edgeStyle,
                label: d.label,
                annotation: d.annotation ?? undefined,
              };
            }),
          }),
        });
        setSaveState(res.ok ? "saved" : "error");
        if (res.ok) setSavedAt(new Date());
      } catch {
        setSaveState("error");
      }
    }, 800);
    return () => clearTimeout(timer);
  }, [nodes, edges, projectId]);

  /* --- Sự kiện từ node/dây (sửa chữ, bấm bong bóng i) --- */
  useEffect(() => {
    const onLabel = (ev: Event) => {
      const { id, label } = (ev as CustomEvent).detail as { id: string; label: string };
      setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n)));
    };
    const onNodeNote = (ev: Event) => {
      const { id } = (ev as CustomEvent).detail as { id: string };
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
      setNodes((ns) =>
        ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, showNote: true } } : n)),
      );
    };
    const onEdgeNote = (ev: Event) => {
      const { id } = (ev as CustomEvent).detail as { id: string };
      setSelectedEdgeId(id);
      setSelectedNodeId(null);
      setEdges((es) =>
        es.map((e) => (e.id === id ? patchEdge(e, { showNote: true }) : e)),
      );
    };
    window.addEventListener("cola:node-label", onLabel);
    window.addEventListener("cola:node-note", onNodeNote);
    window.addEventListener("cola:edge-note", onEdgeNote);
    return () => {
      window.removeEventListener("cola:node-label", onLabel);
      window.removeEventListener("cola:node-note", onNodeNote);
      window.removeEventListener("cola:edge-note", onEdgeNote);
    };
  }, [setNodes, setEdges]);

  const addNode = useCallback(
    (nodeType: string, at?: { x: number; y: number }) => {
      const position =
        at ??
        reactFlow.screenToFlowPosition({
          x: (flowWrapper.current?.clientWidth ?? 800) / 2 + (Math.random() * 120 - 60),
          y: (flowWrapper.current?.clientHeight ?? 600) / 2 + (Math.random() * 120 - 60),
        });
      const def = getNodeType(nodeType);
      const id = crypto.randomUUID();
      const node: ColaNode = {
        id,
        type: "cola",
        position,
        data: { label: def.label, nodeType, annotation: null },
      };
      setNodes((ns) => [...ns, node]);
      setSelectedNodeId(id);
      setSelectedEdgeId(null);
      setLibraryOpen(false);
    },
    [reactFlow, setNodes],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((es) =>
        addEdge(
          {
            ...connection,
            type: "cola",
            data: { edgeStyle: "bezier" as EdgeStyle, label: "", annotation: null, fanOffset: 0 },
          },
          es,
        ),
      );
    },
    [setEdges],
  );

  const onPaneDoubleClick = useCallback(
    (event: React.MouseEvent) => {
      const position = reactFlow.screenToFlowPosition({ x: event.clientX, y: event.clientY });
      addNode("ghi-chu", position);
    },
    [reactFlow, addNode],
  );

  function deleteSelected() {
    if (selectedNodeId) {
      setEdges((es) => es.filter((e) => e.source !== selectedNodeId && e.target !== selectedNodeId));
      setNodes((ns) => ns.filter((n) => n.id !== selectedNodeId));
      setSelectedNodeId(null);
    } else if (selectedEdgeId) {
      setEdges((es) => es.filter((e) => e.id !== selectedEdgeId));
      setSelectedEdgeId(null);
    }
  }

  function reverseSelectedEdge() {
    if (!selectedEdge) return;
    setEdges((es) =>
      es.map((e) =>
        e.id === selectedEdge.id
          ? {
              ...e,
              source: e.target,
              target: e.source,
              sourceHandle: e.targetHandle,
              targetHandle: e.sourceHandle,
            }
          : e,
      ),
    );
  }

  function toggleAllNotes(next: boolean) {
    setShowAllNotes(next);
    setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, showNote: next } })));
    setEdges((es) => es.map((e) => patchEdge(e, { showNote: next })));
  }

  /* --- Xuất --- */
  async function capturePng(): Promise<string> {
    const el = flowWrapper.current?.querySelector(".react-flow") as HTMLElement | null;
    if (!el) throw new Error("Không tìm thấy canvas.");
    reactFlow.fitView({ padding: 0.2 });
    await new Promise((r) => setTimeout(r, 350));
    return toPng(el, {
      backgroundColor: "#ffffff",
      pixelRatio: 2,
      filter: (node) =>
        !(node instanceof HTMLElement) ||
        (!node.classList.contains("react-flow__controls") &&
          !node.classList.contains("react-flow__minimap") &&
          !node.classList.contains("react-flow__attribution")),
    });
  }

  async function exportPng() {
    setExportBusy(true);
    try {
      const dataUrl = await capturePng();
      const res = await fetch(dataUrl);
      downloadBlob(await res.blob(), `${projectName}.png`);
    } finally {
      setExportBusy(false);
      setExportOpen(false);
    }
  }

  async function exportPdf() {
    setExportBusy(true);
    try {
      const dataUrl = await capturePng();
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const img = new Image();
      img.src = dataUrl;
      await new Promise((resolve) => {
        img.onload = resolve;
      });
      const ratio = Math.min(pageW / img.width, pageH / img.height);
      const w = img.width * ratio;
      const h = img.height * ratio;
      pdf.addImage(dataUrl, "PNG", (pageW - w) / 2, (pageH - h) / 2, w, h);
      pdf.save(`${projectName}.pdf`);
    } finally {
      setExportBusy(false);
      setExportOpen(false);
    }
  }

  async function exportJson() {
    setExportBusy(true);
    try {
      const res = await fetch(`/api/projects/${projectId}/export`);
      if (res.ok) {
        downloadBlob(await res.blob(), `${projectName}.json`);
      } else {
        // Dự phòng: dựng JSON từ trạng thái canvas hiện tại.
        const payload = buildDiagramExport(
          { id: projectId, name: projectName },
          nodes.map((n) => ({
            id: n.id,
            type: n.data.nodeType,
            label: n.data.label,
            positionX: n.position.x,
            positionY: n.position.y,
            annotation: n.data.annotation,
          })),
          edges.map((e) => {
            const d = fullEdgeData(e);
            return {
              id: e.id,
              sourceNodeId: e.source,
              targetNodeId: e.target,
              sourceSide: (e.sourceHandle ?? "right").split("-")[0] as "top" | "right" | "bottom" | "left",
              targetSide: (e.targetHandle ?? "left").split("-")[0] as "top" | "right" | "bottom" | "left",
              edgeStyle: d.edgeStyle,
              label: d.label,
              annotation: d.annotation,
            };
          }),
        );
        downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${projectName}.json`);
      }
    } finally {
      setExportBusy(false);
      setExportOpen(false);
    }
  }

  const saveChip =
    saveState === "saving"
      ? "Đang lưu…"
      : saveState === "error"
        ? "Lỗi lưu — kiểm tra mạng"
        : savedAt
          ? `Đã lưu • ${savedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
          : "Đã lưu";

  return (
    <div className="flex h-dvh flex-col bg-canvas">
      {/* Thanh công cụ — gọn kiểu Figma/Miro: cao 48px, 1 viền mảnh. */}
      <header className="flex h-12 shrink-0 flex-wrap items-center gap-2 border-b border-line bg-surface px-3">
        <Link href="/dashboard" className="text-sm font-medium text-ink-2 hover:text-ink">
          ← Dự án
        </Link>
        <span className="h-4 w-px bg-line" aria-hidden="true" />
        <span className="max-w-[36vw] truncate text-[15px] font-semibold tracking-tight">{projectName}</span>
        <span
          className={cx(
            "rounded-full px-2 py-0.5 text-xs font-medium",
            saveState === "error"
              ? "bg-danger-soft text-danger"
              : saveState === "saving"
                ? "bg-accent-soft text-accent-ink"
                : "bg-success-soft text-success",
          )}
        >
          {saveState === "saving" ? "● " : saveState === "error" ? "● " : "✓ "}
          {saveChip}
        </span>
        <div className="ml-auto flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <button
              onClick={() => setLibraryOpen((v) => !v)}
              className={btnPrimary}
            >
              ＋ Thêm node
            </button>
            {libraryOpen && (
              <div className="absolute right-0 z-20 mt-1 max-h-80 w-[21rem] overflow-y-auto rounded-xl border border-line bg-surface p-1.5 shadow-[var(--shadow-overlay)]">
                <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                  Thư viện node — 20 loại
                </p>
                <div className="grid grid-cols-2 gap-0.5">
                  {NODE_TYPES.map((t) => (
                    <button
                      key={t.key}
                      onClick={() => addNode(t.key)}
                      className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-hover"
                    >
                      <span
                        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs text-white"
                        style={{ backgroundColor: t.color }}
                      >
                        {t.icon}
                      </span>
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => reactFlow.zoomIn()}
            className={cx(btnSecondary, "px-2.5")}
            aria-label="Phóng to"
          >
            ＋
          </button>
          <button
            onClick={() => reactFlow.zoomOut()}
            className={cx(btnSecondary, "px-2.5")}
            aria-label="Thu nhỏ"
          >
            −
          </button>
          <button
            onClick={() => reactFlow.fitView({ padding: 0.2 })}
            className={btnSecondary}
          >
            Vừa khung hình
          </button>
          <button
            onClick={() => toggleAllNotes(!showAllNotes)}
            className={btnSecondary}
          >
            {showAllNotes ? "Ẩn hết chú thích" : "Mở hết chú thích"}
          </button>
          <div className="relative">
            <button
              onClick={() => setExportOpen((v) => !v)}
              disabled={exportBusy}
              className={btnSecondary}
            >
              {exportBusy ? "Đang xuất…" : "Xuất ▾"}
            </button>
            {exportOpen && (
              <div className="absolute right-0 z-20 mt-1 w-52 rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-overlay)]">
                <button onClick={exportPng} className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover">
                  Ảnh PNG toàn bộ sơ đồ
                </button>
                <button onClick={exportPdf} className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover">
                  PDF 1 trang
                </button>
                <button onClick={exportJson} className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover">
                  File JSON (AI đọc được)
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Canvas */}
        <div ref={flowWrapper} className="min-h-[55dvh] flex-1 lg:min-h-0">
          <ReactFlow
            nodes={nodes}
            edges={edgesWithFan}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onDoubleClick={onPaneDoubleClick}
            onSelectionChange={({ nodes: selNodes, edges: selEdges }) => {
              setSelectedNodeId(selNodes[0]?.id ?? null);
              setSelectedEdgeId(selEdges[0]?.id ?? null);
            }}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            deleteKeyCode={["Backspace", "Delete"]}
            fitView
            minZoom={0.2}
            maxZoom={2}
            proOptions={{ hideAttribution: false }}
          >
            <Background />
            <Controls position="bottom-left" showInteractive={false} />
            <MiniMap position="bottom-right" pannable zoomable />
          </ReactFlow>
          <p className="pointer-events-none absolute bottom-2 left-1/2 hidden -translate-x-1/2 rounded-lg border border-line bg-surface/90 px-2 py-1 text-[11px] text-ink-2 md:block">
            Nhấp đúp lên canvas để thêm node · kéo từ cổng tròn để nối dây · nhấp đúp vào chữ trên node để sửa
          </p>
        </div>

        {/* Panel chỉnh sửa */}
        <aside className="w-full shrink-0 overflow-y-auto border-t border-line bg-surface p-4 lg:w-80 lg:border-l lg:border-t-0">
          {!selectedNode && !selectedEdge && (
            <div className="text-sm text-ink-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">
                Chưa chọn gì
              </p>
              <p className="mt-2 leading-relaxed">
                Bấm vào một node hoặc dây để chỉnh sửa. Thêm node bằng nút
                “＋ Thêm node” hoặc nhấp đúp lên canvas.
              </p>
              <p className="mt-3 text-xs text-ink-3">
                {nodes.length} node · {edges.length} dây
              </p>
            </div>
          )}

          {selectedNode && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Node đã chọn</h2>
              <label className={labelCls}>
                Chữ trên node
                <input
                  value={selectedNode.data.label}
                  onChange={(e) =>
                    setNodes((ns) =>
                      ns.map((n) =>
                        n.id === selectedNode.id ? { ...n, data: { ...n.data, label: e.target.value } } : n,
                      ),
                    )
                  }
                  className={inputCls}
                />
              </label>
              <label className={labelCls}>
                Loại node (đổi icon + màu)
                <select
                  value={selectedNode.data.nodeType}
                  onChange={(e) =>
                    setNodes((ns) =>
                      ns.map((n) =>
                        n.id === selectedNode.id ? { ...n, data: { ...n.data, nodeType: e.target.value } } : n,
                      ),
                    )
                  }
                  className={inputCls}
                >
                  {NODE_TYPES.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.icon} {t.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className={labelCls}>
                Chú thích của node
                <textarea
                  rows={3}
                  value={selectedNode.data.annotation ?? ""}
                  onChange={(e) =>
                    setNodes((ns) =>
                      ns.map((n) =>
                        n.id === selectedNode.id
                          ? { ...n, data: { ...n.data, annotation: e.target.value || null } }
                          : n,
                      ),
                    )
                  }
                  placeholder="Ghi chú riêng cho node này…"
                  className={inputCls}
                />
              </label>
              <button
                onClick={deleteSelected}
                className={btnDanger}
              >
                Xóa node (kèm dây nối)
              </button>
            </div>
          )}

          {selectedEdge && !selectedNode && (
            <div className="flex flex-col gap-4">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">Dây đã chọn</h2>
              <p className="text-sm text-ink-2">
                {nodes.find((n) => n.id === selectedEdge.source)?.data.label ?? "?"} →{" "}
                {nodes.find((n) => n.id === selectedEdge.target)?.data.label ?? "?"}
              </p>
              <label className={labelCls}>
                Nhãn trên dây
                <input
                  value={fullEdgeData(selectedEdge).label}
                  onChange={(e) =>
                    setEdges((es) =>
                      es.map((x) =>
                        x.id === selectedEdge.id ? patchEdge(x, { label: e.target.value }) : x,
                      ),
                    )
                  }
                  className={inputCls}
                />
              </label>
              <label className={labelCls}>
                Kiểu dây
                <select
                  value={fullEdgeData(selectedEdge).edgeStyle}
                  onChange={(e) =>
                    setEdges((es) =>
                      es.map((x) =>
                        x.id === selectedEdge.id
                          ? patchEdge(x, { edgeStyle: e.target.value as EdgeStyle })
                          : x,
                      ),
                    )
                  }
                  className={inputCls}
                >
                  {EDGE_STYLES.map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                onClick={reverseSelectedEdge}
                className={btnSecondary}
              >
                ⇄ Đảo chiều dây
              </button>
              <label className={labelCls}>
                Chú thích của dây
                <textarea
                  rows={3}
                  value={fullEdgeData(selectedEdge).annotation ?? ""}
                  onChange={(e) =>
                    setEdges((es) =>
                      es.map((x) =>
                        x.id === selectedEdge.id
                          ? patchEdge(x, { annotation: e.target.value || null })
                          : x,
                      ),
                    )
                  }
                  placeholder="Ghi chú riêng cho dây này…"
                  className={inputCls}
                />
              </label>
              <button
                onClick={deleteSelected}
                className={btnDanger}
              >
                Xóa dây
              </button>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function CanvasEditor(props: {
  projectId: string;
  projectName: string;
  initialNodes: ColaNode[];
  initialEdges: RFColaEdge[];
}) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}
