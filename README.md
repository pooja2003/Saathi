# Saathi

An AI business partner built into the Paytm for Business app. It reads a merchant's
payment transactions and tells them what changed, why it changed, and what to do next.

Built for the Paytm Build for India AI Hackathon, Mumbai Edition.
Team Saathi — Pooja Tumma, Sachin Saxena.

---

## The constraint we set ourselves

Everything comes from payment transaction data. Timestamps, amounts, anonymised payer
tokens, payment mode, status, failure reason, refund reason. There is no inventory
screen, no SKU entry, no catalogue, and nothing the merchant has to type in. If an
insight cannot be derived from money moving across the counter, Saathi does not make it.

That constraint is the point. It means Saathi can ship on data Paytm already has.

---

## The one architectural decision that matters

**The analytics engine computes. The model only writes.**

Every number in the app is calculated deterministically in `lib/analytics.ts` from the
raw transaction set. The language model receives those computed numbers as a fact sheet
and is instructed never to invent, estimate or re-derive a figure.

Two consequences. Numbers cannot hallucinate. And if the model is slow, rate-limited or
unconfigured, the app falls back to a deterministic narrator and keeps working — the
demo never shows an empty card.

```
lib/merchants.ts   two merchant profiles and their behavioural parameters
lib/generate.ts    six months of transactions from a seeded generator
lib/analytics.ts   the intelligence engines, all pure functions
lib/splitpay.ts    Bharosa trust scoring, payday optimiser, UPI mandate logic
lib/narrate.ts     English, Hindi and Marathi copy, and the model fact sheet
lib/llm.ts         Groq or Mistral client, 12s timeout, fails soft to null
app/api/brief      the morning headline
app/api/ask        grounded question answering
```

The generator is seeded, so the dataset is identical on every load and every machine.
Nothing is hand-typed into the UI.

---

## Intelligence modules

1. **Sales root cause.** Separates a revenue change into basket size versus footfall,
   compares each time band against its own four-week average, and benchmarks against an
   aggregated peer group of nearby merchants in the same category.
2. **Purchasing power.** Average bill across the four weeks of the month, and what to
   stock when.
3. **Churn radar.** Groups anonymised payer tokens into regulars, one-timers and at-risk.
   A customer counts as at-risk only when their silence exceeds both the category window
   and twice their own normal visit gap.
4. **Smart offers.** A margin-safe offer sized from the merchant's own average bill, with
   cost, recovered sales, recovered margin and net gain shown before launch.
5. **Refund leak detector.** Refund rate against baseline, broken down by hour, bill size
   and stated reason, separating operational error from product fault.
6. **Failed payments.** Splits bank timeouts, which are technical, from customers
   abandoning mid-payment, which is counter congestion, and prices both in rupees.
7. **Split-Pay.** See below.

---

## Split-Pay — trusted instalments on UPI Autopay

High-ticket sales to walk-in customers who have no credit card, settled through NPCI
UPI Autopay e-mandates, risk-gated by the merchant's own transaction history.

- **Bharosa score (0–100).** A transparent weighted model over tenure, visit frequency,
  money spent at this shop, and payment reliability. Deliberately not a black box: the
  merchant is handing over stock on it, and under RBI's digital lending expectations a
  lender has to be able to explain a decision.
- **Payday optimiser.** Finds the three-day window carrying most of that customer's spend
  and schedules the debit just after it opens, while the salary is still in the account.
- **Mandate builder.** Flags whether each instalment sits under the ₹15,000 ceiling that
  UPI Autopay allows without re-authentication, and generates a real UPI mandate QR.
- **24-hour pre-debit notice**, as RBI requires, previewed as a WhatsApp message.

Default risk sits with the merchant, exactly as informal *udhaar* does today. Split-Pay
does not remove that risk; it structures, schedules and auto-collects against it.

---

## Two merchants

Switch between them in the header. They are deliberately different, so the engine has to
diagnose rather than recite.

- **Ramesh Kirana Store**, Andheri West. High frequency, small baskets. Its current
  problem is basket collapse with footfall intact, plus counter congestion.
- **Sharma Electronics**, Lamington Road. High ticket, strong payday spike. Its current
  problem is footfall loss with bill size intact, plus high-value bank timeouts.

Same engine, opposite diagnosis.

---

## Languages

English, Hindi and Marathi, all three in native script. Sentences are built from raw
computed keys rather than translated from finished English strings, so time phrases read
naturally: *Evening 5–9 PM* becomes *शाम 5–9 बजे* and *संध्याकाळी 5–9 वाजता*.

---

## Running it

```bash
npm install
cp .env.example .env.local     # optional, add a Groq key
npm run dev
```

Open http://localhost:3000. Responsive: sidebar and grid on a laptop, bottom nav and a
single column on a phone.

Without an API key everything works, with explanations written by the deterministic
narrator. With a key, the morning headline and Ask Saathi answers are generated live and
grounded in the computed fact sheet. A free Groq key: https://console.groq.com/keys

## Deploying

```bash
npx vercel
```

Then add `GROQ_API_KEY` under Settings → Environment Variables and redeploy.

---

## Privacy

Cohorts are grouped on an anonymised payment token, never on a name or phone number.
Peer benchmarks are aggregates over a stated cohort size and never expose an individual
merchant. Customer names shown in Split-Pay are the ones UPI already returns to the
merchant on their own collections.

---

## A note on the data

The transaction set is synthetic, generated by `lib/generate.ts` with behavioural
parameters per merchant. The analytics engine running over it is real. We shaped the
data; we did not hand-write the numbers the app displays.
