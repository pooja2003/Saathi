export type PaymentMode = "UPI" | "Card" | "Wallet";
export type TxnStatus = "SUCCESS" | "FAILED" | "REFUNDED";
export type FailureReason = "BANK_TIMEOUT" | "USER_DROPPED" | "INSUFFICIENT_FUNDS" | "NONE";
export type RefundReason = "WRONG_ITEM" | "DEFECTIVE" | "DUPLICATE_CHARGE" | "NONE";

export interface Txn {
  txn_id: string;
  merchant_id: string;
  timestamp: string;
  amount: number;
  customer_vpa_hash: string;
  payment_mode: PaymentMode;
  status: TxnStatus;
  failure_reason: FailureReason;
  refund_reason: RefundReason;
}

export interface Merchant {
  merchant_id: string;
  name: string;
  owner: string;
  category: string;
  area: string;
  initials: string;
  cohortLabel: string;   // the peer group used for benchmarking
  cohortSize: number;
  cohortKind: "kirana" | "electronics";
  cohortKm: number;
}

export interface Bucket { label: string; value: number; sub?: string }

/** A spend band of the customer base, with enough detail to be worth opening. */
export interface SpendTier {
  label: string;
  count: number;
  avgSpend: number;
  totalSpend: number;
  revenueSharePct: number;
  avgVisits: number;
  avgTicket: number;
  atRisk: number;
  minSpend: number;
  maxSpend: number;
}

export type RiskBand = "LOW" | "MEDIUM" | "HIGH";

/** One customer, as seen through this merchant's counter only. */
export interface CustomerProfile {
  id: string;
  name: string;        // as UPI returns it on this merchant's own collections
  vpa: string;
  visits: number;
  spend: number;
  tenureDays: number;
  lastSeenDays: number;
  bounces: number;
  refunds: number;
  avgTicket: number;
  score: number;
  band: RiskBand;
  maxEligible: number;
  parts: { tenure: number; frequency: number; value: number; reliability: number; recency: number };
  payday: { from: number; to: number; sharePct: number; debitDay: number };
}

export type BandKey = "morning" | "afternoon" | "evening";

/**
 * Raw keys behind the engine's English prose, so the UI can build the same
 * sentence in Hindi or Marathi instead of translating finished strings.
 */
export interface Keys {
  worstBand: { k: BandKey; from: number; to: number; changePct: number };
  steadyBand: { k: BandKey; from: number; to: number; changePct: number };
  peak: { day: number; from: number; to: number };
  cause: "basket" | "footfall" | "mixed";
  offer: { churn: boolean; cashback: number; minSpend: number; count: number; deadBand?: BandKey };
  refundHotspot: { from: number; to: number; sharePct: number; lo: number; hi: number };
  failPeak: { from: number; to: number };
  failTechnical: boolean;
  paydayStrong: boolean;
}

/** Every number the UI renders and the model is allowed to cite. Computed, never guessed. */
export interface Facts {
  merchant: Merchant;
  asOf: string;
  range: { from: string; to: string; days: number; txns: number };

  /** 1. Sales intelligence + root cause */
  sales: {
    yesterday: number;
    last7: number;
    prev7: number;
    changePct: number;
    cohortChangePct: number;
    ticketNow: number;
    ticketBefore: number;
    ticketChangePct: number;
    countNow: number;
    countBefore: number;
    countChangePct: number;
    worstBand: { label: string; changePct: number };
    steadyBand: { label: string; changePct: number };
    rootCause: string;
    daily: { date: string; revenue: number; cohortIndex: number }[];
    heat: number[][];            // 7 days x 24 hours, raw rupees
    peakHourLabel: string;
  };

  /** 2. Purchasing power + payday strategy */
  payday: {
    weeks: { label: string; avgTicket: number; revenue: number; txns: number }[];
    paydayMultiple: number;
    paydayAvgTicket: number;
    restAvgTicket: number;
    topBandPayday: string;
    recommendation: string;
  };

  /** 3. Repeat customers + churn radar */
  customers: {
    total: number;
    loyalists: number;
    oneTimers: number;
    atRisk: number;
    revenueAtRisk: number;
    loyalistRevenueShare: number;
    avgGapDays: number;
    tiers: SpendTier[];
    profiles: CustomerProfile[];
  };

  /** 4. Smart offers */
  offer: {
    target: string;
    targetCount: number;
    headline: string;
    rule: string;
    redemption: number;
    marginPct: number;
    cost: number;
    projectedRecovery: number;
    recoveredMargin: number;
    netGain: number;
    roi: number;
    window: string;
  };

  /** 5. Refund leak detector */
  refunds: {
    rateNow: number;
    rateBefore: number;
    multiple: number;
    count: number;
    value: number;
    byHour: Bucket[];
    byBand: Bucket[];
    byReason: Bucket[];
    hotspot: string;
    hotspotShare: number;
    finding: string;
  };

  /** 6. Failed transactions */
  failed: {
    count7: number;
    lostValue7: number;
    yesterdayCount: number;
    yesterdayLost: number;
    technical: number;
    congestion: number;
    insufficient: number;
    byHour: Bucket[];
    peakHourLabel: string;
    finding: string;
  };

  keys: Keys;

  /** Settlement / cash */
  cash: {
    pendingSettlement: number;
    nextPayout: string;
  };
}

export interface BriefCard {
  id: string;
  kind: "dip" | "payday" | "churn" | "offer" | "refund" | "failed";
  tag: string;
  tone: "bad" | "warn" | "good" | "info";
  title: string;
  body: string;
  metric?: string;
  metricLabel?: string;
  action?: string;
}
