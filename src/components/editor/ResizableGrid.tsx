import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from "react";
import { useLanguage } from "@/components/LanguageProvider";
import { cn } from "@/lib/utils";
import {
  DEFAULT_WORKSPACE_SIZES,
  WORKSPACE_PANES,
  type WorkspacePane,
  type WorkspaceSizeGroup,
  type WorkspaceSizes,
  type WorkspaceTrack,
  type WorkspaceView,
} from "@/lib/workspace-view";

const MIN_WIDTHS = { input: 176, rules: 192, output: 224 };
// Leave space for the controls above the scrollable rules and report content.
const MIN_HEIGHTS = { input: 144, rules: 240, output: 304 };
const DEFAULT_ROW_HEIGHT_REM = 21;
const KEYBOARD_STEP = 24;
const HANDLE_HOVER_DELAY = 200;

type Axis = "x" | "y";
type Track = { id: WorkspaceTrack; panes: WorkspacePane[] };
type Split = {
  group: WorkspaceSizeGroup;
  axis: Axis;
  tracks: Track[];
  before: Track;
  after: Track;
  anchor: WorkspacePane;
  className?: string;
};
type Drag = {
  handle: HTMLDivElement;
  pointerId: number;
  origin: number;
  lengths: number[];
};
type HandleHover = {
  handle: HTMLDivElement;
  timeout?: number;
};

function trackWeight(sizes: WorkspaceSizes, group: WorkspaceSizeGroup, track: WorkspaceTrack) {
  return sizes[group]?.[track] ?? DEFAULT_WORKSPACE_SIZES[group][track] ?? 1;
}

function trackMinimum(track: Track, axis: Axis) {
  const minimums = axis === "x" ? MIN_WIDTHS : MIN_HEIGHTS;
  return Math.max(...track.panes.map((pane) => minimums[pane]));
}

function gridTemplate(sizes: WorkspaceSizes, group: WorkspaceSizeGroup, tracks: Track[], axis: Axis) {
  const weights = tracks.map(({ id }) => trackWeight(sizes, group, id));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  return tracks.map((track, i) => `minmax(${trackMinimum(track, axis)}px, ${(weights[i] / total) * tracks.length}fr)`).join(" ");
}

function gridHeight(rows: number) {
  return `${rows * DEFAULT_ROW_HEIGHT_REM + Math.max(0, rows - 1) * 0.75}rem`;
}

function makeSplits(group: WorkspaceSizeGroup, axis: Axis, tracks: Track[], className?: string): Split[] {
  return tracks.slice(1).map((after, index) => ({
    group, axis, tracks, before: tracks[index], after, anchor: after.panes[0], className,
  }));
}

function moveSplit(sizes: WorkspaceSizes, split: Split, lengths: number[], offset: number): WorkspaceSizes {
  const { tracks, group, axis, before, after } = split;
  const index = tracks.indexOf(before);
  const delta = Math.min(
    lengths[index + 1] - trackMinimum(after, axis),
    Math.max(trackMinimum(before, axis) - lengths[index], offset),
  );
  if (delta === 0) return sizes;

  // Use the rendered sizes so the other cards stay put even when a track was at its minimum.
  const totalLength = lengths.reduce((total, length) => total + length, 0);
  const totalWeight = tracks.reduce((total, track) => total + trackWeight(sizes, group, track.id), 0);
  const weights = { ...sizes[group] };

  tracks.forEach((track, i) => {
    const change = track === before ? delta : track === after ? -delta : 0;
    weights[track.id] = (lengths[i] + change) / totalLength * totalWeight;
  });

  return { ...sizes, [group]: weights };
}

function paneId(pane: WorkspacePane) {
  return `workspace-pane-${pane}`;
}

type ResizableGridProps = {
  view: WorkspaceView;
  onSizesChange: (sizes: WorkspaceSizes) => void;
  content: Record<WorkspacePane, ReactNode>;
};

export function ResizableGrid({ view, onSizesChange, content }: ResizableGridProps) {
  const { common, messages, locale } = useLanguage();
  const paneElements = useRef<Partial<Record<WorkspacePane, HTMLDivElement | null>>>({});
  const drag = useRef<Drag | null>(null);
  const hover = useRef<HandleHover | null>(null);
  const [dragSizes, setDragSizes] = useState<WorkspaceSizes | null>(null);

  const cancelDrag = useCallback(() => {
    const active = drag.current;
    if (!active) return;

    drag.current = null;
    setDragSizes(null);
    if (active.handle.hasPointerCapture(active.pointerId)) active.handle.releasePointerCapture(active.pointerId);
  }, []);

  const clearHandleHover = useCallback(() => {
    const active = hover.current;
    if (!active) return;

    window.clearTimeout(active.timeout);
    delete active.handle.dataset.resizeReady;
    hover.current = null;
  }, []);

  useEffect(() => {
    function cancelInteraction() {
      cancelDrag();
      clearHandleHover();
    }

    window.addEventListener("blur", cancelInteraction);
    window.addEventListener("resize", cancelInteraction);
    return () => {
      window.removeEventListener("blur", cancelInteraction);
      window.removeEventListener("resize", cancelInteraction);
      cancelDrag();
    };
  }, [cancelDrag, clearHandleHover, view]);

  useEffect(() => clearHandleHover, [clearHandleHover, view.layout, view.panes, view.showIntro]);

  function showHandle(event: PointerEvent<HTMLDivElement>, delay = HANDLE_HOVER_DELAY) {
    if (event.pointerType !== "mouse") return;

    clearHandleHover();
    const handle = event.currentTarget;
    if (delay === 0) {
      handle.dataset.resizeReady = "";
      hover.current = { handle };
    } else {
      const timeout = window.setTimeout(() => { handle.dataset.resizeReady = ""; }, delay);
      hover.current = { handle, timeout };
    }
  }

  const listFormat = new Intl.ListFormat(locale);
  const trackLabel = (track: Track) => listFormat.format(track.panes.map((pane) => messages.panes[pane]));

  const tracks = WORKSPACE_PANES.filter((pane) => view.panes[pane]).map((pane) => ({ id: pane, panes: [pane] }));
  const leftTracks = tracks.filter((track) => track.id !== "output");
  const layout = view.layout === "output" && (!view.panes.output || leftTracks.length === 0) ? "columns" : view.layout;
  const outputColumns: Track[] = [{ id: "left", panes: leftTracks.map(({ id }) => id) }, { id: "output", panes: ["output"] }];
  const sizes = dragSizes ?? view.sizes;
  const rows = gridTemplate(sizes, "rows", tracks, "y");
  const style = {
    "--workspace-rows": rows || "none",
    "--workspace-height": gridHeight(tracks.length),
    "--workspace-desktop-columns": layout === "output"
      ? gridTemplate(sizes, "outputColumns", outputColumns, "x")
      : layout === "columns" ? gridTemplate(sizes, "columns", tracks, "x") || "none" : "minmax(0, 1fr)",
    "--workspace-desktop-rows": layout === "output"
      ? gridTemplate(sizes, "outputRows", leftTracks, "y")
      : layout === "columns" ? "minmax(0, 1fr)" : rows || "none",
    "--workspace-desktop-height": layout === "output"
      ? leftTracks.length === 2 ? "33.75rem" : "18rem"
      : gridHeight(layout === "rows" ? tracks.length : 1),
  } as CSSProperties;

  const splits = makeSplits("rows", "y", tracks, layout === "rows" ? undefined : "md:hidden");
  if (layout === "columns") splits.push(...makeSplits("columns", "x", tracks, "max-md:hidden"));
  if (layout === "output") {
    splits.push(...makeSplits("outputColumns", "x", outputColumns, "max-md:hidden"));
    splits.push(...makeSplits("outputRows", "y", leftTracks, "max-md:hidden"));
  }

  function measureTracks(split: Split) {
    const dimension = split.axis === "x" ? "width" : "height";
    return split.tracks.map(({ panes }) => paneElements.current[panes[0]]?.getBoundingClientRect()[dimension] ?? 0);
  }

  function pointerPosition(event: PointerEvent<HTMLDivElement>, split: Split) {
    return split.axis === "x" ? event.clientX : event.clientY;
  }

  function startDrag(event: PointerEvent<HTMLDivElement>, split: Split) {
    if (event.button !== 0 || drag.current) return;

    const lengths = measureTracks(split);
    if (lengths.some((length) => length === 0)) return;

    const handle = event.currentTarget;
    handle.setPointerCapture(event.pointerId);
    drag.current = { handle, pointerId: event.pointerId, origin: pointerPosition(event, split), lengths };
    showHandle(event, 0);
  }

  function updateDrag(event: PointerEvent<HTMLDivElement>, split: Split, commit: boolean) {
    const active = drag.current;
    if (active?.pointerId !== event.pointerId) return;

    const nextSizes = moveSplit(view.sizes, split, active.lengths, pointerPosition(event, split) - active.origin);
    if (commit) {
      cancelDrag();
      if (nextSizes !== view.sizes) onSizesChange(nextSizes);
    } else {
      setDragSizes(nextSizes);
    }
  }

  function resizeWithKeyboard(event: KeyboardEvent<HTMLDivElement>, split: Split) {
    if (drag.current) {
      if (event.key === "Escape") cancelDrag();
      return;
    }

    const [backward, forward] = split.axis === "x" ? ["ArrowLeft", "ArrowRight"] : ["ArrowUp", "ArrowDown"];
    const offsets: Record<string, number | undefined> = {
      [backward]: -KEYBOARD_STEP,
      [forward]: KEYBOARD_STEP,
      Home: -Infinity,
      End: Infinity,
    };
    const offset = offsets[event.key];
    if (offset === undefined) return;

    const lengths = measureTracks(split);
    if (lengths.some((length) => length === 0)) return;

    event.preventDefault();
    const nextSizes = moveSplit(view.sizes, split, lengths, offset);
    if (nextSizes !== view.sizes) onSizesChange(nextSizes);
  }

  return (
    <div
      className={cn(
        "min-h-(--workspace-height) flex-1 grid-cols-1 grid-rows-(--workspace-rows) gap-3",
        "md:min-h-(--workspace-desktop-height) md:grid-cols-(--workspace-desktop-columns) md:grid-rows-(--workspace-desktop-rows)",
        tracks.length > 0 ? "grid" : "hidden",
      )}
      style={style}
    >
      {WORKSPACE_PANES.map((pane) => (
        <div
          key={pane}
          id={paneId(pane)}
          ref={(element) => { paneElements.current[pane] = element; }}
          hidden={!view.panes[pane]}
          className={cn("relative min-h-0 min-w-0", pane === "output" && layout === "output" && "md:col-start-2 md:row-span-full")}
        >
          {content[pane]}

          {splits.filter(({ anchor }) => anchor === pane).map((split) => {
            const { axis, before, after, group } = split;
            const isColumn = axis === "x";
            const label = common.resize(isColumn, trackLabel(before), trackLabel(after));
            const beforeWeight = trackWeight(sizes, group, before.id);
            const position = Math.round(100 * beforeWeight / (beforeWeight + trackWeight(sizes, group, after.id)));

            return (
              <div
                key={group}
                role="separator"
                tabIndex={0}
                title={label}
                aria-label={label}
                aria-orientation={isColumn ? "vertical" : "horizontal"}
                aria-controls={[...before.panes, ...after.panes].map(paneId).join(" ")}
                aria-valuenow={position}
                onPointerEnter={(event) => showHandle(event)}
                onPointerLeave={(event) => { if (hover.current?.handle === event.currentTarget) clearHandleHover(); }}
                onPointerDown={(event) => startDrag(event, split)}
                onPointerMove={(event) => updateDrag(event, split, false)}
                onPointerUp={(event) => updateDrag(event, split, true)}
                onPointerCancel={(event) => { if (drag.current?.pointerId === event.pointerId) cancelDrag(); }}
                onLostPointerCapture={(event) => { if (drag.current?.pointerId === event.pointerId) cancelDrag(); }}
                onKeyDown={(event) => resizeWithKeyboard(event, split)}
                className={cn(
                  "group absolute z-10 grid touch-none place-items-center rounded-sm outline-none select-none",
                  isColumn
                    ? "inset-y-0 right-full w-3 data-[resize-ready]:cursor-col-resize"
                    : "inset-x-0 bottom-full h-3 data-[resize-ready]:cursor-row-resize",
                  split.className,
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none rounded-full bg-muted-foreground/45 opacity-0 group-data-[resize-ready]:opacity-100 group-focus-visible:opacity-100",
                    isColumn ? "h-8 w-1" : "h-1 w-8",
                  )}
                />
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
