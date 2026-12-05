"use client";

/**
 * CanvasEditor v2 — bàn vẽ brainstorm kiến trúc hạ tầng AI agent.
 *
 * - Thư viện ~50 loại node (agent, LLM, MCP, vector DB, hàng đợi, guardrail…)
 *   có tìm kiếm, kéo-thả từ thư viện vào canvas.
 * - Brainstorm kiểu mindmap: Tab = nhánh con, Enter = nhánh cùng cấp,
 *   F2 = sửa tên, T = đổi loại. Nhấp đúp canvas = thêm ý tưởng.
 * - Vùng/khung (VPS, cụm, ranh giới tin cậy): kéo node vào/ra vùng,
 *   Ctrl+G gom node đã chọn vào vùng, kéo giãn vùng.
 * - Dây có ngữ nghĩa (dữ liệu, điều khiển, gọi tool, bất đồng bộ, bộ nhớ,
 *   phụ thuộc) — tự đoán khi nối theo loại 2 node.
 * - Hoàn tác/làm lại, sao chép/dán (cả giữa các dự án), nhân bản, chọn
 *   nhiều, căn hàng, giãn đều, tự sắp xếp bố cục.
 * - Bảng lệnh Ctrl+K, mẫu kiến trúc, kiểm tra kiến trúc, dàn ý.
 * - Xuất PNG/PDF/JSON/Markdown/Mermaid, sao chép prompt cho AI, nhập JSON.
 * - Tự lưu (debounce 800ms, chỉ khi dữ liệu thật sự đổi) + Ctrl+S.
 */
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  Background,
  BackgroundVariant,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  addEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  useViewport,
  type Connection,
  type OnBeforeDelete,
  type OnNodeDrag,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import Link from "next/link";
import {
  NODE_CATEGORIES,
  NODE_TYPES,
  getNodeType,
  isGroupType,
  searchNodeTypes,
} from "@/lib/node-types";
import { fanOffsetFor } from "@/lib/edge-path";
import { buildDiagramExport, parseDiagramImport } from "@/lib/export-json";
import { graphToAiPrompt, graphToMarkdown, graphToMermaid } from "@/lib/export-text";
import { lintGraph } from "@/lib/arch-lint";
import { layoutGraph, type LayoutDirection } from "@/lib/auto-layout";
import { TEMPLATES, type ArchTemplate } from "@/lib/templates";
import { sortParentsFirst, type Graph, type GraphNode } from "@/lib/graph";
import {
  CARD_H,
  CARD_W,
  childPosition,
  extractSubgraph,
  fitGroupsToChildren,
  GROUP_PAD,
  graphBounds,
  incomingSource,
  inferEdgeKind,
  prepareInsert,
} from "@/lib/canvas-ops";
import {
  DEFAULT_GROUP_SIZE,
  flowToGraph,
  fullEdgeData,
  graphEdgeToFlow,
  graphNodeToFlow,
  type ColaEdge,
  type ColaEdgeData,
  type ColaNode,
  type ColaNodeData,
} from "@/lib/flow-convert";
import { btnPrimary, btnSecondary, cx } from "@/components/ui";
import { EditorActionsContext, edgeTypes, nodeTypes, type EditorActions } from "./flow-parts";
import CommandPalette, { type PaletteItem } from "./canvas/CommandPalette";
import TemplateGallery from "./canvas/TemplateGallery";
import Inspector, { Kbd, type AlignKind } from "./canvas/Inspector";

const CLIPBOARD_KEY = "cola:clipboard:v2";
const MAX_HISTORY = 100;

type Snapshot = { nodes: ColaNode[]; edges: ColaEdge[] };

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFileName(name: string): string {
  return name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "so-do";
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
}

function blankNode(type: string, id: string, x: number, y: number, label?: string): GraphNode {
  const def = getNodeType(type);
  const group = isGroupType(type);
  return {
    id,
    type,
    label: label ?? (type === "sticky" ? "" : group ? "Vùng mới" : def.label),
    positionX: x,
    positionY: y,
    annotation: null,
    description: "",
    status: "idea",
    color: null,
    width: group ? DEFAULT_GROUP_SIZE.width : null,
    height: group ? DEFAULT_GROUP_SIZE.height : null,
    parentId: null,
    tags: [],
    tech: "",
  };
}

/** Màn hình cảm ứng (điện thoại/máy tính bảng): 1 ngón kéo = di chuyển canvas. */
function subscribeCoarse(cb: () => void) {
  const mq = window.matchMedia("(pointer: coarse)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useCoarsePointer(): boolean {
  return useSyncExternalStore(
    subscribeCoarse,
    () => window.matchMedia("(pointer: coarse)").matches,
    () => false,
  );
}

/** Kích thước node để tính toán (đã đo thì dùng số đo, chưa thì mặc định). */
function measuredSize(n: ColaNode) {
  if (n.type === "group") {
    return { width: n.width ?? DEFAULT_GROUP_SIZE.width, height: n.height ?? DEFAULT_GROUP_SIZE.height };
  }
  const fallback = n.type === "sticky" ? { width: 200, height: 120 } : { width: CARD_W, height: CARD_H };
  return { width: n.measured?.width ?? fallback.width, height: n.measured?.height ?? fallback.height };
}

/** Sắp cha trước con + nới vùng cho vừa node con. */
function arrange(ns: ColaNode[]): ColaNode[] {
  return fitGroupsToChildren(sortParentsFirst(ns), measuredSize);
}

const iconBtn =
  "inline-flex h-8 min-w-8 items-center justify-center gap-1.5 rounded-lg px-2 text-sm text-ink-2 transition-colors hover:bg-hover hover:text-ink disabled:cursor-not-allowed disabled:opacity-40";

function Editor({
  projectId,
  projectName,
  initialNodes,
  initialEdges,
}: {
  projectId: string;
  projectName: string;
  initialNodes: ColaNode[];
  initialEdges: ColaEdge[];
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<ColaNode>(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<ColaEdge>(initialEdges);
  const rf = useReactFlow<ColaNode, ColaEdge>();
  const { zoom } = useViewport();
  const coarsePointer = useCoarsePointer();
  const flowWrapper = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"edit" | "lint" | "outline">("edit");
  const [menu, setMenu] = useState<null | "library" | "export" | "layout">(null);
  const [palette, setPalette] = useState<null | "command" | "type">(null);
  const [showTemplates, setShowTemplates] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [snap, setSnap] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  /* ---------------- Thông báo nhỏ ---------------- */
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  /* ---------------- Hoàn tác / làm lại ---------------- */
  const past = useRef<Snapshot[]>([]);
  const future = useRef<Snapshot[]>([]);
  const [historySize, setHistorySize] = useState({ undo: 0, redo: 0 });
  const syncHistory = () =>
    setHistorySize({ undo: past.current.length, redo: future.current.length });

  const takeSnapshot = useCallback(() => {
    past.current = [...past.current.slice(-(MAX_HISTORY - 1)), { nodes: rf.getNodes(), edges: rf.getEdges() }];
    future.current = [];
    syncHistory();
  }, [rf]);

  const undo = useCallback(() => {
    const prev = past.current.at(-1);
    if (!prev) return;
    past.current = past.current.slice(0, -1);
    future.current = [...future.current, { nodes: rf.getNodes(), edges: rf.getEdges() }];
    setNodes(prev.nodes);
    setEdges(prev.edges);
    syncHistory();
  }, [rf, setNodes, setEdges]);

  const redo = useCallback(() => {
    const next = future.current.at(-1);
    if (!next) return;
    future.current = future.current.slice(0, -1);
    past.current = [...past.current, { nodes: rf.getNodes(), edges: rf.getEdges() }];
    setNodes(next.nodes);
    setEdges(next.edges);
    syncHistory();
  }, [rf, setNodes, setEdges]);

  /* ---------------- Tự lưu ---------------- */
  const graph: Graph = useMemo(() => flowToGraph(nodes, edges), [nodes, edges]);
  const graphJson = useMemo(() => JSON.stringify(graph), [graph]);
  const [initialJson] = useState(() => JSON.stringify(flowToGraph(initialNodes, initialEdges)));
  const lastSaved = useRef(initialJson);
  const [lastSavedJson, setLastSavedJson] = useState(initialJson);
  const latestJson = useRef(initialJson);
  const saveChain = useRef<Promise<void>>(Promise.resolve());
  const [saveState, setSaveState] = useState<"saved" | "pending" | "error">("saved");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  const save = useCallback(
    (json: string) => {
      saveChain.current = saveChain.current.then(async () => {
        if (json === lastSaved.current) return;
        try {
          const res = await fetch(`/api/projects/${projectId}/graph`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: json,
          });
          if (!res.ok) {
            const body = (await res.json().catch(() => ({}))) as { error?: string };
            throw new Error(body.error ?? `Lỗi ${res.status}`);
          }
          lastSaved.current = json;
          setLastSavedJson(json);
          setSaveError(null);
          setSavedAt(new Date());
          setSaveState(latestJson.current === json ? "saved" : "pending");
        } catch (err) {
          setSaveError(err instanceof Error ? err.message : "Lỗi mạng");
          setSaveState("error");
        }
      });
      return saveChain.current;
    },
    [projectId],
  );

  useEffect(() => {
    latestJson.current = graphJson;
    if (graphJson === lastSaved.current) return;
    const timer = setTimeout(() => {
      setSaveState("pending");
      void save(graphJson);
    }, 800);
    return () => clearTimeout(timer);
  }, [graphJson, save]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (latestJson.current !== lastSaved.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  /* ---------------- Lựa chọn ---------------- */
  const selectedNodes = useMemo(() => nodes.filter((n) => n.selected), [nodes]);
  const selectedEdge = useMemo(
    () => (selectedNodes.length === 0 ? (edges.find((e) => e.selected) ?? null) : null),
    [edges, selectedNodes.length],
  );

  const issues = useMemo(() => lintGraph(graph), [graph]);

  /* Dây song song giữa cùng 2 node tự xòe ra. */
  const edgesWithFan = useMemo(() => {
    const groups = new Map<string, ColaEdge[]>();
    for (const e of edges) {
      const key = [e.source, e.target].sort().join("|");
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    return edges.map((e) => {
      const group = groups.get([e.source, e.target].sort().join("|"))!;
      const fanOffset = fanOffsetFor(group.indexOf(e), group.length);
      return fanOffset === (e.data?.fanOffset ?? 0) ? e : { ...e, data: { ...fullEdgeData(e), fanOffset } };
    });
  }, [edges]);

  /* ---------------- Tiện ích vị trí ---------------- */
  const sizeOf = useCallback(
    (id: string) => {
      const n = rf.getInternalNode(id);
      const isGroup = n?.type === "group";
      return {
        width: n?.measured.width ?? n?.width ?? (isGroup ? DEFAULT_GROUP_SIZE.width : CARD_W),
        height: n?.measured.height ?? n?.height ?? (isGroup ? DEFAULT_GROUP_SIZE.height : CARD_H),
      };
    },
    [rf],
  );
  const absOf = useCallback(
    (id: string) => rf.getInternalNode(id)?.internals.positionAbsolute ?? { x: 0, y: 0 },
    [rf],
  );

  const viewportCenter = useCallback(() => {
    const el = flowWrapper.current;
    const rect = el?.getBoundingClientRect();
    return rf.screenToFlowPosition({
      x: (rect?.left ?? 0) + (rect?.width ?? 800) / 2,
      y: (rect?.top ?? 0) + (rect?.height ?? 600) / 2,
    });
  }, [rf]);

  const focusNodes = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      const set = new Set(ids);
      setNodes((ns) => ns.map((n) => ({ ...n, selected: set.has(n.id) })));
      setEdges((es) => es.map((e) => (e.selected ? { ...e, selected: false } : e)));
      requestAnimationFrame(() =>
        rf.fitView({ nodes: ids.map((id) => ({ id })), padding: 0.4, maxZoom: 1.2, duration: 350 }),
      );
    },
    [rf, setNodes, setEdges],
  );

  /**
   * Dời vị trí xuống tới chỗ trống (không đè node cùng hệ tọa độ).
   * Dùng cho node thêm lẻ: nhánh con, cùng cấp, thêm từ thư viện.
   */
  const freeSpot = useCallback(
    (pos: { x: number; y: number }, size: { width: number; height: number }, parentId: string | null) => {
      // So bằng tọa độ tuyệt đối: node trong vùng cũng không được đè node ngoài vùng.
      const origin = parentId ? absOf(parentId) : { x: 0, y: 0 };
      const others = rf
        .getNodes()
        .filter((n) => n.type !== "group")
        .map((n) => ({ p: absOf(n.id), s: sizeOf(n.id) }));
      let cur = { x: pos.x + origin.x, y: pos.y + origin.y };
      for (let i = 0; i < 60; i += 1) {
        const hit = others.find(
          (o) =>
            cur.x < o.p.x + o.s.width + 8 &&
            cur.x + size.width + 8 > o.p.x &&
            cur.y < o.p.y + o.s.height + 8 &&
            cur.y + size.height + 8 > o.p.y,
        );
        if (!hit) break;
        cur = { x: cur.x, y: hit.p.y + hit.s.height + 20 };
      }
      return { x: cur.x - origin.x, y: cur.y - origin.y };
    },
    [absOf, rf, sizeOf],
  );

  /** Thêm node mới, chọn nó, mở ô sửa tên. */
  const addNodes = useCallback(
    (newNodes: ColaNode[], newEdges: ColaEdge[] = [], options: { edit?: boolean } = {}) => {
      const placed =
        newNodes.length === 1 && newNodes[0].type !== "group"
          ? newNodes.map((n) => ({
              ...n,
              position: freeSpot(
                n.position,
                n.type === "sticky" ? { width: 200, height: 120 } : { width: CARD_W, height: CARD_H },
                n.parentId ?? null,
              ),
            }))
          : newNodes;
      takeSnapshot();
      const ids = new Set(placed.map((n) => n.id));
      setNodes((ns) =>
        arrange([
          ...ns.map((n) => (n.selected ? { ...n, selected: false } : n)),
          ...placed.map((n) => ({
            ...n,
            selected: true,
            data: { ...n.data, autoEdit: options.edit && placed.length === 1 },
          })),
        ]),
      );
      setEdges((es) => [...es.map((e) => (e.selected ? { ...e, selected: false } : e)), ...newEdges]);
      setTab("edit");
      return ids;
    },
    [freeSpot, setNodes, setEdges, takeSnapshot],
  );

  const addNode = useCallback(
    (type: string, at?: { x: number; y: number }) => {
      const group = isGroupType(type);
      const w = group ? DEFAULT_GROUP_SIZE.width : type === "sticky" ? 200 : CARD_W;
      const h = group ? DEFAULT_GROUP_SIZE.height : type === "sticky" ? 120 : CARD_H;
      const pos = at ?? (() => {
        const c = viewportCenter();
        return { x: c.x - w / 2, y: c.y - h / 2 };
      })();
      const node = graphNodeToFlow(blankNode(type, crypto.randomUUID(), pos.x, pos.y));
      addNodes([node], [], { edit: true });
      setMenu(null);
    },
    [addNodes, viewportCenter],
  );

  /* ---------------- Mindmap: nhánh con / cùng cấp ---------------- */
  const addChild = useCallback(() => {
    const parent = rf.getNodes().find((n) => n.selected);
    if (!parent || parent.type === "group") return;
    const all = rf.getNodes();
    const childIds = new Set(rf.getEdges().filter((e) => e.source === parent.id).map((e) => e.target));
    const siblings = all
      .filter((n) => childIds.has(n.id) && (n.parentId ?? null) === (parent.parentId ?? null))
      .map((n) => ({ positionX: n.position.x, positionY: n.position.y }));
    const pos = childPosition(
      { positionX: parent.position.x, positionY: parent.position.y },
      sizeOf(parent.id),
      siblings,
    );
    const type = parent.type === "sticky" ? "sticky" : "ghi-chu";
    const child = graphNodeToFlow({
      ...blankNode(type, crypto.randomUUID(), pos.x, pos.y, type === "sticky" ? "" : "Ý tưởng mới"),
      parentId: parent.parentId ?? null,
    });
    const edge = graphEdgeToFlow({
      id: crypto.randomUUID(),
      sourceNodeId: parent.id,
      targetNodeId: child.id,
      sourceSide: "right",
      targetSide: "left",
      edgeStyle: "bezier",
      kind: inferEdgeKind(parent.data.nodeType, type),
      animated: false,
      label: "",
      annotation: null,
    });
    addNodes([child], [edge], { edit: true });
  }, [addNodes, rf, sizeOf]);

  const addSibling = useCallback(() => {
    const current = rf.getNodes().find((n) => n.selected);
    if (!current || current.type === "group") return;
    const all = rf.getNodes();
    const allEdges = rf.getEdges();
    const graphEdges = flowToGraph([], allEdges).edges;
    const parentId = incomingSource(graphEdges, current.id);
    const parent = parentId ? all.find((n) => n.id === parentId) : undefined;
    const type = current.data.nodeType;
    const sameSpace = parent && (parent.parentId ?? null) === (current.parentId ?? null);
    let pos: { x: number; y: number };
    if (parent && sameSpace) {
      const childIds = new Set(allEdges.filter((e) => e.source === parent.id).map((e) => e.target));
      const siblings = all
        .filter((n) => childIds.has(n.id) && (n.parentId ?? null) === (parent.parentId ?? null))
        .map((n) => ({ positionX: n.position.x, positionY: n.position.y }));
      pos = childPosition(
        { positionX: parent.position.x, positionY: parent.position.y },
        sizeOf(parent.id),
        siblings,
      );
      pos.x = current.position.x;
    } else {
      pos = { x: current.position.x, y: current.position.y + sizeOf(current.id).height + 24 };
    }
    const sibling = graphNodeToFlow({
      ...blankNode(type, crypto.randomUUID(), pos.x, pos.y),
      parentId: current.parentId ?? null,
    });
    const template = parent ? allEdges.find((e) => e.source === parent.id && e.target === current.id) : undefined;
    const newEdges: ColaEdge[] =
      parent && template
        ? [{ ...template, id: crypto.randomUUID(), target: sibling.id, selected: false, data: { ...fullEdgeData(template), label: "" } }]
        : [];
    addNodes([sibling], newEdges, { edit: true });
  }, [addNodes, rf, sizeOf]);

  /* ---------------- Sửa dữ liệu ---------------- */
  const updateNodeData = useCallback(
    (ids: string[], patch: Partial<ColaNodeData>) => {
      const set = new Set(ids);
      setNodes((ns) =>
        ns.map((n) => {
          if (!set.has(n.id)) return n;
          const data = { ...n.data, ...patch };
          const nextType = patch.nodeType ?? n.data.nodeType;
          const rfType = nextType === "sticky" ? "sticky" : nextType === "group" ? "group" : "cola";
          return { ...n, type: rfType, data };
        }),
      );
    },
    [setNodes],
  );

  const updateEdgeData = useCallback(
    (id: string, patch: Partial<ColaEdgeData>) => {
      setEdges((es) => es.map((e) => (e.id === id ? { ...e, data: { ...fullEdgeData(e), ...patch } } : e)));
    },
    [setEdges],
  );

  const actions: EditorActions = useMemo(
    () => ({
      commitLabel: (id, label) => {
        takeSnapshot();
        setNodes((ns) => ns.map((n) => (n.id === id ? { ...n, data: { ...n.data, label } } : n)));
      },
      clearAutoEdit: (id) =>
        setNodes((ns) =>
          ns.map((n) => (n.id === id && n.data.autoEdit ? { ...n, data: { ...n.data, autoEdit: false } } : n)),
        ),
      openNodeNote: (id) => {
        setNodes((ns) =>
          ns.map((n) =>
            n.id === id
              ? { ...n, selected: true, data: { ...n.data, showNote: !n.data.showNote } }
              : n.selected
                ? { ...n, selected: false }
                : n,
          ),
        );
        setTab("edit");
      },
      openEdgeNote: (id) => {
        setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
        setEdges((es) =>
          es.map((e) =>
            e.id === id
              ? { ...e, selected: true, data: { ...fullEdgeData(e), showNote: !e.data?.showNote } }
              : e.selected
                ? { ...e, selected: false }
                : e,
          ),
        );
        setTab("edit");
      },
      onGroupResizeStart: takeSnapshot,
    }),
    [setNodes, setEdges, takeSnapshot],
  );

  /* ---------------- Nối dây ---------------- */
  const onConnect = useCallback(
    (connection: Connection) => {
      takeSnapshot();
      const all = rf.getNodes();
      const s = all.find((n) => n.id === connection.source)?.data.nodeType ?? "";
      const t = all.find((n) => n.id === connection.target)?.data.nodeType ?? "";
      const kind = inferEdgeKind(s, t);
      setEdges((es) =>
        addEdge<ColaEdge>(
          {
            ...connection,
            id: crypto.randomUUID(),
            type: "cola",
            data: { edgeStyle: "bezier", kind, animated: kind === "async", label: "", annotation: null, fanOffset: 0 },
          },
          es,
        ),
      );
    },
    [rf, setEdges, takeSnapshot],
  );

  /* ---------------- Xóa (giữ node con khi xóa vùng) ---------------- */
  const onBeforeDelete: OnBeforeDelete<ColaNode, ColaEdge> = useCallback(
    async ({ nodes: delNodes, edges: delEdges }) => {
      takeSnapshot();
      const explicit = new Set(rf.getNodes().filter((n) => n.selected).map((n) => n.id));
      const deletingGroups = new Set(delNodes.filter((n) => n.type === "group" && explicit.has(n.id)).map((n) => n.id));
      const keep = delNodes.filter((n) => n.parentId && deletingGroups.has(n.parentId) && !explicit.has(n.id));
      if (keep.length === 0) return true;
      const keepIds = new Set(keep.map((n) => n.id));
      const absById = new Map(keep.map((n) => [n.id, absOf(n.id)]));
      setNodes((ns) =>
        ns.map((n) => {
          if (!keepIds.has(n.id)) return n;
          const { parentId: _drop, ...rest } = n;
          void _drop;
          return { ...rest, position: absById.get(n.id)! };
        }),
      );
      const reallyDeleted = new Set(delNodes.filter((n) => !keepIds.has(n.id)).map((n) => n.id));
      return {
        nodes: delNodes.filter((n) => !keepIds.has(n.id)),
        edges: delEdges.filter((e) => e.selected || reallyDeleted.has(e.source) || reallyDeleted.has(e.target)),
      };
    },
    [absOf, rf, setNodes, takeSnapshot],
  );

  const deleteSelected = useCallback(() => {
    const ns = rf.getNodes().filter((n) => n.selected);
    const es = rf.getEdges().filter((e) => e.selected);
    void rf.deleteElements({ nodes: ns, edges: es });
  }, [rf]);

  /* ---------------- Kéo node vào / ra vùng ---------------- */
  const reparentDragged = useCallback(
    (dragged: ColaNode[]) => {
      const all = rf.getNodes();
      const groups = all.filter((n) => n.type === "group");
      if (groups.length === 0 && dragged.every((d) => !d.parentId)) return;
      const updates = new Map<string, { parentId: string | null; position: { x: number; y: number } }>();
      for (const d of dragged) {
        if (d.type === "group") continue;
        const abs = absOf(d.id);
        const size = sizeOf(d.id);
        const cx0 = abs.x + size.width / 2;
        const cy0 = abs.y + size.height / 2;
        const target = groups
          .map((g) => ({ g, p: absOf(g.id), s: sizeOf(g.id) }))
          .filter(({ p, s }) => cx0 >= p.x && cx0 <= p.x + s.width && cy0 >= p.y && cy0 <= p.y + s.height)
          .sort((a, b) => a.s.width * a.s.height - b.s.width * b.s.height)[0];
        const newParent = target?.g.id ?? null;
        if (newParent === (d.parentId ?? null)) continue;
        updates.set(d.id, {
          parentId: newParent,
          position: target ? { x: abs.x - target.p.x, y: abs.y - target.p.y } : abs,
        });
      }
      // Không đổi vùng và không có node nào nằm trong vùng → không cần nới.
      if (updates.size === 0 && dragged.every((d) => !d.parentId)) return;
      setNodes((ns) =>
        arrange(
          ns.map((n) => {
            const u = updates.get(n.id);
            if (!u) return n;
            const { parentId: _old, ...rest } = n;
            void _old;
            return u.parentId ? { ...rest, parentId: u.parentId, position: u.position } : { ...rest, position: u.position };
          }),
        ),
      );
    },
    [absOf, rf, setNodes, sizeOf],
  );
  const onNodeDragStop: OnNodeDrag<ColaNode> = useCallback(
    (_event, _node, dragged) => reparentDragged(dragged),
    [reparentDragged],
  );

  /* ---------------- Vùng: gom / bỏ ---------------- */
  const groupSelection = useCallback(() => {
    const picked = rf.getNodes().filter((n) => n.selected && n.type !== "group");
    if (picked.length === 0) return;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of picked) {
      const p = absOf(n.id);
      const s = sizeOf(n.id);
      minX = Math.min(minX, p.x);
      minY = Math.min(minY, p.y);
      maxX = Math.max(maxX, p.x + s.width);
      maxY = Math.max(maxY, p.y + s.height);
    }
    const gx = minX - 30;
    const gy = minY - 56;
    const group = graphNodeToFlow({
      ...blankNode("group", crypto.randomUUID(), gx, gy),
      width: maxX - minX + 60,
      height: maxY - minY + 86,
    });
    const ids = new Set(picked.map((n) => n.id));
    const absById = new Map(picked.map((n) => [n.id, absOf(n.id)]));
    takeSnapshot();
    setNodes((ns) =>
      sortParentsFirst([
        { ...group, selected: true, data: { ...group.data, autoEdit: true } },
        ...ns.map((n) =>
          ids.has(n.id)
            ? { ...n, selected: false, parentId: group.id, position: { x: absById.get(n.id)!.x - gx, y: absById.get(n.id)!.y - gy } }
            : n.selected
              ? { ...n, selected: false }
              : n,
        ),
      ]),
    );
  }, [absOf, rf, setNodes, sizeOf, takeSnapshot]);

  const ungroup = useCallback(() => {
    const sel = rf.getNodes().filter((n) => n.selected);
    if (sel.length === 0) return;
    const groupIds = new Set(sel.filter((n) => n.type === "group").map((n) => n.id));
    const detach = new Set(
      rf
        .getNodes()
        .filter((n) => n.parentId && (groupIds.has(n.parentId) || (n.selected && n.type !== "group")))
        .map((n) => n.id),
    );
    if (detach.size === 0 && groupIds.size === 0) return;
    const absById = new Map([...detach].map((id) => [id, absOf(id)]));
    takeSnapshot();
    setNodes((ns) =>
      ns
        .filter((n) => !groupIds.has(n.id))
        .map((n) => {
          if (!detach.has(n.id)) return n;
          const { parentId: _old, ...rest } = n;
          void _old;
          return { ...rest, position: absById.get(n.id)! };
        }),
    );
    if (groupIds.size > 0) {
      setEdges((es) => es.filter((e) => !groupIds.has(e.source) && !groupIds.has(e.target)));
    }
  }, [absOf, rf, setEdges, setNodes, takeSnapshot]);

  /* ---------------- Căn hàng / giãn đều ---------------- */
  const moveAbs = useCallback(
    (targets: Map<string, { x: number; y: number }>) => {
      const all = rf.getNodes();
      const byId = new Map(all.map((n) => [n.id, n]));
      takeSnapshot();
      setNodes((ns) =>
        ns.map((n) => {
          const t = targets.get(n.id);
          if (!t) return n;
          const parentAbs = n.parentId && byId.get(n.parentId) ? absOf(n.parentId) : { x: 0, y: 0 };
          return { ...n, position: { x: t.x - parentAbs.x, y: t.y - parentAbs.y } };
        }),
      );
    },
    [absOf, rf, setNodes, takeSnapshot],
  );

  const align = useCallback(
    (kind: AlignKind) => {
      const sel = rf.getNodes().filter((n) => n.selected);
      if (sel.length < 2) return;
      const boxes = sel.map((n) => ({ id: n.id, p: absOf(n.id), s: sizeOf(n.id) }));
      const minX = Math.min(...boxes.map((b) => b.p.x));
      const maxX = Math.max(...boxes.map((b) => b.p.x + b.s.width));
      const minY = Math.min(...boxes.map((b) => b.p.y));
      const maxY = Math.max(...boxes.map((b) => b.p.y + b.s.height));
      const targets = new Map<string, { x: number; y: number }>();
      for (const b of boxes) {
        let { x, y } = b.p;
        if (kind === "left") x = minX;
        if (kind === "right") x = maxX - b.s.width;
        if (kind === "center") x = (minX + maxX) / 2 - b.s.width / 2;
        if (kind === "top") y = minY;
        if (kind === "bottom") y = maxY - b.s.height;
        if (kind === "middle") y = (minY + maxY) / 2 - b.s.height / 2;
        targets.set(b.id, { x, y });
      }
      moveAbs(targets);
    },
    [absOf, moveAbs, rf, sizeOf],
  );

  const distribute = useCallback(
    (axis: "x" | "y") => {
      const sel = rf.getNodes().filter((n) => n.selected);
      if (sel.length < 3) {
        notify("Chọn ít nhất 3 node để giãn đều.");
        return;
      }
      const boxes = sel
        .map((n) => ({ id: n.id, p: absOf(n.id), s: sizeOf(n.id) }))
        .sort((a, b) => a.p[axis] - b.p[axis]);
      const dim = axis === "x" ? "width" : "height";
      const start = boxes[0].p[axis];
      const end = boxes.at(-1)!.p[axis] + boxes.at(-1)!.s[dim];
      const total = boxes.reduce((s, b) => s + b.s[dim], 0);
      const gap = (end - start - total) / (boxes.length - 1);
      let cursor = start;
      const targets = new Map<string, { x: number; y: number }>();
      for (const b of boxes) {
        targets.set(b.id, axis === "x" ? { x: cursor, y: b.p.y } : { x: b.p.x, y: cursor });
        cursor += b.s[dim] + gap;
      }
      moveAbs(targets);
    },
    [absOf, moveAbs, notify, rf, sizeOf],
  );

  /* ---------------- Tự sắp xếp ---------------- */
  const autoLayout = useCallback(
    (direction: LayoutDirection) => {
      const all = rf.getNodes();
      if (all.length < 2) return;
      const parentOf = new Map(all.map((n) => [n.id, n.parentId]));
      /** Tổ tiên của `id` nằm ngay trong vùng `scope` (null = cấp cao nhất). */
      const ancestorIn = (id: string, scope: string | null): string | null => {
        let cur = id;
        for (let i = 0; i < 50; i += 1) {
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
      const allEdges = rf.getEdges();
      const opts = { direction, rankGap: direction === "LR" ? 110 : 90, nodeGap: 36 };
      const sizes = new Map(all.map((n) => [n.id, sizeOf(n.id)]));
      const positions = new Map<string, { x: number; y: number }>();
      const layoutScope = (scope: string | null) => {
        const members = all.filter((n) => (n.parentId ?? null) === scope);
        if (members.length === 0) return null;
        const edgesIn = allEdges
          .map((e) => ({ source: ancestorIn(e.source, scope), target: ancestorIn(e.target, scope) }))
          .filter((e): e is { source: string; target: string } => !!e.source && !!e.target && e.source !== e.target);
        const pos = layoutGraph(
          members.map((n) => ({ id: n.id, ...sizes.get(n.id)! })),
          edgesIn,
          opts,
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
      // Bên trong từng vùng trước (vùng sâu nhất trước), rồi vùng ôm vừa khít.
      const groups = all.filter((n) => n.type === "group").sort((a, b) => depthOf(b.id) - depthOf(a.id));
      const groupSize = new Map<string, { width: number; height: number }>();
      for (const g of groups) {
        const r = layoutScope(g.id);
        if (!r) continue;
        for (const [id, p] of r.pos) positions.set(id, { x: p.x + GROUP_PAD.side, y: p.y + GROUP_PAD.top });
        const size = {
          width: Math.max(200, r.maxR + GROUP_PAD.side * 2),
          height: Math.max(140, r.maxB + GROUP_PAD.top + GROUP_PAD.bottom),
        };
        groupSize.set(g.id, size);
        sizes.set(g.id, size);
      }
      const topLevel = layoutScope(null);
      if (topLevel) for (const [id, p] of topLevel.pos) positions.set(id, p);
      takeSnapshot();
      setNodes((ns) =>
        ns.map((n) => {
          const p = positions.get(n.id);
          const s = groupSize.get(n.id);
          if (!p && !s) return n;
          return { ...n, ...(p ? { position: p } : {}), ...(s ? { width: s.width, height: s.height } : {}) };
        }),
      );
      setMenu(null);
      requestAnimationFrame(() => rf.fitView({ padding: 0.15, duration: 400 }));
    },
    [rf, setNodes, sizeOf, takeSnapshot],
  );

  /* ---------------- Chèn sơ đồ (mẫu / dán / nhập) ---------------- */
  const insertGraph = useCallback(
    (incoming: Graph, at?: { x: number; y: number }) => {
      let target = at;
      if (!target) {
        const current = flowToGraph(rf.getNodes(), rf.getEdges());
        const b = graphBounds(current);
        target = b ? { x: b.x + b.width + 160, y: b.y } : { x: 0, y: 0 };
      }
      const prepared = prepareInsert(incoming, target, () => crypto.randomUUID());
      const flow = { nodes: prepared.nodes.map(graphNodeToFlow), edges: prepared.edges.map(graphEdgeToFlow) };
      const ids = addNodes(flow.nodes, flow.edges);
      setTimeout(
        () => rf.fitView({ nodes: [...ids].map((id) => ({ id })), padding: 0.2, duration: 400, maxZoom: 1 }),
        60,
      );
      return ids;
    },
    [addNodes, rf],
  );

  const insertTemplate = useCallback(
    (t: ArchTemplate) => {
      insertGraph(t.build());
      setShowTemplates(false);
      notify(`Đã chèn mẫu “${t.name}”.`);
    },
    [insertGraph, notify],
  );

  /* ---------------- Sao chép / dán / nhân bản ---------------- */
  const clipboard = useRef<{ graph: Graph; pasteCount: number } | null>(null);

  const selectedSubgraph = useCallback(() => {
    const all = rf.getNodes();
    const ids = all.filter((n) => n.selected).map((n) => n.id);
    if (ids.length === 0) return null;
    return extractSubgraph(flowToGraph(all, rf.getEdges()), ids);
  }, [rf]);

  const copy = useCallback(() => {
    const sub = selectedSubgraph();
    if (!sub) return false;
    clipboard.current = { graph: sub, pasteCount: 0 };
    try {
      localStorage.setItem(CLIPBOARD_KEY, JSON.stringify(sub));
    } catch {
      /* bộ nhớ trình duyệt đầy / bị chặn — vẫn dán được trong trang này */
    }
    notify(`Đã sao chép ${sub.nodes.length} node.`);
    return true;
  }, [notify, selectedSubgraph]);

  const paste = useCallback(() => {
    let source = clipboard.current;
    if (!source) {
      try {
        const raw = localStorage.getItem(CLIPBOARD_KEY);
        if (raw) source = { graph: JSON.parse(raw) as Graph, pasteCount: 0 };
      } catch {
        source = null;
      }
    }
    if (!source || source.graph.nodes.length === 0) return;
    const next = { graph: source.graph, pasteCount: source.pasteCount + 1 };
    clipboard.current = next;
    const b = graphBounds(next.graph);
    const local = rf.getNodes().length > 0 && b;
    const at = local
      ? { x: b.x + 40 * next.pasteCount, y: b.y + 40 * next.pasteCount }
      : viewportCenter();
    insertGraph(next.graph, at);
  }, [insertGraph, rf, viewportCenter]);

  const duplicate = useCallback(() => {
    const sub = selectedSubgraph();
    if (!sub) return;
    const b = graphBounds(sub);
    insertGraph(sub, b ? { x: b.x + 40, y: b.y + 40 } : undefined);
  }, [insertGraph, selectedSubgraph]);

  /* ---------------- Xuất / nhập ---------------- */
  const currentGraph = useCallback(() => flowToGraph(rf.getNodes(), rf.getEdges()), [rf]);
  const fileBase = safeFileName(projectName);

  const capturePng = useCallback(async () => {
    const viewport = flowWrapper.current?.querySelector(".react-flow__viewport") as HTMLElement | null;
    const all = rf.getNodes();
    if (!viewport || all.length === 0) throw new Error("Sơ đồ đang trống.");
    const b = rf.getNodesBounds(all);
    const pad = 48;
    const width = b.width + pad * 2;
    const height = b.height + pad * 2;
    const scale = Math.min(1, 8000 / Math.max(width, height));
    return toPng(viewport, {
      backgroundColor: "#ffffff",
      width: Math.round(width * scale),
      height: Math.round(height * scale),
      pixelRatio: 2,
      style: {
        width: `${width * scale}px`,
        height: `${height * scale}px`,
        transform: `translate(${(-b.x + pad) * scale}px, ${(-b.y + pad) * scale}px) scale(${scale})`,
      },
    });
  }, [rf]);

  const runExport = useCallback(
    async (kind: "png" | "pdf" | "json" | "md" | "mermaid" | "prompt" | "mermaid-copy") => {
      setMenu(null);
      setBusy(true);
      try {
        const g = currentGraph();
        if (kind === "png") {
          const dataUrl = await capturePng();
          downloadBlob(await (await fetch(dataUrl)).blob(), `${fileBase}.png`);
        } else if (kind === "pdf") {
          const dataUrl = await capturePng();
          const img = new Image();
          img.src = dataUrl;
          await new Promise((r) => {
            img.onload = r;
          });
          const landscape = img.width >= img.height;
          const pdf = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "mm", format: "a4" });
          const pageW = pdf.internal.pageSize.getWidth();
          const pageH = pdf.internal.pageSize.getHeight();
          const ratio = Math.min((pageW - 16) / img.width, (pageH - 16) / img.height);
          pdf.addImage(dataUrl, "PNG", (pageW - img.width * ratio) / 2, (pageH - img.height * ratio) / 2, img.width * ratio, img.height * ratio);
          pdf.save(`${fileBase}.pdf`);
        } else if (kind === "json") {
          const payload = buildDiagramExport({ id: projectId, name: projectName }, g);
          downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), `${fileBase}.json`);
        } else if (kind === "md") {
          downloadBlob(new Blob([graphToMarkdown(projectName, g)], { type: "text/markdown" }), `${fileBase}.md`);
        } else if (kind === "mermaid") {
          downloadBlob(new Blob([graphToMermaid(g)], { type: "text/plain" }), `${fileBase}.mmd`);
        } else if (kind === "mermaid-copy") {
          await navigator.clipboard.writeText(graphToMermaid(g));
          notify("Đã sao chép Mermaid — dán vào GitHub, Notion, Obsidian…");
        } else if (kind === "prompt") {
          await navigator.clipboard.writeText(graphToAiPrompt(projectName, g));
          notify("Đã sao chép prompt — dán vào Claude để nhờ review kiến trúc.");
        }
      } catch (err) {
        notify(err instanceof Error ? `Không xuất được: ${err.message}` : "Không xuất được.");
      } finally {
        setBusy(false);
      }
    },
    [capturePng, currentGraph, fileBase, notify, projectId, projectName],
  );

  const onImportFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const g = parseDiagramImport(JSON.parse(text));
        insertGraph(g);
        notify(`Đã nhập ${g.nodes.length} node, ${g.edges.length} dây.`);
      } catch (err) {
        notify(err instanceof Error ? err.message : "File không đọc được.");
      }
    },
    [insertGraph, notify],
  );

  const toggleAllNotes = useCallback(() => {
    const next = !showAllNotes;
    setShowAllNotes(next);
    setNodes((ns) => ns.map((n) => ({ ...n, data: { ...n.data, showNote: next } })));
    setEdges((es) => es.map((e) => ({ ...e, data: { ...fullEdgeData(e), showNote: next } })));
  }, [setEdges, setNodes, showAllNotes]);

  /* ---------------- Phím tắt ---------------- */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (palette || showTemplates) return;
      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      if (mod && key === "s") {
        e.preventDefault();
        void save(latestJson.current);
        return;
      }
      if (mod && key === "k") {
        e.preventDefault();
        setPalette("command");
        return;
      }
      if (isTypingTarget(e.target)) return;
      const selected = rf.getNodes().filter((n) => n.selected);
      const single = selected.length === 1 ? selected[0] : null;

      if (mod && key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((mod && key === "z" && e.shiftKey) || (mod && key === "y")) {
        e.preventDefault();
        redo();
      } else if (mod && key === "c") {
        if (copy()) e.preventDefault();
      } else if (mod && key === "x") {
        if (copy()) {
          e.preventDefault();
          deleteSelected();
        }
      } else if (mod && key === "v") {
        e.preventDefault();
        paste();
      } else if (mod && key === "d") {
        e.preventDefault();
        duplicate();
      } else if (mod && key === "a") {
        e.preventDefault();
        setNodes((ns) => ns.map((n) => ({ ...n, selected: true })));
      } else if (mod && key === "g") {
        e.preventDefault();
        if (e.shiftKey) ungroup();
        else groupSelection();
      } else if (mod && key === "f") {
        e.preventDefault();
        setPalette("command");
      } else if (!mod && e.key === "Tab" && single) {
        e.preventDefault();
        addChild();
      } else if (!mod && e.key === "Enter" && single) {
        e.preventDefault();
        addSibling();
      } else if (!mod && e.key === "F2" && single) {
        e.preventDefault();
        updateNodeData([single.id], { autoEdit: true });
      } else if (!mod && key === "t" && selected.length > 0) {
        e.preventDefault();
        setPalette("type");
      } else if (!mod && e.key === "/") {
        e.preventDefault();
        setPalette("command");
      } else if (e.key === "?") {
        e.preventDefault();
        setShowShortcuts((v) => !v);
      } else if (e.key === "Escape") {
        setMenu(null);
        setShowShortcuts(false);
        setNodes((ns) => ns.map((n) => (n.selected ? { ...n, selected: false } : n)));
        setEdges((es) => es.map((x) => (x.selected ? { ...x, selected: false } : x)));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    addChild,
    addSibling,
    copy,
    deleteSelected,
    duplicate,
    groupSelection,
    palette,
    paste,
    redo,
    rf,
    save,
    setEdges,
    setNodes,
    showTemplates,
    undo,
    ungroup,
    updateNodeData,
  ]);

  /* ---------------- Bảng lệnh ---------------- */
  const paletteItems: PaletteItem[] = useMemo(() => {
    if (palette === "type") {
      return NODE_TYPES.filter((t) => t.key !== "group").map((t) => ({
        id: `type-${t.key}`,
        group: NODE_CATEGORIES.find((c) => c.key === t.category)?.label ?? "",
        icon: t.icon,
        label: t.label,
        hint: t.hint,
        keywords: t.keywords,
        run: () => {
          takeSnapshot();
          updateNodeData(
            rf.getNodes().filter((n) => n.selected && n.type !== "group").map((n) => n.id),
            { nodeType: t.key },
          );
        },
      }));
    }
    const cmds: PaletteItem[] = [
      { id: "c-templates", group: "Lệnh", icon: "🧩", label: "Mở thư viện mẫu kiến trúc", run: () => setShowTemplates(true) },
      { id: "c-layout-lr", group: "Lệnh", icon: "→", label: "Tự sắp xếp: từ trái sang phải", run: () => autoLayout("LR") },
      { id: "c-layout-tb", group: "Lệnh", icon: "↓", label: "Tự sắp xếp: từ trên xuống", run: () => autoLayout("TB") },
      { id: "c-fit", group: "Lệnh", icon: "⤢", label: "Vừa khung hình", run: () => rf.fitView({ padding: 0.15, duration: 300 }) },
      { id: "c-lint", group: "Lệnh", icon: "🩺", label: "Kiểm tra kiến trúc", hint: `${issues.length} gợi ý`, run: () => setTab("lint") },
      { id: "c-outline", group: "Lệnh", icon: "☰", label: "Xem dàn ý", run: () => setTab("outline") },
      { id: "c-prompt", group: "Lệnh", icon: "✨", label: "Sao chép prompt nhờ AI review kiến trúc", run: () => void runExport("prompt") },
      { id: "c-group", group: "Lệnh", icon: "▢", label: "Gom node đã chọn vào vùng", shortcut: "Ctrl G", run: groupSelection },
      { id: "c-notes", group: "Lệnh", icon: "ⓘ", label: showAllNotes ? "Ẩn hết chú thích" : "Mở hết chú thích", run: toggleAllNotes },
      { id: "c-snap", group: "Lệnh", icon: "#", label: snap ? "Tắt bám lưới" : "Bật bám lưới", run: () => setSnap((v) => !v) },
      { id: "c-undo", group: "Lệnh", icon: "↶", label: "Hoàn tác", shortcut: "Ctrl Z", run: undo },
      { id: "c-redo", group: "Lệnh", icon: "↷", label: "Làm lại", shortcut: "Ctrl ⇧ Z", run: redo },
      { id: "c-md", group: "Xuất / nhập", icon: "Ⓜ", label: "Tải Markdown (.md)", run: () => void runExport("md") },
      { id: "c-mmd", group: "Xuất / nhập", icon: "⧉", label: "Sao chép sơ đồ Mermaid", run: () => void runExport("mermaid-copy") },
      { id: "c-png", group: "Xuất / nhập", icon: "🖼", label: "Tải ảnh PNG", run: () => void runExport("png") },
      { id: "c-pdf", group: "Xuất / nhập", icon: "📄", label: "Tải PDF", run: () => void runExport("pdf") },
      { id: "c-json", group: "Xuất / nhập", icon: "{}", label: "Tải JSON (AI đọc được)", run: () => void runExport("json") },
      { id: "c-import", group: "Xuất / nhập", icon: "⇪", label: "Nhập file JSON vào canvas", run: () => fileInput.current?.click() },
      { id: "c-keys", group: "Lệnh", icon: "⌨", label: "Xem phím tắt", shortcut: "?", run: () => setShowShortcuts(true) },
    ];
    const add: PaletteItem[] = NODE_TYPES.map((t) => ({
      id: `add-${t.key}`,
      group: "Thêm node",
      icon: t.icon,
      label: `Thêm ${t.label}`,
      hint: t.hint,
      keywords: `${t.key} ${t.keywords ?? ""}`,
      run: () => addNode(t.key),
    }));
    const tpl: PaletteItem[] = TEMPLATES.map((t) => ({
      id: `tpl-${t.key}`,
      group: "Chèn mẫu kiến trúc",
      icon: t.icon,
      label: t.name,
      hint: t.summary,
      run: () => insertTemplate(t),
    }));
    const goto: PaletteItem[] = nodes.map((n) => ({
      id: `go-${n.id}`,
      group: "Đi tới node",
      icon: getNodeType(n.data.nodeType).icon,
      label: n.data.label || "(chưa đặt tên)",
      hint: [getNodeType(n.data.nodeType).label, n.data.tech].filter(Boolean).join(" · "),
      keywords: `${n.data.tags.join(" ")} ${n.data.description}`,
      run: () => focusNodes([n.id]),
    }));
    return [...cmds, ...add, ...tpl, ...goto];
  }, [
    addNode,
    autoLayout,
    focusNodes,
    groupSelection,
    insertTemplate,
    issues.length,
    nodes,
    palette,
    redo,
    rf,
    runExport,
    showAllNotes,
    snap,
    takeSnapshot,
    toggleAllNotes,
    undo,
    updateNodeData,
  ]);

  /* ---------------- Giao diện ---------------- */
  const saveChip =
    saveState === "error"
      ? "Lỗi lưu — thử lại"
      : saveState === "pending" || graphJson !== lastSavedJson
        ? "Đang lưu…"
        : savedAt
          ? `Đã lưu ${savedAt.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`
          : "Đã lưu";

  const libraryTypes = searchNodeTypes(libraryQuery);
  const lintErrors = issues.filter((i) => i.severity === "error").length;

  return (
    <EditorActionsContext.Provider value={actions}>
      <div className="flex h-dvh flex-col bg-canvas">
        {/* ---------- Thanh công cụ ---------- */}
        <header className="relative z-30 flex min-h-12 shrink-0 flex-wrap items-center gap-1 border-b border-line bg-surface px-2 py-1.5 sm:px-3">
          <Link href="/dashboard" className="rounded-lg px-2 py-1 text-sm font-medium text-ink-2 hover:bg-hover hover:text-ink">
            ← Dự án
          </Link>
          <span className="h-4 w-px bg-line" aria-hidden="true" />
          <span className="max-w-[28vw] truncate px-1 text-[15px] font-semibold tracking-tight">{projectName}</span>
          <button
            type="button"
            onClick={() => (saveState === "error" ? void save(latestJson.current) : undefined)}
            title={saveError ?? "Tự lưu sau mỗi thay đổi · Ctrl+S lưu ngay"}
            className={cx(
              "rounded-full px-2 py-0.5 text-xs font-medium",
              saveState === "error"
                ? "bg-danger-soft text-danger"
                : saveChip.startsWith("Đang")
                  ? "bg-accent-soft text-accent-ink"
                  : "bg-success-soft text-success",
            )}
          >
            {saveState === "error" ? "● " : saveChip.startsWith("Đang") ? "● " : "✓ "}
            {saveChip}
          </button>

          <div className="ml-auto flex flex-wrap items-center gap-0.5">
            {/* Thư viện node */}
            <div className="relative">
              <button onClick={() => setMenu((m) => (m === "library" ? null : "library"))} className={cx(btnPrimary, "h-8 px-3")}>
                ＋ Thêm
              </button>
              {menu === "library" && (
                <div className="absolute right-0 z-40 mt-1 flex max-h-[70dvh] w-[min(26rem,92vw)] flex-col rounded-xl border border-line bg-surface shadow-[var(--shadow-overlay)]">
                  <div className="border-b border-line p-2">
                    <input
                      autoFocus
                      value={libraryQuery}
                      onChange={(e) => setLibraryQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && libraryTypes[0]) addNode(libraryTypes[0].key);
                        if (e.key === "Escape") setMenu(null);
                      }}
                      placeholder="Tìm: agent, mcp, vector, queue…"
                      aria-label="Tìm loại node"
                      className="w-full rounded-lg border border-line px-3 py-1.5 text-sm outline-none focus:border-accent"
                    />
                    <p className="mt-1.5 px-1 text-[11px] text-ink-3">Bấm để thêm vào giữa màn hình, hoặc kéo thả vào canvas.</p>
                  </div>
                  <div className="overflow-y-auto p-1.5">
                    {NODE_CATEGORIES.map((c) => {
                      const items = libraryTypes.filter((t) => t.category === c.key);
                      if (items.length === 0) return null;
                      return (
                        <div key={c.key} className="mb-1">
                          <p className="px-2 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-3">{c.label}</p>
                          <div className="grid grid-cols-2 gap-0.5">
                            {items.map((t) => (
                              <button
                                key={t.key}
                                draggable
                                onDragStart={(e) => {
                                  e.dataTransfer.setData("application/cola-node", t.key);
                                  e.dataTransfer.effectAllowed = "move";
                                }}
                                onClick={() => addNode(t.key)}
                                title={t.hint}
                                className="flex cursor-grab items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[13px] hover:bg-hover active:cursor-grabbing"
                              >
                                <span
                                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[13px]"
                                  style={{ backgroundColor: `${t.color}1a`, color: t.color }}
                                >
                                  {t.icon}
                                </span>
                                <span className="truncate">{t.label}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                    {libraryTypes.length === 0 && <p className="px-2 py-6 text-center text-sm text-ink-3">Không có loại node này.</p>}
                  </div>
                </div>
              )}
            </div>
            <button onClick={() => setShowTemplates(true)} className={iconBtn} title="Mẫu kiến trúc AI agent">
              🧩 <span className="hidden md:inline">Mẫu</span>
            </button>
            <button onClick={() => setPalette("command")} className={iconBtn} title="Bảng lệnh (Ctrl+K)">
              ⌘ <span className="hidden md:inline">Lệnh</span>
            </button>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            <button onClick={undo} disabled={historySize.undo === 0} className={iconBtn} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác">
              ↶
            </button>
            <button onClick={redo} disabled={historySize.redo === 0} className={iconBtn} title="Làm lại (Ctrl+Shift+Z)" aria-label="Làm lại">
              ↷
            </button>
            <div className="relative">
              <button onClick={() => setMenu((m) => (m === "layout" ? null : "layout"))} className={iconBtn} title="Tự sắp xếp bố cục">
                ⊞ <span className="hidden md:inline">Sắp xếp</span>
              </button>
              {menu === "layout" && (
                <div className="absolute right-0 z-40 mt-1 w-56 rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-overlay)]">
                  <button onClick={() => autoLayout("LR")} className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover">
                    → Từ trái sang phải
                  </button>
                  <button onClick={() => autoLayout("TB")} className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover">
                    ↓ Từ trên xuống
                  </button>
                  <button
                    onClick={() => {
                      setSnap((v) => !v);
                      setMenu(null);
                    }}
                    className="block w-full rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                  >
                    {snap ? "✓ " : ""}Bám lưới 16px
                  </button>
                </div>
              )}
            </div>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            <button onClick={() => rf.zoomOut({ duration: 150 })} className={iconBtn} aria-label="Thu nhỏ" title="Thu nhỏ">
              −
            </button>
            <button onClick={() => rf.zoomTo(1, { duration: 150 })} className={cx(iconBtn, "w-14 font-mono text-xs tabular-nums")} title="Về 100%">
              {Math.round(zoom * 100)}%
            </button>
            <button onClick={() => rf.zoomIn({ duration: 150 })} className={iconBtn} aria-label="Phóng to" title="Phóng to">
              ＋
            </button>
            <button onClick={() => rf.fitView({ padding: 0.15, duration: 300 })} className={iconBtn} title="Vừa khung hình">
              ⤢
            </button>
            <span className="mx-1 h-4 w-px bg-line" aria-hidden="true" />
            <button onClick={toggleAllNotes} className={iconBtn} title={showAllNotes ? "Ẩn hết chú thích" : "Mở hết chú thích"}>
              ⓘ <span className="hidden xl:inline">{showAllNotes ? "Ẩn chú thích" : "Chú thích"}</span>
            </button>
            <button
              onClick={() => setTab("lint")}
              className={cx(iconBtn, lintErrors > 0 && "text-danger")}
              title="Kiểm tra kiến trúc"
            >
              🩺 <span className="hidden md:inline">Kiểm tra</span>
              {issues.length > 0 ? (
                <span className={cx("rounded-full px-1.5 text-[11px] font-semibold", lintErrors > 0 ? "bg-danger-soft text-danger" : "bg-hover text-ink-2")}>
                  {issues.length}
                </span>
              ) : null}
            </button>
            <div className="relative">
              <button onClick={() => setMenu((m) => (m === "export" ? null : "export"))} disabled={busy} className={cx(btnSecondary, "h-8 px-3")}>
                {busy ? "Đang xuất…" : "Xuất ▾"}
              </button>
              {menu === "export" && (
                <div className="absolute right-0 z-40 mt-1 w-72 rounded-xl border border-line bg-surface p-1 shadow-[var(--shadow-overlay)]">
                  <MenuItem onClick={() => void runExport("prompt")} title="✨ Sao chép prompt cho AI" hint="Markdown + Mermaid kèm yêu cầu review — dán vào Claude" />
                  <MenuItem onClick={() => void runExport("mermaid-copy")} title="Sao chép Mermaid" hint="Dán vào GitHub, Notion, Obsidian" />
                  <div className="my-1 h-px bg-line" />
                  <MenuItem onClick={() => void runExport("png")} title="Ảnh PNG" hint="Toàn bộ sơ đồ, nét cao" />
                  <MenuItem onClick={() => void runExport("pdf")} title="PDF" hint="Vừa 1 trang A4" />
                  <MenuItem onClick={() => void runExport("md")} title="Markdown (.md)" hint="Dàn ý thành phần + kết nối" />
                  <MenuItem onClick={() => void runExport("mermaid")} title="Mermaid (.mmd)" />
                  <MenuItem onClick={() => void runExport("json")} title="JSON (AI đọc được)" hint="Định dạng cola-thinking-diagram v2" />
                  <div className="my-1 h-px bg-line" />
                  <MenuItem
                    onClick={() => {
                      setMenu(null);
                      fileInput.current?.click();
                    }}
                    title="⇪ Nhập file JSON…"
                    hint="Chèn sơ đồ đã xuất vào canvas này"
                  />
                </div>
              )}
            </div>
          </div>
        </header>

        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onImportFile(f);
            e.target.value = "";
          }}
        />

        <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
          {/* ---------- Canvas ---------- */}
          <div
            ref={flowWrapper}
            className="relative min-h-[58dvh] flex-1 lg:min-h-0"
            onMouseDown={() => menu && setMenu(null)}
            onDoubleClick={(e) => {
              const target = e.target as Element;
              if (!target.classList.contains("react-flow__pane")) return;
              const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
              addNode("ghi-chu", { x: p.x - CARD_W / 2, y: p.y - CARD_H / 2 });
            }}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes("application/cola-node")) {
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
              }
            }}
            onDrop={(e) => {
              const type = e.dataTransfer.getData("application/cola-node");
              if (!type) return;
              e.preventDefault();
              const p = rf.screenToFlowPosition({ x: e.clientX, y: e.clientY });
              addNode(type, { x: p.x - CARD_W / 2, y: p.y - 20 });
            }}
          >
            <ReactFlow<ColaNode, ColaEdge>
              nodes={nodes}
              edges={edgesWithFan}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onBeforeDelete={onBeforeDelete}
              onNodeDragStart={takeSnapshot}
              onSelectionDragStart={takeSnapshot}
              onNodeDragStop={onNodeDragStop}
              onSelectionDragStop={(_event, dragged) => reparentDragged(dragged)}
              nodeTypes={nodeTypes}
              edgeTypes={edgeTypes}
              deleteKeyCode={["Backspace", "Delete"]}
              multiSelectionKeyCode={["Shift", "Meta", "Control"]}
              selectionOnDrag={!coarsePointer}
              panOnDrag={coarsePointer ? true : [1, 2]}
              panOnScroll={!coarsePointer}
              zoomOnDoubleClick={false}
              snapToGrid={snap}
              snapGrid={[16, 16]}
              connectionRadius={36}
              fitView
              fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
              minZoom={0.1}
              maxZoom={2.5}
              proOptions={{ hideAttribution: false }}
            >
              <Background variant={BackgroundVariant.Dots} gap={20} size={1.2} color="#d4d4d8" />
              <MiniMap<ColaNode>
                position="bottom-right"
                pannable
                zoomable
                nodeColor={(n) => (n.type === "group" ? "#6d5ef01a" : (n.data.color ?? getNodeType(n.data.nodeType).color))}
                nodeStrokeColor={(n) => (n.type === "group" ? "#6d5ef0" : "transparent")}
                nodeBorderRadius={6}
                maskColor="rgb(250 250 250 / 0.7)"
              />
            </ReactFlow>

            {nodes.length === 0 && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
                <div className="pointer-events-auto max-w-md rounded-2xl border border-line bg-surface/95 p-6 text-center shadow-[var(--shadow-overlay)]">
                  <p className="text-2xl" aria-hidden="true">🧠</p>
                  <h2 className="mt-2 text-base font-semibold">Bắt đầu phác thảo kiến trúc agent</h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-2">
                    Chọn một mẫu có sẵn, hoặc nhấp đúp vào canvas để ghi ý tưởng đầu tiên rồi bấm <Kbd>Tab</Kbd> để rẽ nhánh.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2">
                    <button onClick={() => setShowTemplates(true)} className={btnPrimary}>
                      🧩 Chọn mẫu kiến trúc
                    </button>
                    <button onClick={() => insertTemplate(TEMPLATES.find((t) => t.key === "brainstorm")!)} className={btnSecondary}>
                      💡 Bản đồ brainstorm
                    </button>
                  </div>
                </div>
              </div>
            )}

            <p className="pointer-events-none absolute bottom-2 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-surface/90 px-2.5 py-1 text-[11px] text-ink-2 md:block">
              Nhấp đúp: ý tưởng mới · <b>Tab</b> nhánh con · <b>Enter</b> cùng cấp · kéo vùng trống: chọn nhiều · chuột giữa/phải hoặc cuộn: di chuyển · <b>Ctrl K</b> lệnh · <b>?</b> phím tắt
            </p>

            {toast && (
              <div role="status" className="absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-sm text-white shadow-[var(--shadow-overlay)]">
                {toast}
              </div>
            )}
          </div>

          {/* ---------- Panel phải ---------- */}
          <Inspector
            tab={tab}
            onTab={setTab}
            nodes={nodes}
            edges={edges}
            selectedNodes={selectedNodes}
            selectedEdge={selectedEdge}
            issues={issues}
            onBeginEdit={takeSnapshot}
            updateNodeData={updateNodeData}
            updateEdgeData={updateEdgeData}
            onDelete={deleteSelected}
            onDuplicate={duplicate}
            onAddChild={addChild}
            onReverseEdge={() => {
              const e = selectedEdge;
              if (!e) return;
              takeSnapshot();
              setEdges((es) =>
                es.map((x) =>
                  x.id === e.id
                    ? {
                        ...x,
                        source: x.target,
                        target: x.source,
                        sourceHandle: (x.targetHandle ?? "left-target").replace("-target", "-source"),
                        targetHandle: (x.sourceHandle ?? "right-source").replace("-source", "-target"),
                      }
                    : x,
                ),
              );
            }}
            onGroup={groupSelection}
            onUngroup={ungroup}
            onAlign={align}
            onDistribute={distribute}
            onFocusNodes={focusNodes}
          />
        </div>

        {palette && (
          <CommandPalette
            key={palette}
            items={paletteItems}
            placeholder={palette === "type" ? "Đổi loại node đã chọn thành…" : "Gõ lệnh, loại node, tên node…"}
            onClose={() => setPalette(null)}
          />
        )}
        {showTemplates && <TemplateGallery onPick={insertTemplate} onClose={() => setShowTemplates(false)} />}
        {showShortcuts && <ShortcutsDialog onClose={() => setShowShortcuts(false)} />}
      </div>
    </EditorActionsContext.Provider>
  );
}

function MenuItem({ onClick, title, hint }: { onClick: () => void; title: string; hint?: string }) {
  return (
    <button onClick={onClick} className="block w-full rounded-lg px-2.5 py-1.5 text-left hover:bg-hover">
      <span className="block text-sm text-ink">{title}</span>
      {hint ? <span className="block text-xs text-ink-3">{hint}</span> : null}
    </button>
  );
}

const SHORTCUTS: [string, string][] = [
  ["Tab", "Thêm nhánh con (mindmap)"],
  ["Enter", "Thêm nhánh cùng cấp"],
  ["F2", "Sửa tên node đã chọn"],
  ["T", "Đổi loại node đã chọn"],
  ["Nhấp đúp canvas", "Thêm ý tưởng tại chỗ"],
  ["Ctrl K  ·  /", "Bảng lệnh: thêm node, đi tới node, chèn mẫu, xuất"],
  ["Ctrl Z", "Hoàn tác"],
  ["Ctrl ⇧ Z  ·  Ctrl Y", "Làm lại"],
  ["Ctrl C / X / V", "Sao chép / cắt / dán (dán được sang dự án khác)"],
  ["Ctrl D", "Nhân bản"],
  ["Ctrl A", "Chọn tất cả"],
  ["Ctrl G", "Gom node đã chọn vào vùng"],
  ["Ctrl ⇧ G", "Bỏ vùng / đưa node ra khỏi vùng"],
  ["Delete", "Xóa (xóa vùng thì giữ node bên trong)"],
  ["Ctrl S", "Lưu ngay"],
  ["Kéo vùng trống", "Chọn nhiều node"],
  ["Shift / Ctrl + bấm", "Chọn thêm"],
  ["Cuộn · chuột giữa/phải", "Di chuyển canvas"],
  ["Ctrl + cuộn", "Phóng to / thu nhỏ"],
  ["Esc", "Bỏ chọn, đóng menu"],
];

function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label="Phím tắt" className="w-full max-w-lg rounded-xl border border-line bg-surface p-5 shadow-[var(--shadow-overlay)]">
        <div className="flex items-center">
          <h2 className="text-base font-semibold">Phím tắt</h2>
          <button autoFocus onClick={onClose} className="ml-auto rounded-lg px-2 py-1 text-sm text-ink-2 hover:bg-hover" aria-label="Đóng">
            ✕
          </button>
        </div>
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {SHORTCUTS.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="whitespace-nowrap font-mono text-[12px] text-ink">{k}</dt>
              <dd className="text-ink-2">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs text-ink-3">Trên Mac dùng ⌘ thay cho Ctrl.</p>
      </div>
    </div>
  );
}

export default function CanvasEditor(props: {
  projectId: string;
  projectName: string;
  initialNodes: ColaNode[];
  initialEdges: ColaEdge[];
}) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}
