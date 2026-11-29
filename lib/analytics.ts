import type { Txn, Facts, Bucket, CustomerProfile, SpendTier, BandKey, Keys } from "./types";
import { buildProfile, type CustomerRaw } from "./splitpay";
import type { Profile } from "./merchants";
import { DAYS, dayStart } from "./generate";
import { mulberry32 } from "./rng";

const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const DOW_S = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
const pct = (now: number, before: number) => (before === 0 ? 0 : ((now - before) / before) * 100);
const r1 = (n: number) => Math.round(n * 10) / 10;

export function inr(n: number) {
  return (n < 0 ? "−" : "") + "₹" + Math.round(Math.abs(n)).toLocaleString("en-IN");
}
export function inrShort(n: number) {
  const a = Math.abs(n);
  const body =
    a >= 10000000 ? r1(a / 10000000) + " Cr"
    : a >= 100000 ? r1(a / 100000) + " L"
    : a >= 1000 ? Math.round(a / 1000) + "K"
    : String(Math.round(a));
  return (n < 0 ? "−" : "") + "₹" + body;
}
export function hourLabel(h: number) {
  const ampm = h < 12 ? "AM" : "PM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh} ${ampm}`;
}
function bandLabel(a: number, b: number) {
  return `${hourLabel(a)}–${hourLabel(b)}`;
}

/** whole days between the transaction and today */
function agoOf(t: Txn, today: number) {
  return Math.floor((today - new Date(t.timestamp).setHours(0, 0, 0, 0)) / 86400000);
}

export function computeFacts(p: Profile, txns: Txn[]): Facts {
  const today = dayStart(0).getTime();
  const rnd = mulberry32(p.seed ^ 0x5eed);

  const withAgo = txns.map((t) => ({ t, ago: agoOf(t, today), d: new Date(t.timestamp) }));
  const ok = withAgo.filter((x) => x.t.status === "SUCCESS");
  const refunded = withAgo.filter((x) => x.t.status === "REFUNDED");
  const failed = withAgo.filter((x) => x.t.status === "FAILED");

  const inWin = (x: { ago: number }, lo: number, hi: number) => x.ago >= lo && x.ago <= hi;

  /* ---------------- 1. sales intelligence ---------------- */
  const last7 = ok.filter((x) => inWin(x, 1, 7));
  const prev7 = ok.filter((x) => inWin(x, 8, 14));
  const yest = ok.filter((x) => x.ago === 1);

  const revLast7 = sum(last7.map((x) => x.t.amount));
  const revPrev7 = sum(prev7.map((x) => x.t.amount));
  const ticketNow = last7.length ? revLast7 / last7.length : 0;
  const ticketBefore = prev7.length ? revPrev7 / prev7.length : 0;

  // hour bands
  const bands: [string, number, number, BandKey][] = [
    ["Morning", 6, 11, "morning"],
    ["Afternoon", 12, 16, "afternoon"],
    ["Evening", 17, 21, "evening"],
  ];
  // compare each band against its own four week average, not a single noisy week
  const bandChange = bands.map(([label, a, b, k]) => {
    const inBandHr = (x: { d: Date }) => x.d.getHours() >= a && x.d.getHours() <= b;
    const n = sum(last7.filter(inBandHr).map((x) => x.t.amount));
    const base = sum(ok.filter((x) => inWin(x, 8, 35) && inBandHr(x)).map((x) => x.t.amount)) / 4;
    return { label: `${label} ${bandLabel(a, b)}`, changePct: r1(pct(n, base)), k, from: a, to: b };
  });
  // a band needs enough sales behind it before it is allowed to be the headline
  const bandN = bands.map(([, a, b]) => last7.filter((x) => x.d.getHours() >= a && x.d.getHours() <= b).length);
  const eligible = bandChange.filter((_, i) => bandN[i] >= 25);
  const pool = eligible.length >= 2 ? eligible : bandChange;
  const sorted = [...pool].sort((x, y) => x.changePct - y.changePct);
  const worstBand = sorted[0];
  const steadyBand = sorted[sorted.length - 1];

  // daily series + a peer cohort index that follows the season but not this merchant's dip
  const daily: Facts["sales"]["daily"] = [];
  let cohortBase = 100;
  for (let ago = DAYS; ago >= 1; ago--) {
    const d = dayStart(ago);
    const rev = sum(ok.filter((x) => x.ago === ago).map((x) => x.t.amount));
    cohortBase = 100 * (1 + 0.08 * Math.sin((DAYS - ago) / 29)) * (0.97 + rnd() * 0.06);
    daily.push({
      date: `${d.getDate()}/${d.getMonth() + 1}`,
      revenue: rev,
      cohortIndex: Math.round(cohortBase),
    });
  }
  const cohortNow = sum(daily.slice(-7).map((x) => x.cohortIndex));
  const cohortBefore = sum(daily.slice(-14, -7).map((x) => x.cohortIndex));

  // heatmap over the last eight weeks
  const heat: number[][] = Array.from({ length: 7 }, () => Array(24).fill(0));
  ok.filter((x) => x.ago <= 56).forEach((x) => {
    heat[x.d.getDay()][x.d.getHours()] += x.t.amount;
  });
  // peak measured over a two hour window so one noisy cell cannot win
  let peakD = 0, peakH = 0, peakV = -1;
  heat.forEach((row, di) => {
    for (let hi = 0; hi < 23; hi++) {
      const v = row[hi] + row[hi + 1];
      if (v > peakV) { peakV = v; peakD = di; peakH = hi; }
    }
  });

  const changePct = r1(pct(revLast7, revPrev7));
  const ticketChangePct = r1(pct(ticketNow, ticketBefore));
  const countChangePct = r1(pct(last7.length, prev7.length));

  const rootCause =
    countChangePct >= -4 && ticketChangePct < -8
      ? `Footfall held up. Each bill got smaller, so the loss is basket size, not customers.`
      : countChangePct < -8 && ticketChangePct >= -7
      ? `Bill size held up. Fewer people paid, so the loss is footfall, not pricing.`
      : `Both footfall and basket size moved, with ${worstBand.label.toLowerCase()} carrying most of the decline.`;

  /* ---------------- 2. purchasing power ---------------- */
  const weekOf = (dom: number) => (dom <= 7 ? 0 : dom <= 14 ? 1 : dom <= 21 ? 2 : 3);
  const wLabels = ["1st–7th", "8th–14th", "15th–21st", "22nd–month end"];
  const weeks = wLabels.map((label, i) => {
    const g = ok.filter((x) => weekOf(x.d.getDate()) === i);
    const rev = sum(g.map((x) => x.t.amount));
    return { label, avgTicket: g.length ? Math.round(rev / g.length) : 0, revenue: rev, txns: g.length };
  });
  const restAvg = weeks.slice(1).reduce((a, w) => a + w.avgTicket, 0) / 3;
  const paydayMultiple = r1(weeks[0].avgTicket / Math.max(1, restAvg));

  const paydayTxns = ok.filter((x) => weekOf(x.d.getDate()) === 0);
  const topBandPayday = (() => {
    const edges = [0.5, 1, 2, 4, 8].map((m) => p.baseTicket * m);
    const counts = edges.map((e, i) =>
      paydayTxns.filter((x) => x.t.amount >= e && (i === edges.length - 1 || x.t.amount < edges[i + 1])).length
    );
    const bi = counts.indexOf(Math.max(...counts));
    return `${inrShort(edges[bi])}–${bi === edges.length - 1 ? inrShort(p.maxTicket) : inrShort(edges[bi + 1])}`;
  })();

  /* ---------------- 3. customers + churn radar ---------------- */
  type C = { visits: number; spend: number; last: number; first: number; bounces: number; refunds: number; dom: number[] };
  const blank = (): C => ({ visits: 0, spend: 0, last: 1e9, first: -1, bounces: 0, refunds: 0, dom: Array(32).fill(0) });
  const map = new Map<string, C>();
  [...ok, ...refunded].forEach((x) => {
    const c = map.get(x.t.customer_vpa_hash) ?? blank();
    c.visits++;
    if (x.t.status === "SUCCESS") {
      c.spend += x.t.amount;
      c.dom[x.d.getDate()] += x.t.amount;
    } else {
      c.refunds++;
    }
    c.last = Math.min(c.last, x.ago);
    c.first = Math.max(c.first, x.ago);
    map.set(x.t.customer_vpa_hash, c);
  });
  // a bounce is the signal that matters most for lending against a counter history
  failed.filter((x) => x.t.failure_reason === "INSUFFICIENT_FUNDS").forEach((x) => {
    const c = map.get(x.t.customer_vpa_hash) ?? blank();
    c.bounces++;
    if (c.first < 0) { c.first = x.ago; c.last = Math.min(c.last, x.ago); }
    map.set(x.t.customer_vpa_hash, c);
  });
  const all = [...map.values()];
  // a customer's own rhythm: average days between their visits
  const gapOf = (c: C) => (c.visits > 1 ? (c.first - c.last) / (c.visits - 1) : 999);

  const loyalists = all.filter(
    (c) => c.visits >= p.minVisitsRegular && c.last <= p.churnWindowDays
  );
  const oneTimers = all.filter((c) => c.visits === 1);
  // at risk: a regular who has broken their own cadence and crossed the category window
  const atRiskList = all.filter(
    (c) => c.visits >= p.minVisitsRegular && c.last >= p.churnWindowDays && c.last >= gapOf(c) * 2.2
  );
  const revenueAtRisk = Math.round(
    sum(atRiskList.map((c) => (c.spend / Math.max(30, c.first - c.last)) * 30))
  );
  const loyalistRevenueShare = Math.round(
    (sum(loyalists.map((c) => c.spend)) / Math.max(1, sum(all.map((c) => c.spend)))) * 100
  );
  const avgGapDays = Math.round(
    sum(loyalists.map((c) => (c.first - c.last) / Math.max(1, c.visits - 1))) / Math.max(1, loyalists.length)
  );

  const spendSorted = [...all].sort((a, b) => b.spend - a.spend);
  const atRiskOf = (c: C) =>
    c.visits >= p.minVisitsRegular && c.last >= p.churnWindowDays && c.last >= gapOf(c) * 2.2;
  const grandTotal = Math.max(1, sum(all.map((c) => c.spend)));
  const tierOf = (from: number, to: number, label: string): SpendTier => {
    const g = spendSorted.slice(Math.floor(all.length * from), Math.floor(all.length * to));
    const total = sum(g.map((c) => c.spend));
    const visits = sum(g.map((c) => c.visits));
    return {
      label,
      count: g.length,
      avgSpend: Math.round(g.length ? total / g.length : 0),
      totalSpend: Math.round(total),
      revenueSharePct: Math.round((total / grandTotal) * 100),
      avgVisits: Math.round((g.length ? visits / g.length : 0) * 10) / 10,
      avgTicket: Math.round(visits ? total / visits : 0),
      atRisk: g.filter(atRiskOf).length,
      minSpend: Math.round(g.length ? g[g.length - 1].spend : 0),
      maxSpend: Math.round(g.length ? g[0].spend : 0),
    };
  };
  const tiers = [tierOf(0, 0.1, "Top 10%"), tierOf(0.1, 0.4, "Next 30%"), tierOf(0.4, 1, "Bottom 60%")];

  const raws: CustomerRaw[] = [...map.entries()].map(([hash, c]) => ({
    hash, visits: c.visits, spend: c.spend, firstAgo: c.first, lastAgo: c.last,
    bounces: c.bounces, refunds: c.refunds, domCounts: c.dom,
  }));
  const scored = raws.map((r) => buildProfile(r, p.baseTicket)).sort((a, b) => b.score - a.score);
  // sample across each band rather than skimming the top of it, or every
  // medium and high customer shows the merchant an identical score
  const sample = <T,>(arr: T[], n: number) => {
    if (arr.length <= n) return arr;
    const step = (arr.length - 1) / (n - 1);
    return Array.from({ length: n }, (_, i) => arr[Math.round(i * step)]);
  };
  const low = sample(scored.filter((x) => x.band === "LOW"), 8);
  const med = sample(scored.filter((x) => x.band === "MEDIUM"), 6);
  const highAll = scored.filter((x) => x.band === "HIGH");
  // lead with the people who have actually bounced: that is the case the
  // merchant most needs the gatekeeper to catch
  const bounced = highAll.filter((x) => x.bounces > 0).sort((a, b) => b.bounces - a.bounces);
  const high = [...bounced.slice(0, 3), ...sample(highAll.filter((x) => x.bounces === 0), 3)];
  const profiles = [...low, ...med, ...high].sort((a, b) => b.score - a.score);

  /* ---------------- 4. smart offer ---------------- */
  const deadBand = bands
    .map(([label, a, b, k]) => ({
      k,
      label: `${label} ${bandLabel(a, b)}`,
      rev: sum(ok.filter((x) => x.ago <= 28 && x.d.getHours() >= a && x.d.getHours() <= b).map((x) => x.t.amount)),
    }))
    .sort((x, y) => x.rev - y.rev)[0];

  const targetChurn = atRiskList.length >= 20;
  const targetCount = targetChurn ? atRiskList.length : Math.round(loyalists.length * 0.4);
  const minSpend = Math.round((ticketNow * 1.45) / 50) * 50;
  const cashback = Math.max(10, Math.round((minSpend * 0.04) / 10) * 10);
  const redemption = 0.28;
  const projectedRecovery = Math.round(targetCount * redemption * minSpend);
  const recoveredMargin = Math.round(projectedRecovery * p.marginPct);
  const cost = Math.round(targetCount * redemption * cashback);
  const netGain = recoveredMargin - cost;

  /* ---------------- 5. refund leak detector ---------------- */
  // measured over three weeks against the seven before, so the rate is not read off a dozen events
  const ref30 = refunded.filter((x) => inWin(x, 1, 21));
  const refB = refunded.filter((x) => inWin(x, 1, 90)); // breakdowns need a bigger sample than the rate does
  const nowRef = ref30.length;
  const nowOk = ok.filter((x) => inWin(x, 1, 21)).length;
  const rNow = (nowRef / Math.max(1, nowOk + nowRef)) * 100;
  const baseRef = refunded.filter((x) => inWin(x, 22, 63));
  const baseOk = ok.filter((x) => inWin(x, 22, 63));
  const rBefore = (baseRef.length / Math.max(1, baseOk.length + baseRef.length)) * 100;

  const hourBands: [number, number][] = [[6, 9], [9, 12], [12, 15], [15, 18], [18, 21], [21, 23]];
  const refByHour: Bucket[] = hourBands.map(([a, b]) => ({
    label: bandLabel(a, b),
    value: refB.filter((x) => x.d.getHours() >= a && x.d.getHours() < b).length,
  }));
  const hotspot = [...refByHour].sort((a, b) => b.value - a.value)[0];
  const hotspotHours = hourBands[refByHour.indexOf(hotspot)] ?? hourBands[0];
  const hotspotShare = Math.round((hotspot.value / Math.max(1, refB.length)) * 100);

  const bandEdges = [0, p.baseTicket * 0.3, p.baseTicket * 1.15, p.baseTicket * 3, Infinity];
  const refByBand: Bucket[] = bandEdges.slice(0, -1).map((lo, i) => {
    const hi = bandEdges[i + 1];
    return {
      label: hi === Infinity ? `${inrShort(lo)}+` : `${inrShort(lo)}–${inrShort(hi)}`,
      value: refB.filter((x) => x.t.amount >= lo && x.t.amount < hi).length,
    };
  });
  const topBand = [...refByBand].sort((a, b) => b.value - a.value)[0];
  const refByReason: Bucket[] = (["WRONG_ITEM", "DEFECTIVE", "DUPLICATE_CHARGE"] as const).map((r) => ({
    label: r.replace("_", " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()),
    value: refB.filter((x) => x.t.refund_reason === r).length,
  }));

  /* ---------------- 6. failed transactions ---------------- */
  const f7 = failed.filter((x) => inWin(x, 1, 7));
  const f14 = failed.filter((x) => inWin(x, 1, 21)); // wider window so the hour pattern is stable
  const fy = failed.filter((x) => x.ago === 1);
  const technical = f14.filter((x) => x.t.failure_reason === "BANK_TIMEOUT").length;
  const congestion = f14.filter((x) => x.t.failure_reason === "USER_DROPPED").length;
  const insufficient = f14.filter((x) => x.t.failure_reason === "INSUFFICIENT_FUNDS").length;
  const failByHour: Bucket[] = hourBands.map(([a, b]) => ({
    label: bandLabel(a, b),
    value: f14.filter((x) => x.d.getHours() >= a && x.d.getHours() < b).length,
    sub: inrShort(sum(f14.filter((x) => x.d.getHours() >= a && x.d.getHours() < b).map((x) => x.t.amount))),
  }));
  const failPeak = [...failByHour].sort((a, b) => b.value - a.value)[0];
  const failPeakHours = hourBands[failByHour.indexOf(failPeak)] ?? hourBands[0];
  const topBandIdx = refByBand.indexOf([...refByBand].sort((a, b) => b.value - a.value)[0]);

  const nextPayout = new Date();
  nextPayout.setDate(nextPayout.getDate() + 1);

  return {
    merchant: {
      merchant_id: p.merchant_id,
      name: p.name,
      owner: p.owner,
      category: p.category,
      area: p.area,
      initials: p.initials,
      cohortLabel: p.cohortLabel,
      cohortSize: p.cohortSize,
      cohortKind: p.cohortKind,
      cohortKm: p.cohortKm,
    },
    asOf: dayStart(0).toDateString(),
    range: {
      from: dayStart(DAYS).toDateString(),
      to: dayStart(1).toDateString(),
      days: DAYS,
      txns: txns.length,
    },

    sales: {
      yesterday: sum(yest.map((x) => x.t.amount)),
      last7: revLast7,
      prev7: revPrev7,
      changePct,
      cohortChangePct: r1(pct(cohortNow, cohortBefore)),
      ticketNow: Math.round(ticketNow),
      ticketBefore: Math.round(ticketBefore),
      ticketChangePct,
      countNow: last7.length,
      countBefore: prev7.length,
      countChangePct,
      worstBand,
      steadyBand,
      rootCause,
      daily,
      heat,
      peakHourLabel: `${DOW[peakD]} ${bandLabel(peakH, peakH + 2)}`,
    },

    payday: {
      weeks,
      paydayMultiple,
      paydayAvgTicket: weeks[0].avgTicket,
      restAvgTicket: Math.round(restAvg),
      topBandPayday,
      recommendation:
        paydayMultiple >= 1.6
          ? `Push high-margin stock and EMI offers in the 1st–7th window. Move value packs and small baskets to the last ten days.`
          : `Spending is fairly even across the month. Hold pricing steady and use the 1st–7th lift for bulk packs rather than premium stock.`,
    },

    customers: {
      total: all.length,
      loyalists: loyalists.length,
      oneTimers: oneTimers.length,
      atRisk: atRiskList.length,
      revenueAtRisk,
      loyalistRevenueShare,
      avgGapDays,
      tiers,
      profiles,
    },

    offer: {
      target: targetChurn ? "At-risk regulars" : `${deadBand.label} walk-ins`,
      targetCount,
      headline: targetChurn
        ? `Flat ${inr(cashback)} back on ${inr(minSpend)}+ for ${targetCount} regulars who stopped coming`
        : `Flat ${inr(cashback)} back on ${inr(minSpend)}+ during ${deadBand.label}`,
      rule: `${inr(cashback)} cashback, minimum bill ${inr(minSpend)}, one use per customer`,
      redemption,
      marginPct: p.marginPct,
      cost,
      projectedRecovery,
      recoveredMargin,
      netGain,
      roi: r1(netGain / Math.max(1, cost)),
      window: targetChurn ? "This weekend" : deadBand.label,
    },

    refunds: {
      rateNow: r1(rNow),
      rateBefore: r1(rBefore),
      multiple: r1(rNow / Math.max(0.01, rBefore)),
      count: ref30.length,
      value: sum(ref30.map((x) => x.t.amount)),
      byHour: refByHour,
      byBand: refByBand,
      byReason: refByReason,
      hotspot: hotspot.label,
      hotspotShare,
      finding: `${hotspotShare}% of refunds land in ${hotspot.label}, concentrated on ${topBand.label} bills. That is a rush-hour handover pattern, not a product fault.`,
    },

    failed: {
      count7: f7.length,
      lostValue7: sum(f7.map((x) => x.t.amount)),
      yesterdayCount: fy.length,
      yesterdayLost: sum(fy.map((x) => x.t.amount)),
      technical,
      congestion,
      insufficient,
      byHour: failByHour,
      peakHourLabel: failPeak.label,
      finding:
        technical >= congestion
          ? `Most drop-offs are bank timeouts in ${failPeak.label}. Send a fallback payment link instead of losing the sale.`
          : `Most drop-offs are customers abandoning mid-payment in ${failPeak.label}. That is counter congestion, not a bank problem.`,
    },

    keys: {
      worstBand: { k: worstBand.k, from: worstBand.from, to: worstBand.to, changePct: worstBand.changePct },
      steadyBand: { k: steadyBand.k, from: steadyBand.from, to: steadyBand.to, changePct: steadyBand.changePct },
      peak: { day: peakD, from: peakH, to: peakH + 2 },
      cause:
        countChangePct >= -4 && ticketChangePct < -8 ? "basket"
        : countChangePct < -8 && ticketChangePct >= -7 ? "footfall"
        : "mixed",
      offer: {
        churn: targetChurn, cashback, minSpend, count: targetCount,
        deadBand: targetChurn ? undefined : deadBand.k,
      },
      refundHotspot: {
        from: hotspotHours[0], to: hotspotHours[1], sharePct: hotspotShare,
        lo: bandEdges[topBandIdx], hi: bandEdges[topBandIdx + 1],
      },
      failPeak: { from: failPeakHours[0], to: failPeakHours[1] },
      failTechnical: technical >= congestion,
      paydayStrong: paydayMultiple >= 1.6,
    } as Keys,

    cash: {
      pendingSettlement: sum(yest.map((x) => x.t.amount)),
      nextPayout: `${nextPayout.getDate()} ${nextPayout.toLocaleString("en-IN", { month: "short" })}`,
    },
  };
}

export { DOW, DOW_S };
