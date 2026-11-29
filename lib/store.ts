import { PROFILES, byId } from "./merchants";
import { generate } from "./generate";
import { computeFacts } from "./analytics";
import type { Facts } from "./types";

const cache = new Map<string, Facts>();

/** Generating six months of transactions is cheap, but there is no reason to redo it per request. */
export function getFacts(merchantId: string): Facts {
  const p = byId(merchantId);
  const key = `${p.merchant_id}:${new Date().toDateString()}`;
  let f = cache.get(key);
  if (!f) {
    f = computeFacts(p, generate(p));
    cache.set(key, f);
  }
  return f;
}

export function allFacts(): Facts[] {
  return PROFILES.map((p) => getFacts(p.merchant_id));
}
