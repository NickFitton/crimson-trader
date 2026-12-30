import { chacha20 } from "@noble/ciphers/chacha.js";
import { hexToBytes } from "@noble/ciphers/utils.js";
import stores from "../data/saveStores.json";
import { traders } from "../data/traders";
import type { TradesByTrader } from "./planner";

// Version 2 container layout and key from NattKh's CrimsonSaveEditor/save_crypto.py.
const key = hexToBytes("9a4beb127f9e748b148d6690c25cc9379a315bd56c28af6319fd559f1152ac00");
const limit = 64 * 1024 * 1024;

function check(valid: unknown): asserts valid {
  if (!valid) throw new Error("Invalid or unsupported save");
}

// The save contains a single raw LZ4 block. Bound every copy by the declared output size.
function expand(source: Uint8Array, size: number) {
  const out = new Uint8Array(size);
  let read = 0,
    written = 0;
  function length(n: number) {
    if (n === 15) {
      let extra;
      do {
        check(read < source.length);
        extra = source[read++];
        n += extra;
      } while (extra === 255);
    }
    return n;
  }
  while (read < source.length) {
    const token = source[read++];
    const literals = length(token >>> 4);
    check(read + literals <= source.length && written + literals <= size);
    out.set(source.subarray(read, read + literals), written);
    read += literals;
    written += literals;
    if (read === source.length) break;
    check(read + 2 <= source.length);
    const offset = source[read++] | (source[read++] << 8);
    const count = 4 + length(token & 15);
    check(offset > 0 && offset <= written && written + count <= size);
    for (let i = 0; i < count; i++, written++) out[written] = out[written - offset];
  }
  check(written === size);
  return new DataView(out.buffer);
}

export async function importSave(file: File) {
  check(file.size > 128 && file.size <= limit);
  const bytes = await file.arrayBuffer();
  const header = new DataView(bytes);
  const size = header.getUint32(18, true);
  check(
    header.getUint32(0) === 0x53415645 &&
      header.getUint16(4, true) === 2 &&
      header.getUint16(6, true) === 128,
  );
  check(size > 0 && size <= limit && header.getUint32(22, true) === bytes.byteLength - 128);
  const payload = chacha20(
    key,
    new Uint8Array(bytes, 30, 12),
    new Uint8Array(bytes, 128),
    undefined,
    header.getUint32(26, true),
  );
  const verifier = await crypto.subtle.importKey(
    "raw",
    new Uint8Array(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  check(await crypto.subtle.verify("HMAC", verifier, new Uint8Array(bytes, 42, 32), payload));
  return readMarket(expand(payload, size));
}

function readMarket(view: DataView) {
  const u16 = (p: number) => view.getUint16(p, true);
  const u32 = (p: number) => view.getUint32(p, true);
  check(u32(0) === 0x4ffff);
  // Resolve the store block through the serialized schema and table of contents.
  let cursor = 20;
  const decoder = new TextDecoder();
  function name() {
    const length = u32(cursor);
    check(length <= 4096);
    cursor += 4 + length;
    return decoder.decode(new Uint8Array(view.buffer, cursor - length, length));
  }
  const types: string[] = [];
  for (let i = 0; i < u16(18); i++) {
    const type = name();
    types.push(type);
    const count = u16(cursor);
    cursor += 2;
    const fields = [];
    for (let j = 0; j < count; j++) {
      fields.push(name());
      name();
      cursor += 8;
    }
    if (type === "StoreItemSaveData")
      check(
        fields.join() ===
          "_importantSaveIndex,_buyPrice,_sellPrice,_tradeCount,_maxRefillCount,_stockHistorys",
      );
    if (type === "StoreDataSaveData") check(fields[0] === "_storeKey");
  }
  const count = u32(cursor + 4);
  cursor += 12;
  check(cursor + 20 * count <= view.byteLength);
  let storesView: DataView | undefined;
  const rates = new Set<number>();
  for (let i = 0; i < count; i++, cursor += 20) {
    const type = types[u32(cursor)];
    if (type !== "StoreSaveData" && type !== "FieldSaveData") continue;
    const start = u32(cursor + 12),
      size = u32(cursor + 16);
    check(start + size <= view.byteLength);
    const block = new DataView(view.buffer, start, size);
    if (type === "StoreSaveData") storesView = block;
    else collectArtTrendRates(block, types, rates);
  }
  check(storesView);
  return readStores(
    storesView,
    types.indexOf("StoreDataSaveData"),
    types.indexOf("StoreItemSaveData"),
    rates.size === 1 ? [...rates][0] : undefined,
  );
}

// Inline objects carry a field mask, type, two sentinels and an absolute self pointer.
const headerSize = 22;
function isObject(view: DataView, p: number, type: number) {
  return (
    p + headerSize <= view.byteLength &&
    view.getUint16(p, true) === 1 &&
    view.getUint16(p + 3, true) === type &&
    view.getUint32(p + 6, true) === 0xffffffff &&
    view.getUint32(p + 10, true) === 0xffffffff &&
    view.getUint32(p + 14, true) === view.byteOffset + p + 18 &&
    view.getUint32(p + 18, true) === 0
  );
}

// Only associate a rate with an event when the same record has one rate
// and one update. Other regions can carry a different rate for the same group.
function collectArtTrendRates(view: DataView, types: string[], rates: Set<number>) {
  const event = types.indexOf("GlobalGameEventSaveData");
  const rate = types.indexOf("GlobalGameEventSaveData_TradeItemPriceRate");
  const update = types.indexOf("GlobalGameEventUpdateSaveData");
  const listHeader = 18; // tag, count and reserved bytes
  const single = (p: number) => view.getUint32(p + 1, true) === 1;
  for (let p = 0; p + headerSize <= view.byteLength; p++) {
    if (view.getUint8(p + 2) !== 12 || !isObject(view, p, event)) continue;
    const rateList = p + headerSize + 1;
    const rateObject = rateList + listHeader;
    const group = rateObject + headerSize;
    const updateList = group + 2 + 8 + 4; // group key, signed TPercent, record length
    const updateObject = updateList + listHeader;
    if (
      !isObject(view, rateObject, rate) ||
      !isObject(view, updateObject, update) ||
      !single(rateList) ||
      !single(updateList) ||
      view.getUint8(rateObject + 2) !== 3 ||
      view.getUint16(group, true) !== 17908
    )
      continue;
    const mask = view.getUint8(updateObject + 2);
    if (mask !== 5 && mask !== 7) continue;
    const eventKey = updateObject + headerSize + 8 + (mask === 7 ? 8 : 0);
    if (eventKey + 2 > view.byteLength || view.getUint16(eventKey, true) !== 17069) continue;
    const value = Number(view.getBigInt64(group + 2, true));
    if (value > 0 && value <= 1_000_000) rates.add(value);
  }
}

const mappings: Record<number, { storeId: string; slots: Record<number, string> }> = stores;
const byStore = new Map(traders.map((t) => [t.storeId, t]));
function readStores(view: DataView, storeType: number, itemType: number, artTrendRate?: number) {
  const trades: TradesByTrader = {};
  let mapping: (typeof mappings)[number] | undefined;
  let prices = 0,
    matched = 0;
  for (let p = 0; p + headerSize <= view.byteLength; p++) {
    const type = view.getUint16(p + 3, true);
    if ((type !== storeType && type !== itemType) || !isObject(view, p, type)) continue;
    const mask = view.getUint8(p + 2);
    const data = p + headerSize;
    if (type === storeType) {
      mapping = mask & 1 ? mappings[view.getUint16(data, true)] : undefined;
      continue;
    }
    if (!mapping || !(mask & 1)) continue;
    const slot = view.getUint32(data, true);
    const good = mapping.slots[slot];
    const trader = byStore.get(mapping.storeId);
    if (!good || !trader) continue;
    const selling = slot < 200;
    if ((mask & 6) !== (selling ? 2 : 4)) continue;
    let price = Number(view.getBigUint64(data + 4, true));
    const line = (selling ? trader.sells : trader.buys).find((l) => l.good === good);
    if (!line || line.min === null || line.max === null || (selling && !line.quantity)) continue;
    if (price < line.min || price > line.max) continue;
    // The verified Silvermoon quote uses the reference midpoint, and can
    // exceed the ordinary range. Validate the stored price before adjustment.
    if (artTrendRate && mapping.storeId === "SM_Dem" && selling && good === "lacquer") {
      price = Math.round(((line.min + line.max) / 2) * (1 + artTrendRate / 1_000_000));
    }
    const orders: TradesByTrader[string] = (trades[trader.id] ??= { selling: [], buying: [] });
    const entry = { id: `save-${slot}`, good, price };
    if (selling) orders.selling.push({ ...entry, quantity: line.quantity });
    else orders.buying.push(entry);
    prices++;
    if (orders.selling.length + orders.buying.length === 1) matched++;
  }
  check(matched);
  return { trades, prices, matched };
}
