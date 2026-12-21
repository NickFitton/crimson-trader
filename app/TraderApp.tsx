"use client";

import { IconSearch } from "@tabler/icons-react";
import { useEffect, useRef, useMemo, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import { KindDot } from "./components/common";
import { SaveImport } from "./components/SaveImport";
import { GoodsPanel } from "./components/GoodsPanel";
import {
  MAP_HEIGHT,
  MAP_WIDTH,
  MapView,
  type MapHandle,
  type RouteOverlay,
} from "./components/MapView";
import { PlanPanel } from "./components/PlanPanel";
import { RoutePanel } from "./components/RoutePanel";
import { GoodsDatalist, TraderPanel } from "./components/TraderPanel";
import type { StoredGoods } from "./data/orders";
import {
  DEFAULT_START_ID,
  kindLabels,
  type MapLocation,
  locationsOnMap,
  locationById,
  isWagonMaster,
  traderById,
  traderLabel,
  traders,
} from "./data/traders";
import {
  asGoodsKey,
  findOpportunities,
  planRuns,
  type RunOptions,
  type PlannedRun,
  type PlannerSettings,
  type TradesByTrader,
} from "./lib/planner";
import { getItineraryRoute } from "./lib/routing";
import {
  createEmptyStoredGoods,
  loadSettings,
  loadTrades,
  loadSnapshot,
  saveSnapshot,
  type PriceSnapshot,
  saveSettings,
  saveTrades,
  DEFAULT_WAGON_SPEED,
  loadWagonSpeed,
  saveWagonSpeed,
} from "./lib/storage";

type Tab = "plan" | "trader" | "goods" | "route";

const DEFAULT_SETTINGS: PlannerSettings = {
  startId: DEFAULT_START_ID,
  wagonSlots: 12,
  maxStops: 5,
  objective: "profit",
  budget: 0,
  maxMinutes: 0,
  useEstimates: true,
  includeHighValue: false,
};

const LEGEND_KINDS: MapLocation["kind"][] = [
  "wagon",
  "royal",
  "center",
  "specialist",
  "manager",
  "stall",
];

/** The island posts sit far outside the mainland map image; they are listed but not drawn. */
const isOnMap = (trader: { position: [number, number] }) =>
  trader.position[0] >= 0 &&
  trader.position[0] <= MAP_WIDTH &&
  trader.position[1] >= 0 &&
  trader.position[1] <= MAP_HEIGHT;

const subscribe = () => () => {};

export default function TraderApp() {
  // Match the server HTML during hydration, then initialize once from browser storage.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return <Planner key={ready ? "saved" : "public"} ready={ready} />;
}

function Planner({ ready }: { ready: boolean }) {
  const [manual, setManual] = useState<TradesByTrader>(() => (ready ? loadTrades() : {}));
  const [snapshot, setSnapshot] = useState(() => (ready ? loadSnapshot() : null));
  const trades = snapshot?.trades ?? manual;
  function applySnapshot(next: PriceSnapshot | null) {
    saveSnapshot(next);
    setSnapshot(next);
  }
  const [speedKmh, setSpeedKmh] = useState(() => (ready ? loadWagonSpeed() : DEFAULT_WAGON_SPEED));
  const [settings, setSettings] = useState<PlannerSettings>(() =>
    ready ? loadSettings(DEFAULT_SETTINGS) : DEFAULT_SETTINGS,
  );
  const [tab, setTab] = useState<Tab>("plan");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [routeStops, setRouteStops] = useState<string[]>([]);
  const [focusedGood, setFocusedGood] = useState<string | null>(null);
  const [showStalls, setShowStalls] = useState(true);
  const [showRoads, setShowRoads] = useState(false);
  const [search, setSearch] = useState("");
  const map = useRef<MapHandle>(null);
  const { isMobile, setOpenMobile } = useSidebar();

  const updateSettings = (next: PlannerSettings) => {
    if (next.startId !== settings.startId && tab !== "route") setRouteStops([]);
    setSettings(next);
    saveSettings(next);
  };

  const updateTrader = (traderId: string, next: StoredGoods) => {
    if (snapshot) {
      applySnapshot({ ...snapshot, trades: { ...trades, [traderId]: next } });
      return;
    }
    saveTrades(traderId, next);
    setManual((current) => ({ ...current, [traderId]: next }));
  };

  const opportunities = useMemo(
    () => findOpportunities(trades, settings, speedKmh),
    [trades, settings, speedKmh],
  );
  const request = useMemo(
    () => [trades, settings, speedKmh] as const,
    [trades, settings, speedKmh],
  );
  const [result, setResult] = useState<{ request: typeof request; run: RunOptions | null }>();
  const [choice, setChoice] = useState<keyof RunOptions>(settings.objective);
  const [leg, setLeg] = useState<number | null>(null);
  const [journey, setJourney] = useState<{ run: PlannedRun; speed: number; done: number[] } | null>(
    null,
  );
  const options = result?.request === request ? result.run : undefined;
  const run = journey?.run ?? (options && options[choice]);

  useEffect(() => {
    if (!ready) return;
    // Keep planning available if a browser policy blocks the worker script.
    const fallback = () => setResult({ request, run: planRuns(...request) });
    let worker: Worker;
    try {
      worker = new Worker(new URL("./lib/planner.worker.ts", import.meta.url));
    } catch {
      fallback();
      return;
    }
    worker.onerror = () => {
      worker.terminate();
      fallback();
    };
    worker.onmessage = ({ data }: MessageEvent<RunOptions | null>) => {
      setResult({ request, run: data });
      worker.terminate();
    };
    worker.postMessage(request);
    return () => worker.terminate();
  }, [ready, request]);

  const dataIds = useMemo(
    () =>
      new Set(
        Object.entries(trades)
          .filter(([, goods]) => goods.buying.length > 0 || goods.selling.length > 0)
          .map(([id]) => id),
      ),
    [trades],
  );

  const highlightedIds = useMemo(() => {
    if (!focusedGood) {
      return new Set<string>();
    }
    return new Set(
      traders
        .filter(
          (trader) =>
            trader.campGoods.includes(focusedGood) ||
            trader.sells.some((line) => line.good === focusedGood) ||
            trader.buys.some((line) => line.good === focusedGood) ||
            trader.royalRequests.some((line) => line.good === focusedGood) ||
            (trades[trader.id] &&
              [...trades[trader.id].buying, ...trades[trader.id].selling].some(
                (entry) => asGoodsKey(entry.good) === focusedGood,
              )),
        )
        .map((trader) => trader.id),
    );
  }, [focusedGood, trades]);

  const routeOverlay: RouteOverlay | null = useMemo(() => {
    if (tab === "route" && routeStops.length) {
      const stops = [settings.startId, ...routeStops];
      const { legs } = getItineraryRoute(stops);
      return legs.length === routeStops.length
        ? { legs: legs.map((leg) => leg.points), color: "#1d4ed8", stops }
        : null;
    }
    if (run && (tab === "plan" || tab === "trader")) {
      const itinerary = getItineraryRoute(run.stops);
      return { legs: itinerary.legs.map((leg) => leg.points), color: "#b45309", stops: run.stops };
    }
    return null;
  }, [run, tab, routeStops, settings.startId]);

  const visibleTraders = useMemo(() => {
    const query = search.trim().toLowerCase();
    return locationsOnMap.filter((trader) => {
      if (!isOnMap(trader)) {
        return false;
      }
      if (routeOverlay?.stops.includes(trader.id) && !query) return true;
      if (
        !showStalls &&
        trader.kind === "stall" &&
        trader.id !== selectedId &&
        (snapshot || !dataIds.has(trader.id))
      ) {
        return false;
      }
      if (!query) {
        return true;
      }
      return `${trader.name} ${trader.place} ${trader.npc ?? ""} ${trader.region}`
        .toLowerCase()
        .includes(query);
    });
  }, [snapshot, dataIds, search, selectedId, showStalls, routeOverlay]);

  const selectTrader = (traderId: string, pan = false) => {
    setLeg(null);
    if (isWagonMaster(traderId)) {
      updateSettings({ ...settings, startId: traderId });
      setSelectedId(null);
      if (tab !== "route") setTab("plan");
      else if (routeStops.length) displayRoute(traderId, routeStops);
      if (isMobile) setOpenMobile(true);
      if (pan && !(tab === "route" && routeStops.length))
        map.current?.focusOn(locationById.get(traderId)!.position);
      return;
    }
    setSelectedId(traderId);
    setTab("trader");
    if (isMobile) {
      setOpenMobile(true);
    }
    const trader = traderById.get(traderId);
    if (pan && trader && isOnMap(trader)) {
      map.current?.focusOn(trader.position);
    }
  };

  const selectAndPan = (traderId: string) => selectTrader(traderId, true);

  const displayRoute = (startId: string, stops: string[]) => {
    const { legs } = getItineraryRoute([startId, ...stops]);
    if (legs.length && legs.length === stops.length)
      map.current?.fitRoute(legs.flatMap((leg) => leg.points));
    setSearch("");
    setRouteStops(stops);
    setTab("route");
  };
  const showRoute = (from: string, to: string) =>
    displayRoute(settings.startId, from === settings.startId ? [to] : [from, to]);

  const selected = selectedId ? traderById.get(selectedId) : undefined;
  const searchMatches = search.trim()
    ? locationsOnMap
        .filter((t) =>
          [t.name, t.place, t.npc, t.region]
            .join(" ")
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
        )
        .slice(0, 8)
    : [];

  const travelControls = (
    <div className="grid grid-cols-2 gap-x-3 gap-y-1 border-b px-1 pb-2">
      <label htmlFor="wagon-speed" className="text-xs font-medium">
        Average wagon speed
      </label>
      <label htmlFor="max-minutes" className="text-xs font-medium">
        Max travel time
      </label>
      <div className="flex items-center gap-2 text-xs">
        <Input
          id="wagon-speed"
          type="number"
          min={1}
          step="any"
          className="min-w-0 tabular-nums"
          defaultValue={speedKmh}
          onChange={(e) => {
            const speed = e.currentTarget.valueAsNumber;
            if (!e.currentTarget.validity.valid || !Number.isFinite(speed)) return;
            setSpeedKmh(speed);
            saveWagonSpeed(speed);
          }}
          onBlur={(e) => {
            e.currentTarget.value = String(speedKmh);
          }}
        />
        km/h
      </div>
      <div className="flex items-center gap-2 text-xs">
        <Input
          id="max-minutes"
          type="number"
          min={0}
          step={1}
          placeholder="No limit"
          value={settings.maxMinutes || ""}
          onChange={(e) =>
            updateSettings({
              ...settings,
              maxMinutes: Math.max(0, Math.floor(e.currentTarget.valueAsNumber || 0)),
            })
          }
        />
        min
      </div>
      <p className="col-span-2 text-[11px] text-muted-foreground">
        Real-world driving time from the Wagon Master, excluding stops. Clear for no limit.
      </p>
    </div>
  );
  return (
    <>
      <GoodsDatalist />
      <div className="h-full min-w-0 flex-1 overflow-hidden bg-[#c9ccc4]">
        <MapView
          traders={visibleTraders}
          selectedId={
            tab === "plan" && journey
              ? journey.run.stops[0]
              : tab === "plan" || tab === "route"
                ? settings.startId
                : selectedId
          }
          highlightedIds={highlightedIds}
          dataIds={dataIds}
          showRoadNetwork={showRoads}
          route={routeOverlay}
          activeLeg={tab === "plan" ? leg : null}
          onSelect={selectTrader}
          ref={map}
        >
          <div className="w-72 max-w-full space-y-2 border border-border rounded-xl bg-card/95 p-2 shadow-md backdrop-blur">
            <div className="flex items-center gap-2 md:hidden">
              <Button
                className="w-full rounded-lg"
                onClick={() => {
                  if (journey) setTab("plan");
                  setOpenMobile(true);
                }}
              >
                {journey ? "Resume journey" : "Open route planner"}
              </Button>
            </div>
            <div className="relative">
              <IconSearch className="pointer-events-none absolute top-1/2 left-2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Find trader, wagon master or NPC…"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            {searchMatches.length > 0 ? (
              <ul className="max-h-56 overflow-y-auto text-xs">
                {searchMatches.map((trader) => (
                  <li key={trader.id}>
                    <button
                      type="button"
                      className="flex w-full items-center gap-2 px-1 py-1 text-left hover:bg-muted"
                      onClick={() => {
                        selectTrader(trader.id, true);
                        setSearch("");
                      }}
                    >
                      <KindDot trader={trader} />
                      <span className="truncate">{traderLabel(trader)}</span>
                      <span className="ml-auto text-muted-foreground">{trader.region}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <label className="flex items-center gap-1.5">
                <Switch size="sm" checked={showStalls} onCheckedChange={setShowStalls} />
                Stalls
              </label>
              <label className="flex items-center gap-1.5">
                <Switch size="sm" checked={showRoads} onCheckedChange={setShowRoads} />
                Road network
              </label>
            </div>
            <div className="grid grid-cols-2 gap-x-2 gap-y-0.5 text-[11px] text-muted-foreground">
              {LEGEND_KINDS.map((kind) => (
                <span key={kind} className="flex items-center gap-1.5">
                  <KindDot trader={{ kind }} />
                  {kindLabels[kind]}
                </span>
              ))}
              <span className="col-span-2 flex items-center gap-1.5">
                <span className="inline-block size-2 rounded-full bg-emerald-500" /> Has your price
                data
              </span>
            </div>
          </div>
        </MapView>
      </div>

      <Sidebar
        className="top-[var(--header-height)] h-auto [&_[data-slot=sidebar-inner]]:rounded-xl"
        side="right"
        variant="floating"
      >
        <Tabs
          value={tab}
          onValueChange={(value) => {
            setLeg(null);
            setTab(value as Tab);
          }}
          className="flex h-full min-h-0 flex-col gap-0"
        >
          <SidebarHeader className="gap-2 pb-0">
            <div className="flex items-center justify-between gap-2">
              <div className="font-heading text-xl font-semibold">Trade routes</div>
              <SaveImport current={snapshot} onApply={applySnapshot} />
              <SidebarTrigger className="md:hidden" />
            </div>
            <TabsList className="w-full">
              <TabsTrigger value="plan">Plan</TabsTrigger>
              <TabsTrigger value="trader">Trader</TabsTrigger>
              <TabsTrigger value="goods">Goods</TabsTrigger>
              <TabsTrigger value="route">Route</TabsTrigger>
            </TabsList>
            {tab === "route" && travelControls}
          </SidebarHeader>
          <SidebarContent className="px-3 py-3" key={tab + selectedId}>
            <TabsContent value="plan">
              <PlanPanel
                speedKmh={journey?.speed ?? speedKmh}
                travelControls={travelControls}
                options={options}
                choice={choice}
                onChoice={(key) => {
                  setChoice(key);
                  setLeg(null);
                  if (options)
                    map.current?.fitRoute(
                      getItineraryRoute(options[key].stops).legs.flatMap((leg) => leg.points),
                    );
                }}
                onLeg={setLeg}
                done={journey?.done}
                onJourney={(done) =>
                  setJourney(done && run ? { run, speed: journey?.speed ?? speedKmh, done } : null)
                }
                settings={settings}
                onSettingsChange={updateSettings}
                run={run}
                opportunities={opportunities}
                enteredTraderCount={dataIds.size}
                onSelect={selectAndPan}
                onShowRoute={(stops) => displayRoute(settings.startId, stops)}
              />
            </TabsContent>
            <TabsContent value="trader">
              {selected ? (
                <TraderPanel
                  speedKmh={speedKmh}
                  key={selected.id}
                  trader={selected}
                  goodsData={trades[selected.id] ?? createEmptyStoredGoods()}
                  startId={settings.startId}
                  onChange={(next) => updateTrader(selected.id, next)}
                  onClose={() => {
                    setSelectedId(null);
                    setTab("plan");
                  }}
                  onSelect={selectAndPan}
                  onShowRoute={showRoute}
                />
              ) : (
                <p className="text-xs text-muted-foreground">
                  Click a trader on the map, or search for one.
                </p>
              )}
            </TabsContent>
            <TabsContent value="goods">
              <GoodsPanel
                trades={trades}
                focusedGood={focusedGood}
                onFocusGood={setFocusedGood}
                onSelect={selectAndPan}
              />
            </TabsContent>
            <TabsContent value="route">
              <RoutePanel
                maxMinutes={settings.maxMinutes}
                speedKmh={speedKmh}
                fromId={settings.startId}
                stops={routeStops}
                onStartChange={(startId) => {
                  updateSettings({ ...settings, startId });
                  displayRoute(startId, routeStops);
                }}
                onChange={(stops) => displayRoute(settings.startId, stops)}
                onSelect={selectAndPan}
              />
            </TabsContent>
          </SidebarContent>
        </Tabs>
      </Sidebar>
    </>
  );
}
