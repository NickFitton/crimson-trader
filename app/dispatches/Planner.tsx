"use client";
import { useMemo, useState } from "react";
import { IconCheck, IconPlus, IconSearch, IconX } from "@tabler/icons-react";
import {
  ResponsiveContainer,
  LineChart,
  CartesianGrid,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
} from "recharts";
import { Input } from "@/components/ui/input";
import missions from "./missions.json";
import { optimize, output, plan, resources, type Mission } from "./plan";

const tradeGoods = [
  "Ceremonial Armor",
  "Ceremonial Sword",
  "Fragrant Fruit Wine",
  "Gun",
  "Honey",
  "Pelt",
  "Silk",
  "Wine",
];
const otherGoods = [
  ...new Set(
    missions.flatMap((m) => {
      const item = output(m);
      return item && !tradeGoods.includes(item.good) ? [item.good] : [];
    }),
  ),
].sort();
const budgets = [24, 72, 168, 336, 720];
const colors = ["#c2410c", "#7251be", "#087b80", "#568118", "#b27808"];
const number = (value: number) => value.toLocaleString("en-US");
const describe = (values: number[]) =>
  values.flatMap((v, i) => (v ? [number(v) + " " + resources[i]] : [])).join(" · ");
const label = (m: Mission) => m.site + " — " + m.name;
const selectStyle = "rounded-lg border bg-background px-2 py-1.5 text-sm";
const panel = "rounded-xl border bg-card shadow-sm";
const example = missions.find((m) => m.name === "Shotgun Shield Production")!;

export default function Planner() {
  const [selected, setSelected] = useState<Mission[]>([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All rewards");
  const [mode, setMode] = useState<"gross" | "net" | "balance">("gross");
  const [hidden, setHidden] = useState<number[]>([]);
  const [limit, setLimit] = useState(0);
  const [automatic, setAutomatic] = useState(false);
  const [good, setGood] = useState("Silk");
  const [budget, setBudget] = useState(168);
  const optimized = useMemo(
    () => (automatic ? optimize(good, budget, missions) : null),
    [automatic, good, budget],
  );
  const manual = useMemo(() => plan(selected, missions), [selected]);
  const { steps, points, stock, support, hour } = optimized ?? manual;
  const counts = new Map<Mission, number>();
  for (const step of steps) counts.set(step.mission, (counts.get(step.mission) ?? 0) + 1);
  const balance = points.map((p) => ({ ...p, balance: p.net.map((v, i) => v + stock[i]) }));
  const end = limit ? Math.min(limit, hour) : hour;
  const visible = balance.filter((p) => p.hour <= end);
  const last = visible[visible.length - 1];
  if (last.hour < end) visible.push({ ...last, hour: end });
  const matches = missions.filter(
    (m) =>
      [label(m), m.skill, m.bonus, describe(m.reward)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()) &&
      (filter === "All rewards" ||
        (filter === "Bonus items" ? m.bonus : m.reward[resources.indexOf(filter)])),
  );
  function toggle(m: Mission) {
    setSelected(selected.includes(m) ? selected.filter((item) => item !== m) : [...selected, m]);
  }
  return (
    <>
      <div className="mb-4 inline-flex rounded-xl bg-muted p-1 text-sm font-medium">
        {["Choose missions", "Optimize a good"].map((title, i) => (
          <button
            key={title}
            aria-pressed={automatic === Boolean(i)}
            className="cursor-pointer rounded-lg px-3 py-2 aria-pressed:bg-card aria-pressed:shadow-sm aria-pressed:text-orange-800"
            onClick={() => {
              setAutomatic(Boolean(i));
              setLimit(0);
              setMode(i ? "balance" : "gross");
            }}
          >
            {title}
          </button>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[370px_minmax(0,1fr)]">
        <section className={panel + " min-w-0 self-start overflow-hidden"}>
          {optimized ? (
            <div className="p-5 space-y-4">
              <h2 className="font-semibold">Production goal</h2>
              <label className="block text-sm font-medium">
                Trade good
                <select
                  className={selectStyle + " mt-1.5 w-full"}
                  value={good}
                  onChange={(e) => {
                    setGood(e.target.value);
                    setLimit(0);
                  }}
                >
                  <optgroup label="Trade goods">
                    {tradeGoods.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </optgroup>
                  <optgroup label="Other dispatch items">
                    {otherGoods.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </optgroup>
                </select>
              </label>
              <label className="block text-sm font-medium">
                Time budget
                <select
                  className={selectStyle + " mt-1.5 w-full"}
                  value={budget}
                  onChange={(e) => {
                    setBudget(Number(e.target.value));
                    setLimit(0);
                  }}
                >
                  {budgets.map((h) => (
                    <option key={h} value={h}>
                      {h} game hours · {h / 24} {h === 24 ? "day" : "days"}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-sm text-muted-foreground">
                Maximize output, then finish as early as possible. Each resource must end at or
                above its starting stock.
              </p>
              {steps.length > 0 && (
                <div className="border-t pt-4 space-y-3 text-sm">
                  <h3 className="font-semibold">Mission totals</h3>
                  {[...counts].map(([m, count]) => (
                    <div key={label(m)} className="flex gap-3">
                      <span className="font-semibold text-orange-800">{count}×</span>
                      <span>
                        {m.name}
                        <span className="block text-xs text-muted-foreground">
                          {m.site} · {count * m.hours}h
                        </span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="p-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-semibold">Intended Dispatches</h2>
                  <span className="text-xs text-muted-foreground">
                    {matches.length} of {missions.length}
                  </span>
                </div>
                <div className="relative mt-3">
                  <IconSearch className="absolute left-3 top-2 text-muted-foreground" size={17} />
                  <Input
                    className="pl-9"
                    type="search"
                    aria-label="Search missions"
                    placeholder="Search missions, locations or skills"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <select
                    aria-label="Filter by reward"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className={selectStyle}
                  >
                    {["All rewards", ...resources, "Bonus items"].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <a href="#forecast" className="text-sm font-medium text-orange-800">
                    {selected.length} selected ↓
                  </a>
                </div>
              </div>
              <div className="h-72 overflow-y-auto border-t divide-y lg:h-[560px]">
                {!matches.length && (
                  <p className="p-5 text-sm">No matches. Try another reward or search.</p>
                )}
                {matches.map((m) => {
                  const active = selected.includes(m);
                  return (
                    <button
                      key={label(m)}
                      aria-pressed={active}
                      onClick={() => toggle(m)}
                      className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left hover:bg-muted aria-pressed:bg-orange-50"
                    >
                      <span className="grow text-sm">
                        <span className="block font-semibold">{m.name}</span>
                        <span className="block text-muted-foreground">
                          {m.site} · {m.hours}h · {m.crew} crew
                        </span>
                        <span className="mt-1 block text-xs text-emerald-800">
                          {[describe(m.reward), m.bonus].filter(Boolean).join(" · ")}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          Costs {describe(m.cost)}
                        </span>
                      </span>
                      <span className="mt-1 rounded-full border p-1 text-orange-800">
                        {active ? <IconCheck size={16} /> : <IconPlus size={16} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </section>
        <div id="forecast" className="min-w-0 space-y-4 scroll-mt-4">
          <section className={panel + " p-5"}>
            <div className="flex justify-between">
              <h2 className="font-semibold">Your plan</h2>
              {!optimized && selected.length > 0 && (
                <button
                  className="cursor-pointer text-sm text-muted-foreground hover:underline"
                  onClick={() => setSelected([])}
                >
                  Clear all
                </button>
              )}
            </div>
            {optimized && !optimized.optimal && (
              <p role="status" className="mt-2 text-sm text-orange-800">
                Search limit reached. A better plan may exist.
              </p>
            )}
            {!steps.length ? (
              optimized ? (
                <p className="mt-2 text-sm text-muted-foreground">
                  {optimized.optimal
                    ? "No sustainable plan fits this budget."
                    : "No plan found yet."}{" "}
                  Try a longer time budget.
                </p>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">
                  Select a dispatch to see the support missions and resource forecast.{" "}
                  <button
                    className="cursor-pointer text-orange-800 hover:underline"
                    onClick={() => toggle(example)}
                  >
                    Try an example →
                  </button>
                </p>
              )
            ) : (
              <>
                {optimized ? (
                  <p className="my-2 text-2xl font-semibold text-orange-800">
                    {number(optimized.units)} {good}{" "}
                    <span className="text-sm font-normal text-muted-foreground">
                      in {hour} of {budget}h
                    </span>
                  </p>
                ) : (
                  <div className="my-3 flex flex-wrap gap-2">
                    {selected.map((m) => (
                      <button
                        className="flex items-center gap-2 rounded-lg bg-orange-50 px-2 py-1 text-left text-sm text-orange-900 cursor-pointer"
                        key={label(m)}
                        onClick={() => toggle(m)}
                        aria-label={"Remove " + label(m)}
                      >
                        {label(m)}
                        <IconX className="shrink-0" size={14} />
                      </button>
                    ))}
                  </div>
                )}
                <p className="text-sm">
                  {support.length} support runs · {hour} game hours · Up to{" "}
                  {Math.max(...steps.map((s) => s.mission.crew))} crew
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Starting stock needed{" "}
                  <strong className="text-foreground">{describe(stock) || "None"}</strong>
                </p>
              </>
            )}
          </section>
          {steps.length > 0 && (
            <>
              <section className={panel + " p-4 sm:p-5"}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="font-semibold">Resource forecast</h2>
                  <div className="flex gap-2">
                    <select
                      className={selectStyle}
                      aria-label="Resource measure"
                      value={mode}
                      onChange={(e) => setMode(e.target.value as typeof mode)}
                    >
                      <option value="balance">Stock balance</option>
                      <option value="gross">Total gained</option>
                      <option value="net">Net change</option>
                    </select>
                    <select
                      className={selectStyle}
                      aria-label="Time range"
                      value={limit}
                      onChange={(e) => setLimit(Number(e.target.value))}
                    >
                      <option value={0}>Full plan</option>
                      {budgets.map((h) => (
                        <option key={h} value={h}>
                          First {h}h
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="my-5 flex flex-wrap gap-2">
                  {resources.map((r, i) => (
                    <button
                      key={r}
                      aria-pressed={!hidden.includes(i)}
                      className="grow cursor-pointer rounded-lg border px-3 py-2 text-left"
                      style={{ opacity: hidden.includes(i) ? 0.45 : 1 }}
                      onClick={() =>
                        setHidden(
                          hidden.includes(i) ? hidden.filter((v) => v !== i) : [...hidden, i],
                        )
                      }
                    >
                      <span className="flex items-center gap-1.5 text-xs">
                        <span className="size-2 rounded-full" style={{ background: colors[i] }} />
                        {r}
                      </span>
                      <strong className="tabular-nums">{number(last[mode][i])}</strong>
                    </button>
                  ))}
                </div>
                <div className="h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={visible} margin={{ right: 18, top: 6 }}>
                      <CartesianGrid vertical={false} strokeDasharray="4 4" />
                      <XAxis
                        dataKey="hour"
                        type="number"
                        domain={[0, end]}
                        unit="h"
                        fontSize={12}
                        tickLine={false}
                        minTickGap={15}
                      />
                      <YAxis
                        width={48}
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                        tickFormatter={(v) => (Math.abs(v) >= 1000 ? v / 1000 + "k" : v)}
                      />
                      <ReferenceLine y={0} stroke="#aaa" />
                      <Tooltip labelFormatter={(v) => "Hour " + v} />
                      {resources.map(
                        (r, i) =>
                          !hidden.includes(i) && (
                            <Line
                              key={r}
                              name={r}
                              dataKey={mode + "[" + i + "]"}
                              type="stepAfter"
                              stroke={colors[i]}
                              strokeWidth={2.4}
                              dot={false}
                              isAnimationActive={false}
                            />
                          ),
                      )}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Tap a resource to toggle its line. Rewards arrive on completion. Costs are paid at
                  departure. Stock balance includes the required starting stock.
                </p>
              </section>
              <section className={panel + " overflow-hidden"}>
                <div className="p-5">
                  <h2 className="font-semibold">Dispatch order</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    One run at a time.{" "}
                    {optimized
                      ? "Production and support runs can repeat. Start with the stock shown above."
                      : "Support uses the highest base yield per hour for each resource. Each intended mission runs once, in selection order."}
                  </p>
                </div>
                <ol className="max-h-96 divide-y overflow-auto border-t">
                  {steps.map(({ mission: m, start, end, support }, i) => (
                    <li key={i} className="flex gap-3 px-4 py-3 text-sm">
                      <span className="w-24 shrink-0 tabular-nums text-muted-foreground">
                        {start}–{end}h
                        <span
                          className={support ? "block text-xs" : "block text-xs text-orange-800"}
                        >
                          {support ? "Support" : optimized ? "Production" : "Intended"}
                        </span>
                      </span>
                      <div>
                        <strong>{label(m)}</strong> · {m.crew} crew
                        <p className="text-xs text-muted-foreground">Costs {describe(m.cost)}</p>
                        <p className="text-xs text-emerald-800">
                          {[describe(m.reward), m.bonus].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </>
          )}
        </div>
      </div>
    </>
  );
}
