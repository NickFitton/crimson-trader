"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { locations, regionLabels, typeLabels } from "./locations";

const MAP_WIDTH = 1041;
const MAP_HEIGHT = 1033;
const LOCAL_STORAGE_KEY = "crimson-trader-map-trade-configurations";
const PACKAGED_TRADE_GOODS = [
  "Packaged Grain",
  "Packaged Timber",
  "Packaged Stone",
  "Packaged Iron",
  "Packaged Textiles",
  "Packaged Provisions",
  "Packaged Tools",
  "Packaged Luxuries",
] as const;
type TradeSide = "buy" | "sell";

type BuyEntry = {
  tradeGood: string;
  cost: string;
};

type SellEntry = {
  tradeGood: string;
  cost: string;
  quantity: string;
};

type TradeConfiguration = {
  buy: BuyEntry[];
  sell: SellEntry[];
};

export default function MapExplorer() {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [tradeConfigurations, setTradeConfigurations] = useState<
    Record<number, TradeConfiguration>
  >(() => loadTradeConfigurations());

  const selectedLocation =
    selectedIndex === null ? null : locations[selectedIndex] ?? null;
  const selectedTradeConfiguration =
    selectedIndex === null
      ? null
      : tradeConfigurations[selectedIndex] ?? { buy: [], sell: [] };

  const updateTradeConfiguration = (
    updater: (current: TradeConfiguration) => TradeConfiguration
  ) => {
    if (selectedIndex === null) {
      return;
    }

    setTradeConfigurations((current) => {
      const existing = current[selectedIndex] ?? { buy: [], sell: [] };

      return {
        ...current,
        [selectedIndex]: updater(existing),
      };
    });
  };

  const addTradeEntry = (side: TradeSide) => {
    updateTradeConfiguration((current) => ({
      ...current,
      [side]:
        side === "buy"
          ? [...current.buy, { tradeGood: PACKAGED_TRADE_GOODS[0], cost: "" }]
          : [
              ...current.sell,
              {
                tradeGood: PACKAGED_TRADE_GOODS[0],
                cost: "",
                quantity: "",
              },
            ],
    }));
  };

  const removeTradeEntry = (side: TradeSide, entryIndex: number) => {
    updateTradeConfiguration((current) => ({
      ...current,
      [side]: current[side].filter((_, index) => index !== entryIndex),
    }));
  };

  const updateBuyEntry = (
    entryIndex: number,
    field: keyof BuyEntry,
    value: string
  ) => {
    updateTradeConfiguration((current) => ({
      ...current,
      buy: current.buy.map((entry, index) =>
        index === entryIndex ? { ...entry, [field]: value } : entry
      ),
    }));
  };

  const updateSellEntry = (
    entryIndex: number,
    field: keyof SellEntry,
    value: string
  ) => {
    updateTradeConfiguration((current) => ({
      ...current,
      sell: current.sell.map((entry, index) =>
        index === entryIndex ? { ...entry, [field]: value } : entry
      ),
    }));
  };

  useEffect(() => {
    window.localStorage.setItem(
      LOCAL_STORAGE_KEY,
      JSON.stringify(tradeConfigurations)
    );
  }, [tradeConfigurations]);

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#f3eee4_0%,#ddd8ca_46%,#c4cec8_100%)] text-stone-950">
      <main className="mx-auto flex min-h-screen max-w-7xl flex-col gap-6 px-4 py-4 sm:px-6 sm:py-6 lg:flex-row lg:gap-0 lg:px-8 lg:py-8">
        <section className="relative overflow-hidden rounded-[2rem] border border-black/10 bg-white/45 shadow-[0_24px_90px_rgba(45,34,17,0.18)] backdrop-blur-sm lg:min-h-[calc(100vh-4rem)] lg:flex-1">
          <div className="border-b border-black/10 px-5 py-4 sm:px-8 sm:py-5">
            <p className="text-xs font-semibold uppercase tracking-[0.38em] text-stone-500">
              Crimson Trader
            </p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h1 className="text-3xl font-semibold tracking-tight text-stone-950 sm:text-4xl">
                  Trading Routes Atlas
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-stone-600 sm:text-base">
                  Select a map point to open the location sidebar and inspect
                  its name and region.
                </p>
              </div>
              <div className="rounded-full border border-black/10 bg-white/60 px-4 py-2 text-sm text-stone-600">
                {locations.length} active locations
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-5">
            <div className="relative overflow-hidden rounded-[1.6rem] bg-[#d8d1c1]">
              <Image
                src="/map-reference.png"
                alt="Map with trading location markers"
                width={MAP_WIDTH}
                height={MAP_HEIGHT}
                priority
                className="h-auto w-full"
              />

              {locations.map((location, index) => {
                const [x, y] = location.position;
                const isSelected = selectedIndex === index;

                return (
                  <button
                    key={`${location.name}-${index}`}
                    type="button"
                    aria-label={`Open details for ${location.name}`}
                    aria-pressed={isSelected}
                    className="group absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full focus:outline-none focus:ring-4 focus:ring-amber-300/50"
                    style={{
                      left: `${(x / MAP_WIDTH) * 100}%`,
                      top: `${(y / MAP_HEIGHT) * 100}%`,
                    }}
                    onClick={() => setSelectedIndex(index)}
                  >
                    <span
                      className={`absolute inset-0 rounded-full border border-white/90 bg-[#9f8740] shadow-[0_10px_24px_rgba(82,62,17,0.42)] transition duration-200 ${
                        isSelected ? "scale-110" : "group-hover:scale-110"
                      }`}
                    />
                    <span className="absolute inset-[4px] rounded-full bg-[#7e682d]" />
                    <span
                      className={`absolute inset-0 rounded-full ${
                        isSelected ? "animate-ping bg-amber-200/45" : ""
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <aside
          className={`fixed inset-x-3 bottom-3 z-20 rounded-[1.75rem] border border-stone-800/20 bg-[rgba(36,28,19,0.93)] p-5 text-stone-100 shadow-[0_24px_60px_rgba(24,18,11,0.35)] backdrop-blur transition duration-300 sm:inset-x-6 lg:static lg:ml-6 lg:w-[24rem] lg:self-stretch lg:rounded-[2rem] lg:p-6 ${
            selectedLocation
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-10 opacity-0 lg:w-0 lg:translate-x-8 lg:translate-y-0 lg:overflow-hidden lg:border-transparent lg:bg-transparent lg:p-0 lg:shadow-none"
          }`}
        >
          {selectedLocation ? (
            <div className="flex h-full flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/80">
                    Location Details
                  </p>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight text-white">
                    {selectedLocation.name}
                  </h2>
                  <p className="mt-2 text-base text-stone-300">
                    {regionLabels[selectedLocation.region]}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIndex(null)}
                  className="rounded-full border border-white/15 px-3 py-1 text-sm text-stone-300 transition hover:border-white/30 hover:text-white"
                >
                  Close
                </button>
              </div>

              <div className="mt-6 rounded-[1.5rem] border border-white/10 bg-white/5 p-5">
                <dl className="space-y-4">
                  <div>
                    <dt className="text-xs uppercase tracking-[0.28em] text-stone-400">
                      Region
                    </dt>
                    <dd className="mt-1 text-lg font-medium text-white">
                      {regionLabels[selectedLocation.region]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.28em] text-stone-400">
                      Type
                    </dt>
                    <dd className="mt-1 text-lg font-medium text-white">
                      {typeLabels[selectedLocation.type]}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs uppercase tracking-[0.28em] text-stone-400">
                      Position
                    </dt>
                    <dd className="mt-1 text-lg font-medium text-white">
                      {selectedLocation.position[0]}, {selectedLocation.position[1]}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-6 space-y-6">
                <BuySection
                  title="Buy"
                  description="Add the packaged trade goods this vendor buys and set the cost for each."
                  entries={selectedTradeConfiguration?.buy ?? []}
                  onAdd={() => addTradeEntry("buy")}
                  onRemove={(entryIndex) => removeTradeEntry("buy", entryIndex)}
                  onChange={updateBuyEntry}
                />
                <SellSection
                  title="Sell"
                  description="Add the packaged trade goods this vendor sells, including cost and quantity."
                  entries={selectedTradeConfiguration?.sell ?? []}
                  onAdd={() => addTradeEntry("sell")}
                  onRemove={(entryIndex) => removeTradeEntry("sell", entryIndex)}
                  onChange={updateSellEntry}
                />
              </div>
            </div>
          ) : null}
        </aside>
      </main>
    </div>
  );
}

function loadTradeConfigurations(): Record<number, TradeConfiguration> {
  if (typeof window === "undefined") {
    return {};
  }

  try {
    const storedValue = window.localStorage.getItem(LOCAL_STORAGE_KEY);

    if (!storedValue) {
      return {};
    }

    const parsedValue = JSON.parse(storedValue) as unknown;

    return isTradeConfigurationRecord(parsedValue) ? parsedValue : {};
  } catch {
    return {};
  }
}

function isTradeConfigurationRecord(
  value: unknown
): value is Record<number, TradeConfiguration> {
  if (!value || typeof value !== "object") {
    return false;
  }

  return Object.values(value).every((entry) => {
    if (!entry || typeof entry !== "object") {
      return false;
    }

    const candidate = entry as Partial<TradeConfiguration>;

    return (
      Array.isArray(candidate.buy) &&
      Array.isArray(candidate.sell) &&
      candidate.buy.every(isBuyEntry) &&
      candidate.sell.every(isSellEntry)
    );
  });
}

function isBuyEntry(value: unknown): value is BuyEntry {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<BuyEntry>;

  return (
    typeof candidate.tradeGood === "string" && typeof candidate.cost === "string"
  );
}

function isSellEntry(value: unknown): value is SellEntry {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<SellEntry>;

  return (
    typeof candidate.tradeGood === "string" &&
    typeof candidate.cost === "string" &&
    typeof candidate.quantity === "string"
  );
}

function BuySection({
  title,
  description,
  entries,
  onAdd,
  onRemove,
  onChange,
}: {
  title: string;
  description: string;
  entries: BuyEntry[];
  onAdd: () => void;
  onRemove: (entryIndex: number) => void;
  onChange: (entryIndex: number, field: keyof BuyEntry, value: string) => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/80">
            {title}
          </p>
          <p className="mt-2 text-sm leading-6 text-stone-400">{description}</p>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[1.25rem] border border-white/10 bg-white/5">
        {entries.length === 0 ? (
          <EmptyTradeState message="No buy entries yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="bg-white/[0.04] text-left text-xs uppercase tracking-[0.2em] text-stone-400">
                  <th className="px-4 py-3 font-medium">Trade Good</th>
                  <th className="px-4 py-3 font-medium">Cost</th>
                  <th className="w-16 px-4 py-3 font-medium text-right">Delete</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, entryIndex) => (
                  <tr
                    key={`${title}-${entryIndex}`}
                    className="border-t border-white/10 align-top"
                  >
                    <td className="px-4 py-3">
                      <select
                        value={entry.tradeGood}
                        onChange={(event) =>
                          onChange(entryIndex, "tradeGood", event.target.value)
                        }
                        className="w-full rounded-xl border border-white/10 bg-stone-950/30 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300/60"
                      >
                        {PACKAGED_TRADE_GOODS.map((tradeGood) => (
                          <option
                            key={tradeGood}
                            value={tradeGood}
                            className="text-black"
                          >
                            {tradeGood}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={entry.cost}
                        onChange={(event) =>
                          onChange(entryIndex, "cost", event.target.value)
                        }
                        placeholder="0"
                        className="w-full rounded-xl border border-white/10 bg-stone-950/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-stone-500 focus:border-amber-300/60"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemove(entryIndex)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-sm text-stone-300 transition hover:border-amber-300/40 hover:text-amber-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={onAdd}
            className="w-full rounded-xl border border-dashed border-amber-300/40 bg-amber-200/10 px-3 py-2 text-sm font-medium text-amber-100 transition hover:border-amber-300/70 hover:bg-amber-200/15"
          >
            Add row
          </button>
        </div>
      </div>
    </section>
  );
}

function SellSection({
  title,
  description,
  entries,
  onAdd,
  onRemove,
  onChange,
}: {
  title: string;
  description: string;
  entries: SellEntry[];
  onAdd: () => void;
  onRemove: (entryIndex: number) => void;
  onChange: (
    entryIndex: number,
    field: keyof SellEntry,
    value: string
  ) => void;
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/80">
            {title}
          </p>
          <p className="mt-2 text-sm leading-6 text-stone-400">{description}</p>
        </div>
      </div>

      <div className="mt-4 overflow-hidden rounded-[1.25rem] border border-white/10 bg-white/5">
        {entries.length === 0 ? (
          <EmptyTradeState message="No sell entries yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="bg-white/[0.04] text-left text-xs uppercase tracking-[0.2em] text-stone-400">
                  <th className="px-4 py-3 font-medium">Trade Good</th>
                  <th className="px-4 py-3 font-medium">Cost</th>
                  <th className="px-4 py-3 font-medium">Quantity</th>
                  <th className="w-16 px-4 py-3 font-medium text-right">Delete</th>
                </tr>
              </thead>
              <tbody>
                {entries.map((entry, entryIndex) => (
                  <tr
                    key={`${title}-${entryIndex}`}
                    className="border-t border-white/10 align-top"
                  >
                    <td className="px-4 py-3">
                      <select
                        value={entry.tradeGood}
                        onChange={(event) =>
                          onChange(entryIndex, "tradeGood", event.target.value)
                        }
                        className="w-full rounded-xl border border-white/10 bg-stone-950/30 px-3 py-2 text-sm text-white outline-none transition focus:border-amber-300/60"
                      >
                        {PACKAGED_TRADE_GOODS.map((tradeGood) => (
                          <option
                            key={tradeGood}
                            value={tradeGood}
                            className="text-black"
                          >
                            {tradeGood}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        inputMode="decimal"
                        value={entry.cost}
                        onChange={(event) =>
                          onChange(entryIndex, "cost", event.target.value)
                        }
                        placeholder="0"
                        className="w-full rounded-xl border border-white/10 bg-stone-950/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-stone-500 focus:border-amber-300/60"
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={entry.quantity}
                        onChange={(event) =>
                          onChange(entryIndex, "quantity", event.target.value)
                        }
                        placeholder="0"
                        className="w-full rounded-xl border border-white/10 bg-stone-950/30 px-3 py-2 text-sm text-white outline-none transition placeholder:text-stone-500 focus:border-amber-300/60"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onRemove(entryIndex)}
                        className="rounded-lg border border-white/10 px-3 py-2 text-sm text-stone-300 transition hover:border-amber-300/40 hover:text-amber-100"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-white/10 px-4 py-3">
          <button
            type="button"
            onClick={onAdd}
            className="w-full rounded-xl border border-dashed border-amber-300/40 bg-amber-200/10 px-3 py-2 text-sm font-medium text-amber-100 transition hover:border-amber-300/70 hover:bg-amber-200/15"
          >
            Add row
          </button>
        </div>
      </div>
    </section>
  );
}

function EmptyTradeState({ message }: { message: string }) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-white/10 bg-white/[0.03] px-4 py-5 text-sm text-stone-400">
      {message}
    </div>
  );
}
