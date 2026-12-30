"use client";

import { IconHorse, IconFocus2, IconMinus, IconPlus, IconWorld } from "@tabler/icons-react";
import Image from "next/image";
import {
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useImperativeHandle,
  useMemo,
  type Ref,
  useRef,
  useState,
} from "react";

import { Button } from "@/components/ui/button";

import { MapTiles } from "./MapTiles";
import { islands } from "../data/islands";
import { kindColors, type MapLocation, traderLabel } from "../data/traders";
import { type MapPoint, roadEdges } from "../lib/routing";

const MAP_WIDTH = 4000;
const MAP_HEIGHT = 4200;
/** The mainland fills the viewport at zoom 1. The Great Ocean extends south and east of it. */
const MAINLAND_WIDTH = 2500;
const MAINLAND_HEIGHT = 2168;

const MAX_ZOOM = 64;

export type RouteOverlay = {
  /** One polyline per leg so each leg can be drawn and labelled separately. */
  legs: MapPoint[][];
  color: string;
  /** Trader ids at each stop, used for numbered markers. */
  stops: string[];
};

type View = { x: number; y: number; zoom: number };

export type MapHandle = { focusOn(point: MapPoint): void; fitRoute(points: MapPoint[]): void };
type MapViewProps = {
  traders: MapLocation[];
  selectedId: string | null;
  highlightedIds: Set<string>;
  dataIds: Set<string>;
  showRoadNetwork: boolean;
  activeLeg: number | null;
  route: RouteOverlay | null;
  onSelect: (traderId: string) => void;
  ref: Ref<MapHandle>;
  /** Extra controls rendered over the map's top-left corner. */
  children?: ReactNode;
};

const markerSize = (trader: MapLocation) => {
  switch (trader.kind) {
    case "wagon":
      return 23;
    case "royal":
      return 18;
    case "center":
    case "specialist":
    case "manager":
    case "island":
      return 14;
    default:
      return 9;
  }
};

export const MapView = ({
  traders,
  selectedId,
  highlightedIds,
  dataIds,
  showRoadNetwork,
  activeLeg,
  route,
  onSelect,
  ref,
  children,
}: MapViewProps) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  const [rawView, setView] = useState<View | null>(null);
  const drag = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    viewX: number;
    viewY: number;
    moved: boolean;
  } | null>(null);

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      setViewport({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const baseScale =
    viewport.width && viewport.height
      ? Math.min(viewport.width / MAINLAND_WIDTH, viewport.height / MAINLAND_HEIGHT)
      : 0.3;
  const minZoom =
    viewport.width && viewport.height
      ? Math.min(viewport.width / MAP_WIDTH, viewport.height / MAP_HEIGHT) / baseScale
      : 0.5;

  const clampView = useCallback(
    (next: View): View => {
      const zoom = Math.min(MAX_ZOOM, Math.max(minZoom, next.zoom));
      const nextScale = baseScale * zoom;
      const width = MAP_WIDTH * nextScale;
      const height = MAP_HEIGHT * nextScale;
      // Keep at least a third of the viewport covered by the map.
      const clampAxis = (offset: number, size: number, viewportSize: number) => {
        if (size <= viewportSize) {
          return (viewportSize - size) / 2;
        }
        return Math.min(viewportSize / 3, Math.max(viewportSize - size - viewportSize / 3, offset));
      };
      return {
        zoom,
        x: clampAxis(next.x, width, viewport.width),
        y: clampAxis(next.y, height, viewport.height),
      };
    },
    [baseScale, minZoom, viewport.height, viewport.width],
  );
  const mainlandView = useMemo<View>(
    () => ({
      zoom: 1,
      x: (viewport.width - MAINLAND_WIDTH * baseScale) / 2,
      y: (viewport.height - MAINLAND_HEIGHT * baseScale) / 2,
    }),
    [baseScale, viewport.height, viewport.width],
  );

  const view = clampView(rawView ?? mainlandView);
  const scale = baseScale * view.zoom;
  useImperativeHandle(
    ref,
    () => ({
      fitRoute(points) {
        if (!points.length) return;
        const xs = points.map((p) => p[0]),
          ys = points.map((p) => p[1]);
        const left = Math.min(...xs),
          right = Math.max(...xs),
          top = Math.min(...ys),
          bottom = Math.max(...ys);
        const padding = Math.min(220, viewport.height / 3);
        const zoom = Math.max(
          1,
          Math.min(
            MAX_ZOOM,
            (viewport.width - 80) / Math.max(1, right - left) / baseScale,
            (viewport.height - padding - 80) / Math.max(1, bottom - top) / baseScale,
          ),
        );
        setView(
          clampView({
            zoom,
            x: (viewport.width - (left + right) * baseScale * zoom) / 2,
            y: (viewport.height + padding - (top + bottom) * baseScale * zoom) / 2,
          }),
        );
      },
      focusOn([x, y]) {
        const zoom = Math.max(view.zoom, 2.5);
        setView(
          clampView({
            zoom,
            x: viewport.width / 2 - x * baseScale * zoom,
            y: viewport.height / 2 - y * baseScale * zoom,
          }),
        );
      },
    }),
    [baseScale, clampView, view.zoom, viewport],
  );

  const zoomAt = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const element = viewportRef.current;
      if (!element) {
        return;
      }
      const rect = element.getBoundingClientRect();
      const anchorX = (clientX ?? rect.left + rect.width / 2) - rect.left;
      const anchorY = (clientY ?? rect.top + rect.height / 2) - rect.top;

      setView((previous) => {
        const current = clampView(previous ?? mainlandView);
        const zoom = Math.min(MAX_ZOOM, Math.max(minZoom, current.zoom * factor));
        const ratio = zoom / current.zoom;
        return clampView({
          zoom,
          x: anchorX - (anchorX - current.x) * ratio,
          y: anchorY - (anchorY - current.y) * ratio,
        });
      });
    },
    [clampView, mainlandView, minZoom],
  );

  useEffect(() => {
    const element = viewportRef.current;
    if (!element) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      zoomAt(Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoomAt]);

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      viewX: view.x,
      viewY: view.y,
      moved: false,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = drag.current;
    if (!state || state.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.moved && Math.hypot(dx, dy) > 4) {
      state.moved = true;
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    if (state.moved) {
      setView(clampView({ zoom: view.zoom, x: state.viewX + dx, y: state.viewY + dy }));
    }
  };

  const onPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag.current?.pointerId === event.pointerId) {
      if (drag.current.moved) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
      // Leave `moved` readable by the click handler that fires right after pointerup.
      setTimeout(() => {
        drag.current = null;
      }, 0);
    }
  };

  const wasDrag = () => drag.current?.moved === true;

  const stopIndex = new Map<string, number[]>();
  route?.stops.forEach((id, index) => stopIndex.set(id, [...(stopIndex.get(id) ?? []), index + 1]));

  // Draw stalls first so larger markers sit on top.
  const ordered = [...traders].sort((left, right) => markerSize(left) - markerSize(right));
  const inverse = 1 / scale;

  return (
    <div
      ref={viewportRef}
      className="relative h-full w-full touch-none overflow-hidden select-none"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: MAP_WIDTH,
          height: MAP_HEIGHT,
          transform: `translate(${view.x}px, ${view.y}px) scale(${scale})`,
        }}
      >
        <Image
          src="/pywel-ocean-map.webp"
          alt="Map of Pywel and the Great Ocean with trading locations"
          width={MAP_WIDTH}
          height={MAP_HEIGHT}
          priority
          unoptimized
          draggable={false}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />
        <MapTiles x={view.x} y={view.y} scale={scale} {...viewport} />
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
        >
          {showRoadNetwork
            ? roadEdges.map((edge) => (
                <polyline
                  key={`${edge.a}-${edge.b}`}
                  points={edge.points.map(([x, y]) => `${x},${y}`).join(" ")}
                  fill="none"
                  stroke={edge.offRoad / Math.max(edge.length, 1) > 0.35 ? "#b45309" : "#78716c"}
                  strokeOpacity={0.55}
                  strokeWidth={1.5}
                  strokeDasharray={
                    edge.offRoad / Math.max(edge.length, 1) > 0.35 ? "4 3" : undefined
                  }
                  vectorEffect="non-scaling-stroke"
                />
              ))
            : null}
          {route
            ? route.legs.map((leg, index) => (
                <g key={index} opacity={activeLeg === null || index === activeLeg ? 1 : 0.23}>
                  <polyline
                    points={leg.map(([x, y]) => `${x},${y}`).join(" ")}
                    fill="none"
                    stroke="#fff"
                    strokeOpacity={0.85}
                    strokeWidth={6 / scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                  <polyline
                    points={leg.map(([x, y]) => `${x},${y}`).join(" ")}
                    fill="none"
                    stroke={index === activeLeg ? "#be3315" : route.color}
                    strokeWidth={(index === activeLeg ? 5 : 3) / scale}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </g>
              ))
            : null}
        </svg>
        {/* Closer in, the labels drawn on the map itself become readable. */}
        {scale < 0.7 &&
          islands.map(({ name, position: [x, y] }) => (
            <span
              key={name}
              aria-hidden
              className="pointer-events-none absolute font-heading text-[11px] font-semibold whitespace-nowrap text-white [text-shadow:0_0_3px_#17323d,0_0_3px_#17323d,0_1px_2px_#17323d]"
              style={{
                left: x,
                top: y,
                transform: `translate(-50%, -50%) scale(${inverse}) translateY(-18px)`,
              }}
            >
              {name}
            </span>
          ))}
        {ordered.map((trader) => {
          const size = markerSize(trader);
          const selected = trader.id === selectedId;
          const highlighted = highlightedIds.has(trader.id);
          const hasData = dataIds.has(trader.id);
          const stops = stopIndex.get(trader.id);

          return (
            <button
              key={trader.id}
              type="button"
              title={
                trader.kind === "wagon"
                  ? `Start at ${trader.place} · ${trader.npc}`
                  : `${traderLabel(trader)} (${trader.region})`
              }
              aria-label={traderLabel(trader)}
              onClick={() => {
                if (!wasDrag()) {
                  onSelect(trader.id);
                }
              }}
              className="absolute flex items-center justify-center rounded-full border-2 border-white shadow-[0_1px_3px_rgba(0,0,0,0.45)] transition-[box-shadow] hover:z-30 focus-visible:z-30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black"
              style={{
                left: trader.position[0],
                top: trader.position[1],
                width: size,
                height: size,
                background: kindColors[trader.kind],
                opacity:
                  trader.kind === "stall" && !highlighted && !selected && !stops && !hasData
                    ? 0.75
                    : 1,
                transform: `translate(-50%, -50%) scale(${inverse})`,
                zIndex: selected ? 40 : stops ? 35 : highlighted ? 25 : size,
                boxShadow: selected
                  ? "0 0 0 3px #111827, 0 0 0 6px #fbbf24"
                  : highlighted
                    ? "0 0 0 3px #fbbf24"
                    : undefined,
              }}
            >
              {trader.kind === "wagon" && <IconHorse className="size-4 text-white" aria-hidden />}
              {hasData ? (
                <span className="absolute -top-1 -right-1 size-2 rounded-full border border-white bg-emerald-500" />
              ) : null}
              {stops ? (
                <span className="absolute -top-5 left-1/2 -translate-x-1/2 rounded-sm bg-stone-900 px-1 text-[10px] leading-4 font-semibold whitespace-nowrap text-white">
                  {stops.join(", ")}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="pointer-events-none absolute inset-x-3 top-3 z-50 flex items-start gap-2">
        <div className="pointer-events-auto max-w-full">{children}</div>
      </div>

      {scale >= 1.8 && (
        <a
          href="https://mapgenie.io/crimson-desert/maps/pywel"
          target="_blank"
          rel="noreferrer"
          className="absolute bottom-1 left-1/2 z-50 -translate-x-1/2 bg-background/85 px-2 py-0.5 text-[10px] hover:underline"
        >
          Map tiles © MapGenie
        </a>
      )}
      <div className="absolute bottom-4 right-4 z-50 flex flex-col gap-1">
        <Button variant="outline" size="icon" onClick={() => zoomAt(1.5)} aria-label="Zoom in">
          <IconPlus />
        </Button>
        <Button variant="outline" size="icon" onClick={() => zoomAt(1 / 1.5)} aria-label="Zoom out">
          <IconMinus />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setView(null)}
          aria-label="Show mainland"
          title="Show mainland"
        >
          <IconFocus2 />
        </Button>
        <Button
          variant="outline"
          size="icon"
          onClick={() => setView(clampView({ x: 0, y: 0, zoom: minZoom }))}
          aria-label="Show mainland and Great Ocean"
          title="Show mainland and Great Ocean"
        >
          <IconWorld />
        </Button>
      </div>
    </div>
  );
};
