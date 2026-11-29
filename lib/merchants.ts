import type { Merchant } from "./types";

export interface Profile extends Merchant {
  seed: number;
  baseTxns: number;
  baseTicket: number;
  ticketSigma: number;
  minTicket: number;
  maxTicket: number;
  paydayLift: number;
  hourShape: number[];                 // 0..23
  dayShape: number[];                  // Sun..Sat
  repeatShare: number;                 // share of sales coming from regulars
  regularsFrac: number;                // regulars as a share of the customer pool
  poolSize: number;
  refundRateBase: number;
  refundRateRecent: number;
  failRateBase: number;
  failRateRecent: number;
  refundHotHours: number[];
  refundHotDays: number[];             // Sun..Sat
  modeMix: { UPI: number; Card: number; Wallet: number };

  /* churn radar, tuned per category */
  churnCount: number;                  // how many regulars go quiet
  churnSilence: [number, number];      // days they have been silent
  churnWindowDays: number;             // silence that counts as at-risk for this category
  minVisitsRegular: number;            // visits needed before churn is meaningful
  marginPct: number;                   // gross margin, used to keep offers margin safe
  timeoutBias: number;                 // how much of this category's failure mix is technical

  /* the planted recent anomaly */
  recentTicketShift: number;           // ticket multiplier in the last 7 days
  recentBandTicket: number;            // extra ticket multiplier inside the decline band
  recentCountShift: number;            // volume multiplier in the last 7 days
  recentBandDrop: number;              // share of decline-band sales that disappear
  declineHours: [number, number];
}

export const PROFILES: Profile[] = [
  {
    merchant_id: "MID_RAMESH_KR",
    name: "Ramesh Kirana Store",
    owner: "Ramesh Gupta",
    category: "Kirana and general store",
    area: "Andheri West, Mumbai",
    initials: "RK",
    cohortLabel: "kirana stores within 1 km",
    cohortSize: 62,
    cohortKind: "kirana" as const,
    cohortKm: 1,
    seed: 777001,
    baseTxns: 44,
    baseTicket: 430,
    ticketSigma: 0.56,
    minTicket: 30,
    maxTicket: 2500,
    paydayLift: 1.35,
    hourShape: [0, 0, 0, 0, 0, 0, 3, 9, 13, 14, 11, 9, 7, 6, 3, 2, 4, 9, 15, 18, 13, 6, 1, 0],
    dayShape: [1.18, 0.9, 0.88, 0.92, 0.96, 1.08, 1.34],
    repeatShare: 0.68,
    regularsFrac: 0.18,
    poolSize: 980,
    refundRateBase: 0.0041,
    refundRateRecent: 0.013,
    failRateBase: 0.042,
    failRateRecent: 0.091,
    refundHotHours: [18, 19, 20],
    refundHotDays: [0, 6],
    modeMix: { UPI: 0.79, Card: 0.06, Wallet: 0.15 },
    churnCount: 48,
    churnSilence: [27, 36],
    churnWindowDays: 25,
    minVisitsRegular: 8,
    marginPct: 0.17,
    timeoutBias: 0.28,
    // kirana keeps its footfall but every basket gets smaller
    recentTicketShift: 0.78,
    recentBandTicket: 0.72,
    recentCountShift: 1.14,
    recentBandDrop: 0.03,
    declineHours: [18, 21],
  },
  {
    merchant_id: "MID_SHARMA_EL",
    name: "Sharma Electronics",
    owner: "Vikas Sharma",
    category: "Consumer electronics",
    area: "Lamington Road, Mumbai",
    initials: "SE",
    cohortLabel: "electronics retailers within 2 km",
    cohortSize: 38,
    cohortKind: "electronics" as const,
    cohortKm: 2,
    seed: 20261129,
    baseTxns: 18,
    baseTicket: 7400,
    ticketSigma: 0.78,
    minTicket: 500,
    maxTicket: 45000,
    paydayLift: 2.6,
    hourShape: [0, 0, 0, 0, 0, 0, 0, 0, 2, 5, 9, 11, 10, 7, 6, 7, 9, 12, 16, 18, 15, 8, 2, 0],
    dayShape: [1.15, 0.72, 0.82, 0.88, 0.95, 1.28, 1.46],
    repeatShare: 0.4,
    regularsFrac: 0.1,
    poolSize: 1450,
    refundRateBase: 0.014,
    refundRateRecent: 0.032,
    failRateBase: 0.055,
    failRateRecent: 0.098,
    refundHotHours: [19, 20, 21],
    refundHotDays: [5, 6],
    modeMix: { UPI: 0.58, Card: 0.33, Wallet: 0.09 },
    churnCount: 29,
    churnSilence: [64, 80],
    churnWindowDays: 60,
    minVisitsRegular: 5,
    marginPct: 0.12,
    timeoutBias: 0.62,
    // electronics loses footfall, not basket size
    recentTicketShift: 1.02,
    recentBandTicket: 1.0,
    recentCountShift: 0.82,
    recentBandDrop: 0.26,
    declineHours: [18, 21],
  },
];

export const byId = (id: string) => PROFILES.find((p) => p.merchant_id === id) ?? PROFILES[0];
