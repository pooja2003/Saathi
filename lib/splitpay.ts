import type { CustomerProfile, Facts, RiskBand } from "./types";

/** The NPCI ceiling for a UPI Autopay debit that needs no PIN after the one-time mandate. */
export const AUTOPAY_PIN_FREE_CAP = 15000;

export interface CustomerRaw {
  hash: string;
  visits: number;
  spend: number;
  firstAgo: number;        // days since their first payment here
  lastAgo: number;         // days since their most recent payment
  bounces: number;         // FAILED with INSUFFICIENT_FUNDS
  refunds: number;
  domCounts: number[];     // spend by day of month, index 1..31
}

/** A readable, masked handle. The real VPA is never stored or shown. */
export function maskedVpa(hash: string) {
  const h = hash.replace(/\D/g, "").padEnd(8, "7");
  return `${h.slice(0, 2)}∗∗∗∗${h.slice(2, 6)}@paytm`;
}

/* UPI returns the payer's registered name with every collection, so a merchant
   already holds this for their own sales. Saathi shows it rather than pretending
   otherwise. The cohort maths still keys on the token, never the name. */
const FIRST = [
  "Ramesh", "Sunita", "Amit", "Priya", "Rajesh", "Kavita", "Sanjay", "Meera", "Vikram", "Anjali",
  "Arun", "Deepa", "Imran", "Fatima", "Suresh", "Lata", "Prakash", "Neha", "Ganesh", "Shalini",
  "Yusuf", "Rekha", "Mahesh", "Pooja", "Nitin", "Swati", "Abdul", "Zainab", "Kiran", "Manish",
  "Sneha", "Rohit", "Asha", "Vijay", "Seema", "Farhan", "Divya", "Ashok", "Jyoti", "Harish",
  "Nilesh", "Sarika", "Tushar", "Vaishali", "Irfan", "Komal", "Dinesh", "Madhuri", "Sachin", "Bhavna",
];
const LAST = [
  "Sharma", "Patil", "Shah", "Desai", "Kulkarni", "Joshi", "Mehta", "Iyer", "Nair", "Reddy",
  "Gupta", "Singh", "Khan", "Shaikh", "Ansari", "Jadhav", "More", "Pawar", "Chavan", "Bhosale",
  "Parekh", "Trivedi", "Rao", "Menon", "Verma", "Agarwal", "Thakur", "Salunkhe", "Kadam", "Naik",
  "D\u2019Souza", "Fernandes", "Pereira", "Bhatt", "Chauhan", "Jain", "Kamat", "Sawant", "Gaikwad", "Rane",
];

export function payerName(hash: string) {
  let a = 0, b = 0;
  for (let i = 0; i < hash.length; i++) {
    a = (a * 31 + hash.charCodeAt(i)) >>> 0;
    b = (b * 131 + hash.charCodeAt(hash.length - 1 - i)) >>> 0;
  }
  return `${FIRST[a % FIRST.length]} ${LAST[b % LAST.length]}`;
}

/**
 * Bharosa score, 0-100. Deliberately a transparent weighted model: the merchant
 * is handing over goods on it, so every point has to be explainable.
 */
export function bharosa(c: CustomerRaw, categoryTicket: number) {
  // log curves, so a very frequent customer still outranks a frequent one
  // instead of everybody piling up on a saturated maximum
  const tenure = Math.min(24, (c.firstAgo / 180) * 24);
  const frequency = 24 * Math.min(1, Math.log1p(c.visits) / Math.log1p(45));
  const value = 18 * Math.min(1, Math.log1p(c.spend / categoryTicket) / Math.log1p(60));
  const reliability = Math.max(0, 28 - c.bounces * 11 - c.refunds * 4);
  const recency = c.lastAgo > 60 ? -8 : c.lastAgo > 30 ? -4 : 0;

  const score = Math.max(0, Math.min(100, Math.round(tenure + frequency + value + reliability + recency)));
  const band: RiskBand = score >= 70 ? "LOW" : score >= 45 ? "MEDIUM" : "HIGH";
  const factorOf = band === "LOW" ? 0.8 : band === "MEDIUM" ? 0.35 : 0;
  const maxEligible = Math.min(
    AUTOPAY_PIN_FREE_CAP * 6,
    Math.round((c.spend * factorOf) / 1000) * 1000
  );

  return {
    score, band, maxEligible,
    parts: {
      tenure: Math.round(tenure),
      frequency: Math.round(frequency),
      value: Math.round(value),
      reliability: Math.round(reliability),
      recency,
    },
  };
}

/**
 * When does this customer actually have money? Find the three day window of the
 * month carrying the most of their spend, then debit just after it opens, while
 * the salary is still in the account.
 */
export function paydayWindow(domCounts: number[]) {
  let best = 1, bestSum = -1;
  for (let d = 1; d <= 28; d++) {
    const sum = (domCounts[d] || 0) + (domCounts[d + 1] || 0) + (domCounts[d + 2] || 0);
    if (sum > bestSum) { bestSum = sum; best = d; }
  }
  const total = domCounts.reduce((a, b) => a + (b || 0), 0) || 1;
  return {
    from: best,
    to: Math.min(28, best + 2),
    sharePct: Math.round((bestSum / total) * 100),
    debitDay: Math.min(28, best + 1),
  };
}

export function buildProfile(c: CustomerRaw, categoryTicket: number): CustomerProfile {
  const b = bharosa(c, categoryTicket);
  const w = paydayWindow(c.domCounts);
  return {
    id: c.hash,
    name: payerName(c.hash),
    vpa: maskedVpa(c.hash),
    visits: c.visits,
    spend: Math.round(c.spend),
    tenureDays: c.firstAgo,
    lastSeenDays: c.lastAgo,
    bounces: c.bounces,
    refunds: c.refunds,
    avgTicket: Math.round(c.spend / Math.max(1, c.visits)),
    score: b.score,
    band: b.band,
    maxEligible: b.maxEligible,
    parts: b.parts,
    payday: w,
  };
}

/* ------------------------- plans and mandates ------------------------- */

export type MandateStatus = "PENDING" | "ACTIVE" | "REMINDER_SENT" | "COLLECTED" | "AT_RISK";

export interface Mandate {
  id: string;
  customerId: string;
  vpa: string;
  item: string;
  total: number;
  upfront: number;
  months: number;
  installment: number;
  fee: number;
  debitDay: number;
  paid: number;              // installments already collected
  status: MandateStatus;
  createdAgo: number;        // days ago, for the seeded ones
}

export function installmentOf(total: number, upfront: number, months: number, fee: number) {
  const financed = Math.max(0, total - upfront) + fee;
  return Math.ceil(financed / Math.max(1, months) / 10) * 10;
}

export function pinFree(installment: number) {
  return installment <= AUTOPAY_PIN_FREE_CAP;
}

/** The string the mandate QR encodes. Real UPI mandate shape, a demo payee address. */
export function mandateUri(m: {
  payeeName: string; item: string; installment: number; months: number; debitDay: number;
}) {
  const vpa = m.payeeName.toLowerCase().replace(/[^a-z]/g, "").slice(0, 18) + "@demo";
  const p = new URLSearchParams({
    pa: vpa,
    pn: m.payeeName,
    am: String(m.installment),
    cu: "INR",
    tn: `${m.item} Split-Pay ${m.months} months`,
    mode: "RECURRING",
    recur: "MONTHLY",
    recurtype: "ON",
    recurvalue: String(m.debitDay),
    validitystart: "today",
    validityend: `+${m.months}m`,
  });
  return `upi://mandate?${p.toString()}`;
}

export function nextDebitLabel(debitDay: number, paid: number) {
  const day = Math.min(debitDay, 28);
  const now = new Date();
  // read today before touching the date, or the roll-forward check always fails
  const rollForward = now.getDate() >= day ? 1 : 0;
  const d = new Date(now.getFullYear(), now.getMonth() + rollForward + paid, day);
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

/** Two plans already running, so the tracker is never empty on first load. */
export function seedMandates(facts: Facts): Mandate[] {
  const safe = facts.customers.profiles.filter((p) => p.band === "LOW").slice(0, 2);
  const electronics = facts.merchant.category.toLowerCase().includes("electronic");
  const specs = electronics
    ? [
        { item: "LG 43\" Smart TV", total: 30000, months: 3 },
        { item: "Voltas 1.5T Inverter AC", total: 36000, months: 3 },
      ]
    : [
        { item: "Festive grocery stock-up", total: 9000, months: 3 },
        { item: "Bulk oil and atta order", total: 7500, months: 3 },
      ];
  return safe.map((p, i) => {
    const s = specs[i] ?? specs[0];
    const installment = installmentOf(s.total, 0, s.months, 0);
    return {
      id: `MND${(i + 1).toString().padStart(3, "0")}`,
      customerId: p.id,
      vpa: p.vpa,
      item: s.item,
      total: s.total,
      upfront: 0,
      months: s.months,
      installment,
      fee: 0,
      debitDay: p.payday.debitDay,
      paid: i === 0 ? 1 : 2,
      status: "ACTIVE" as MandateStatus,
      createdAgo: 30 * (i + 1),
    };
  });
}
