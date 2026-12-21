"use client";
import { useSyncExternalStore, useMemo, useState } from "react";
import { IconRepeat, IconPlus, IconX, IconCheck, IconSearch } from "@tabler/icons-react";
import { Input } from "@/components/ui/input";
import missions from "./missions.json";
import { repeatPlan, supportFor, resources, type Mission } from "./plan";
import dynamic from "next/dynamic";
const Planner = dynamic(() => import("./Planner"));

const key = "dispatches.repeat.v1";
const id = (m: Mission) => m.site + " — " + m.name;
const example = missions.filter(
  (m) =>
    m.name === "Food Storage Security" ||
    (m.site === "Nas River Fishing Dock" && m.name === "Freshwater Fishing"),
);
const format = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const describe = (values: number[]) =>
  values.flatMap((v, i) => (v ? [format(v) + " " + resources[i]] : [])).join(" · ");
const panel = "rounded-xl border bg-card shadow-sm overflow-hidden";
const action = "cursor-pointer text-primary font-medium hover:underline";
const select = "rounded-lg border bg-background px-2 py-1.5 text-sm";

const subscribe = () => () => {};
export default function RepeatPlanner() {
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  return ready ? <Setup /> : <p>Loading setup…</p>;
}

function loadSetup() {
  try {
    const data = JSON.parse(localStorage.getItem(key) ?? "null");
    if (
      Array.isArray(data?.ids) &&
      typeof data.capacity === "string" &&
      /^\d{0,3}$/.test(data.capacity)
    ) {
      return {
        selected: missions.filter((m) => data.ids.includes(id(m))),
        capacity: data.capacity,
        saved: true,
      };
    }
  } catch {
    return { selected: example, capacity: "20", saved: false };
  }
  return { selected: example, capacity: "20", saved: null };
}

function Setup() {
  const [single, setSingle] = useState(false);
  const [{ selected, capacity, saved }, setSetup] = useState(loadSetup);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All rewards");
  function save(selected: Mission[], capacity: string) {
    try {
      localStorage.setItem(key, JSON.stringify({ ids: selected.map(id), capacity }));
      setSetup({ selected, capacity, saved: true });
    } catch {
      setSetup({ selected, capacity, saved: false });
    }
  }
  const setSelected = (next: Mission[]) => save(next, capacity);
  const setCapacity = (next: string) => save(selected, next);
  const { crew, rows, balanced } = useMemo(() => repeatPlan(selected), [selected]);
  const over = crew > Number(capacity);
  const extra = useMemo(
    () => (balanced || over ? [] : supportFor(selected, missions, Number(capacity))),
    [selected, capacity, balanced, over],
  );
  function toggle(m: Mission) {
    setSelected(selected.includes(m) ? selected.filter((s) => s !== m) : [...selected, m]);
  }
  const matches = missions.filter(
    (m) =>
      [id(m), m.skill, m.bonus, describe(m.reward)]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()) &&
      (filter === "All rewards" ||
        (filter === "Bonus items" ? m.bonus : m.reward[resources.indexOf(filter)])),
  );
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
        <div className="inline-flex rounded-xl bg-muted p-1 font-medium">
          {["Repeat setup", "One-off plan"].map((name, i) => (
            <button
              key={name}
              aria-pressed={single === Boolean(i)}
              className="flex items-center gap-2 cursor-pointer rounded-lg px-3 py-2 aria-pressed:bg-card aria-pressed:shadow-sm aria-pressed:text-primary"
              onClick={() => setSingle(Boolean(i))}
            >
              {!i && <IconRepeat size={17} />}
              {name}
            </button>
          ))}
        </div>
        {!single && (
          <span className="text-xs text-muted-foreground">
            {saved === null
              ? "Example setup · edits save on this device"
              : saved
                ? "Setup saved on this device"
                : "Storage unavailable · changes won’t be saved"}
          </span>
        )}
      </div>
      {single ? (
        <Planner />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[375px_minmax(0,1fr)]">
          <section className={panel + " lg:col-start-2 lg:row-start-1 text-sm"} id="setup">
            <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 border-b">
              <h2 className="text-lg font-semibold">
                Repeat setup{" "}
                <span className="text-muted-foreground text-sm">
                  · {selected.length} {selected.length === 1 ? "mission" : "missions"}
                </span>
              </h2>
              <label className="flex gap-2 items-center">
                Crew used <strong>{crew} /</strong>
                <input
                  aria-label="Available crew"
                  className={select + " w-16"}
                  inputMode="numeric"
                  value={capacity}
                  onChange={(e) => {
                    if (/^\d{0,3}$/.test(e.target.value)) setCapacity(e.target.value);
                  }}
                  onBlur={() => setCapacity(String(Number(capacity)))}
                />
              </label>
            </div>
            {!selected.length ? (
              <div className="p-6">
                Choose missions from the list or{" "}
                <button className={action} onClick={() => setSelected(example)}>
                  load the 7-crew example
                </button>
                .
              </div>
            ) : (
              <>
                <div
                  aria-live="polite"
                  className={
                    "px-4 py-3 sm:px-5 " +
                    (balanced && !over
                      ? "bg-emerald-400/10 text-emerald-300"
                      : "bg-amber-400/10 text-amber-200")
                  }
                >
                  <strong className="block">
                    {over
                      ? "Short by " + (crew - Number(capacity)) + " crew"
                      : balanced
                        ? "Self-sustaining with the starting stock below"
                        : "Needs support"}
                  </strong>
                  {!balanced && (
                    <p>
                      Running low over time on{" "}
                      {rows
                        .filter((r) => r.daily < 0)
                        .map((r) => r.name)
                        .join(", ")}
                      .
                    </p>
                  )}
                  {!balanced &&
                    !over &&
                    (extra.length ? (
                      <div className="mt-2 flex flex-wrap gap-3 items-center justify-between">
                        <div>
                          {extra.map((m) => (
                            <div key={id(m)}>
                              {id(m)} · {m.crew} crew
                            </div>
                          ))}
                        </div>
                        <button
                          className="cursor-pointer rounded-lg px-3 py-2 bg-primary text-primary-foreground font-semibold"
                          onClick={() => setSelected([...selected, ...extra])}
                        >
                          Add support ({extra.length})
                        </button>
                      </div>
                    ) : (
                      <p>No support combination found. Try more crew or fewer missions.</p>
                    ))}
                </div>
                <div className="px-4 sm:px-5 py-3">
                  <table className="w-full text-right tabular-nums">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th className="text-left">Provision</th>
                        <th>Launch</th>
                        <th>Starting stock</th>
                        <th>Net / day</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {rows.map((r) => (
                        <tr
                          key={r.name}
                          className={r.daily || r.launch ? "" : "text-muted-foreground"}
                        >
                          <td className="text-left py-2">{r.name}</td>
                          <td>{format(r.launch)}</td>
                          <td>{r.reserve === null ? "—" : format(r.reserve)}</td>
                          <td
                            className={
                              r.daily < 0 ? "text-amber-300" : r.daily > 0 ? "text-emerald-300" : ""
                            }
                          >
                            {r.daily > 0 ? "+" : ""}
                            {format(r.daily)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="text-xs text-muted-foreground mt-2">
                    Starting stock includes launch costs and a safety buffer between payouts. Daily
                    averages use 24 game hours. A deficit will eventually stop repeats.
                  </p>
                </div>
                <div className="border-t px-4 sm:px-5">
                  <div className="flex items-center justify-between pt-4 pb-1">
                    <h3 className="font-semibold">Running together</h3>
                    <button className={action} onClick={() => setSelected([])}>
                      Clear all
                    </button>
                  </div>
                  <div className="divide-y">
                    {selected.map((m) => (
                      <div className="flex items-center gap-3 py-3" key={id(m)}>
                        <div className="grow">
                          <strong>{m.name}</strong>
                          <div className="text-muted-foreground">
                            {m.site} · {m.skill}
                          </div>
                          <div className="text-xs text-primary">
                            {[describe(m.reward), m.bonus].filter(Boolean).join(" · ")}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          Every {m.hours}h<div className="text-muted-foreground">{m.crew} crew</div>
                        </div>
                        <button
                          className="cursor-pointer p-1 hover:text-primary"
                          aria-label={"Remove " + id(m)}
                          onClick={() => toggle(m)}
                        >
                          <IconX size={17} />
                        </button>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-muted-foreground pb-4">
                    Assumes one mission per site, simultaneous starts and immediate restarts. Check
                    repeat availability in game.
                  </p>
                </div>
              </>
            )}
          </section>
          <section className={panel + " lg:row-start-1"}>
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-semibold">Missions</h2>
                <span className="text-xs text-muted-foreground">
                  {matches.length} of {missions.length}
                </span>
              </div>
              <div className="relative">
                <IconSearch className="absolute left-3 top-2 text-muted-foreground" size={17} />
                <Input
                  className="pl-9"
                  type="search"
                  aria-label="Search missions"
                  placeholder="Search missions, locations or skills"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
              <div className="flex items-center justify-between">
                <select
                  className={select}
                  aria-label="Filter by reward"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["All rewards", ...resources, "Bonus items"].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </select>
                <a className={action + " text-sm lg:hidden"} href="#setup">
                  Setup ({selected.length}) ↑
                </a>
              </div>
            </div>
            <div className="max-h-96 lg:max-h-[490px] overflow-y-auto divide-y border-t">
              {!matches.length && <p className="p-4 text-sm">No matching missions.</p>}
              {matches.map((m) => {
                const active = selected.includes(m);
                const busy = !active && selected.some((s) => s.site === m.site);
                return (
                  <button
                    key={id(m)}
                    disabled={busy}
                    aria-pressed={active}
                    onClick={() => toggle(m)}
                    className="cursor-pointer flex w-full items-start gap-2 p-4 text-left text-sm hover:bg-muted aria-pressed:bg-accent disabled:opacity-60 disabled:cursor-default"
                  >
                    <span className="grow">
                      <strong>{m.name}</strong>
                      <span className="block text-muted-foreground">
                        {m.site} · {m.hours}h · {m.crew} crew
                      </span>
                      <span className="block text-emerald-300 text-xs mt-1">
                        {[describe(m.reward), m.bonus].filter(Boolean).join(" · ")}
                      </span>
                      <span className="block text-muted-foreground text-xs">
                        Costs {describe(m.cost)}
                      </span>
                    </span>
                    {busy ? (
                      "Site in use"
                    ) : active ? (
                      <IconCheck className="text-primary" size={18} />
                    ) : (
                      <IconPlus size={18} />
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
