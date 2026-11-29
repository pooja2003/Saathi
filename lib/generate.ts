import { mulberry32, lognormal } from "./rng";
import type { Profile } from "./merchants";
import type { Txn, PaymentMode, FailureReason, RefundReason } from "./types";

export const DAYS = 182; // six months

function hash(n: number) {
  // stable, irreversible-looking customer token. No VPA is ever stored.
  let h = 2166136261 ^ n;
  h = Math.imul(h ^ (h >>> 13), 16777619);
  h = Math.imul(h ^ (h >>> 7), 16777619);
  return "vpa_" + (h >>> 0).toString(16).padStart(8, "0");
}

function weightedIndex(weights: number[], r: number) {
  const total = weights.reduce((a, b) => a + b, 0);
  let x = r * total;
  for (let i = 0; i < weights.length; i++) {
    x -= weights[i];
    if (x <= 0) return i;
  }
  return weights.length - 1;
}

/** midnight of the day that is `ago` days before today, in local time */
export function dayStart(ago: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ago);
  return d;
}

export function generate(p: Profile): Txn[] {
  const rnd = mulberry32(p.seed);
  const txns: Txn[] = [];

  const regularsPool = Math.max(40, Math.round(p.poolSize * p.regularsFrac));
  // the regulars who go quiet, silent for long enough to break their own cadence
  const churned = new Set<number>();
  while (churned.size < Math.min(p.churnCount, regularsPool - 1)) {
    churned.add(Math.floor(rnd() * regularsPool));
  }
  const churnDay: Record<number, number> = {};
  const [cs0, cs1] = p.churnSilence;
  churned.forEach((c) => (churnDay[c] = cs0 + Math.floor(rnd() * (cs1 - cs0 + 1))));

  // a minority of regulars run their account close to empty, which is what a
  // trust score has to be able to see
  const shaky = new Set<number>();
  while (shaky.size < Math.min(14, Math.floor(regularsPool * 0.09))) {
    shaky.add(Math.floor(rnd() * regularsPool));
  }

  const refundBand: [number, number] = [p.baseTicket * 0.3, p.baseTicket * 1.15];
  const modes: PaymentMode[] = ["UPI", "Card", "Wallet"];
  const modeW = [p.modeMix.UPI, p.modeMix.Card, p.modeMix.Wallet];

  let seq = 0;

  for (let ago = DAYS; ago >= 1; ago--) {
    const date = dayStart(ago);
    const dow = date.getDay();
    const dom = date.getDate();
    const isPayday = dom >= 1 && dom <= 7;
    const isRecent = ago <= 7;        // the sales anomaly
    const isRecentOps = ago <= 21;    // refunds and failures run hot for longer
    const isPrev = ago > 7 && ago <= 14;

    // seasonal drift so the six month line is not flat
    const drift = 1 + 0.1 * Math.sin((DAYS - ago) / 29);

    let count =
      p.baseTxns *
      p.dayShape[dow] *
      drift *
      (isPayday ? 1.12 : 1) *
      (isRecent ? p.recentCountShift : 1) *
      (0.94 + rnd() * 0.12);
    count = Math.max(3, Math.round(count));

    for (let i = 0; i < count; i++) {
      const hour = weightedIndex(p.hourShape, rnd());
      const minute = Math.floor(rnd() * 60);
      const inDeclineBand = hour >= p.declineHours[0] && hour <= p.declineHours[1];

      // part of the decline band simply stops happening in the recent window
      if (isRecent && inDeclineBand && rnd() < p.recentBandDrop) continue;

      // ticket size
      let mean = p.baseTicket * (isPayday ? p.paydayLift : 1);
      if (isRecent) mean *= p.recentTicketShift * (inDeclineBand ? p.recentBandTicket : 1);
      let amount = Math.round(lognormal(rnd, mean, p.ticketSigma));
      amount = Math.min(p.maxTicket, Math.max(p.minTicket, amount));
      amount = amount > 2000 ? Math.round(amount / 10) * 10 : amount;

      // who paid
      const fromRegular = rnd() < p.repeatShare;
      let cid: number;
      if (fromRegular) {
        cid = Math.floor(rnd() * regularsPool);
        if (churned.has(cid) && ago < churnDay[cid]) {
          // this regular has stopped coming, hand the sale to someone else
          cid = regularsPool + Math.floor(rnd() * (p.poolSize - regularsPool));
        }
      } else {
        cid = regularsPool + Math.floor(rnd() * (p.poolSize - regularsPool));
      }

      const mode = modes[weightedIndex(modeW, rnd())];

      // failures
      const failRate = isRecentOps ? p.failRateRecent : p.failRateBase;
      const peakBoost = inDeclineBand ? 1.9 : 1;
      const tight = fromRegular && shaky.has(cid);
      let status: Txn["status"] = "SUCCESS";
      let failure_reason: FailureReason = "NONE";
      let refund_reason: RefundReason = "NONE";

      if (rnd() < failRate * peakBoost * (tight ? 3.4 : 1)) {
        status = "FAILED";
        const r = rnd();
        if (tight && r < 0.72) {
          failure_reason = "INSUFFICIENT_FUNDS";
        } else {
          // technical drops scale with ticket size and UPI share, congestion with the rush
          const pTimeout = p.timeoutBias * (mode === "UPI" ? 1.15 : 0.7);
          if (r < pTimeout) failure_reason = "BANK_TIMEOUT";
          else if (r < pTimeout + 0.78 * (1 - pTimeout)) failure_reason = "USER_DROPPED";
          else failure_reason = "INSUFFICIENT_FUNDS";
        }
      } else {
        // refunds
        const hotHour = p.refundHotHours.includes(hour);
        const hotDay = p.refundHotDays.includes(dow);
        const inBand = amount >= refundBand[0] && amount <= refundBand[1];
        let rr = isRecentOps ? p.refundRateRecent : p.refundRateBase;
        if (hotHour && hotDay) rr *= 2.4;
        else if (hotHour) rr *= 1.6;
        if (inBand) rr *= 1.7;
        if (rnd() < rr) {
          status = "REFUNDED";
          const r = rnd();
          refund_reason = r < 0.46 ? "WRONG_ITEM" : r < 0.78 ? "DEFECTIVE" : "DUPLICATE_CHARGE";
        }
      }

      const ts = new Date(date);
      ts.setHours(hour, minute, Math.floor(rnd() * 60), 0);

      txns.push({
        txn_id: `${p.merchant_id}_${(seq++).toString(36).padStart(5, "0")}`,
        merchant_id: p.merchant_id,
        timestamp: ts.toISOString(),
        amount,
        customer_vpa_hash: hash(cid * 7919 + p.seed),
        payment_mode: mode,
        status,
        failure_reason,
        refund_reason,
      });
    }
    void isPrev;
  }

  return txns.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
