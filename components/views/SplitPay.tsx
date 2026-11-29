"use client";
import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import type { Facts, CustomerProfile } from "@/lib/types";
import { type Lang, translator } from "@/lib/narrate";
import { Panel, Label, Figure, Button, Badge, Segmented, cx } from "../ui";
import { inr } from "@/lib/analytics";
import {
  AUTOPAY_PIN_FREE_CAP, installmentOf, pinFree, mandateUri, nextDebitLabel,
  type Mandate, type MandateStatus,
} from "@/lib/splitpay";

const BAND_TONE = { LOW: "pos", MEDIUM: "warn", HIGH: "neg" } as const;
// the verdict panel is filled in the band colour: this decides whether 30,000
// rupees of stock leaves the shop, it should not read as a quiet grey card
const BAND_FILL = { LOW: "bg-pos-container", MEDIUM: "bg-warn-container", HIGH: "bg-neg-container" } as const;
const BAND_ON   = { LOW: "text-pos-on", MEDIUM: "text-warn-on", HIGH: "text-neg-on" } as const;
const BAND_DOT  = { LOW: "bg-pos", MEDIUM: "bg-warn", HIGH: "bg-neg" } as const;

type BandFilter = "all" | "LOW" | "MEDIUM" | "HIGH" | "bounced";

export default function SplitPay({
  facts, lang, mandates, setMandates, nicknames, setNicknames,
}: {
  facts: Facts; lang: Lang; mandates: Mandate[]; setMandates: (m: Mandate[]) => void;
  nicknames: Record<string, string>; setNicknames: (n: Record<string, string>) => void;
}) {
  const t = translator(lang);
  const profiles = facts.customers.profiles;
  const electronics = facts.merchant.category.toLowerCase().includes("electronic");

  const [q, setQ] = useState("");
  const [sel, setSel] = useState<CustomerProfile | null>(null);
  const [item, setItem] = useState(electronics ? 'LG 43" Smart TV' : "Festive grocery stock-up");
  const [total, setTotal] = useState(electronics ? 30000 : 9000);
  const [upfront, setUpfront] = useState(0);
  const [months, setMonths] = useState(3);
  const [fee, setFee] = useState(0);
  const [debitDay, setDebitDay] = useState(5);
  const [qr, setQr] = useState<string | null>(null);
  const [pending, setPending] = useState<Mandate | null>(null);
  const [waFor, setWaFor] = useState<Mandate | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [openPlan, setOpenPlan] = useState<string | null>(null);
  const [filter, setFilter] = useState<BandFilter>("all");
  const [nameDraft, setNameDraft] = useState("");

  useEffect(() => {
    setSel(null); setQ(""); setQr(null); setPending(null); setWaFor(null);
    setItem(electronics ? 'LG 43" Smart TV' : "Festive grocery stock-up");
    setTotal(electronics ? 30000 : 9000);
  }, [facts.merchant.merchant_id, electronics]);

  useEffect(() => { if (sel) { setDebitDay(sel.payday.debitDay); setNameDraft(nicknames[sel.id] ?? ""); } }, [sel, nicknames]);
  useEffect(() => { if (!toast) return; const h = setTimeout(() => setToast(null), 3200); return () => clearTimeout(h); }, [toast]);

  const nameOf = (id: string) => nicknames[id] ?? "";
  // mandates outlive the picker, so resolve a display name from either source
  const nameFor = (id: string, fallback: string) =>
    nicknames[id] ?? profiles.find((x) => x.id === id)?.name ?? fallback;

  const list = useMemo(() => {
    let out = profiles;
    if (filter === "bounced") out = out.filter((p) => p.bounces > 0);
    else if (filter !== "all") out = out.filter((p) => p.band === filter);

    const needle = q.trim().toLowerCase();
    if (!needle) return out;
    return out.filter((p) => {
      const bandWords =
        p.band === "LOW" ? "low risk safe approved trusted"
        : p.band === "MEDIUM" ? "medium risk caution"
        : "high risk risky refuse decline";
      const haystack = [
        p.name,
        nameOf(p.id),
        p.vpa,
        p.vpa.replace(/[^0-9a-z@.]/gi, ""),
        bandWords,
        p.bounces > 0 ? "bounce bounced insufficient funds failed" : "clean reliable",
        `${p.score} score`,
        `${p.visits} visits`,
        String(p.spend),
      ].join(" ").toLowerCase();
      return haystack.includes(needle);
    });
  }, [profiles, q, filter, nicknames]);

  const installment = installmentOf(total, upfront, months, fee);
  const free = pinFree(installment);
  const financed = Math.max(0, total - upfront) + fee;
  const overLimit = !!sel && financed > sel.maxEligible;
  const blocked = !sel || sel.band === "HIGH" || overLimit;

  async function generate() {
    if (!sel) return;
    const uri = mandateUri({ payeeName: facts.merchant.name, item, installment, months, debitDay });
    const url = await QRCode.toDataURL(uri, { margin: 1, width: 260, errorCorrectionLevel: "M",
      color: { dark: "#0C1524", light: "#FFFFFF" } });
    setQr(url);
    setPending({
      id: "MND" + String(100 + mandates.length + 1),
      customerId: sel.id, vpa: sel.vpa, item, total, upfront, months,
      installment, fee, debitDay, paid: 0, status: "PENDING", createdAgo: 0,
    });
  }

  function approve() {
    if (!pending) return;
    setMandates([{ ...pending, status: "ACTIVE" }, ...mandates]);
    setToast(t("Mandate active. Auto-debit scheduled.", "मैंडेट चालू है। ऑटो-डेबिट सेट हो गया।", "मँडेट सुरू आहे. ऑटो-डेबिट सेट झाले."));
    setQr(null); setPending(null); setSel(null);
  }

  function patch(id: string, next: Partial<Mandate>) {
    setMandates(mandates.map((m) => (m.id === id ? { ...m, ...next } : m)));
  }

  function collect(m: Mandate) {
    const paid = m.paid + 1;
    const done = paid >= m.months;
    patch(m.id, { paid, status: done ? "COLLECTED" : "ACTIVE" });
    setToast(t(`${inr(m.installment)} settled to your account.`, `${inr(m.installment)} आपके खाते में आ गए।`, `${inr(m.installment)} तुमच्या खात्यात जमा झाले.`));
  }

  const waText = (m: Mandate) =>
    t(
      `Namaste! Tomorrow morning the ${m.paid + 1} of ${m.months} instalment of ${inr(m.installment)} for your ${m.item} from ${facts.merchant.name} will be auto-debited by UPI Autopay. Please keep the balance ready. Reply to this message to pause.`,
      `नमस्ते! कल सुबह ${facts.merchant.name} से लिए ${m.item} की Split-Pay किस्त (${inr(m.installment)} — ${m.paid + 1}/${m.months}) UPI Autopay से ऑटो-डेबिट होगी। कृपया खाते में बैलेंस रखें। रोकना हो तो इस मैसेज का जवाब दें।`,
      `नमस्कार! उद्या सकाळी ${facts.merchant.name} कडून घेतलेल्या ${m.item} चा Split-Pay हप्ता (${inr(m.installment)} — ${m.paid + 1}/${m.months}) UPI Autopay ने ऑटो-डेबिट होईल. कृपया खात्यात बॅलन्स ठेवा. थांबवायचे असल्यास या मेसेजला उत्तर द्या.`
    );

  const statusTone: Record<MandateStatus, "pos" | "warn" | "neg" | "brand" | "neutral"> = {
    PENDING: "neutral", ACTIVE: "brand", REMINDER_SENT: "warn", COLLECTED: "pos", AT_RISK: "neg",
  };
  const statusLabel: Record<MandateStatus, string> = {
    PENDING: t("Pending", "बाकी", "बाकी"), ACTIVE: t("Active", "चालू", "सुरू"),
    REMINDER_SENT: t("Reminder sent", "रिमाइंडर भेजा", "रिमाइंडर पाठवला"), COLLECTED: t("Completed", "पूरा हुआ", "पूर्ण झाले"),
    AT_RISK: t("At risk", "खतरे में", "धोक्यात"),
  };

  return (
    <div className="view space-y-4">
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[60] bg-inverse-surface text-inverse-on text-[13.5px] font-semibold px-[18px] py-[12px] rounded-md shadow-overlay animate-toastIn">
          {toast}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* ---- pick a customer ---- */}
        <Panel className="xl:col-span-2" title={t("Check a customer", "ग्राहक जाँचें", "ग्राहक तपासा")} flush>
          <div className="p-3 border-b border-outline-variant space-y-[10px]">
            <div className="relative">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"
                strokeLinecap="round" className="absolute left-[11px] top-1/2 -translate-y-1/2 text-ink-3 pointer-events-none">
                <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" />
              </svg>
              <input
                value={q} onChange={(e) => setQ(e.target.value)}
                placeholder={t("Search name, UPI ID or risk", "नाम, UPI ID या रिस्क खोजें", "नाव, UPI ID किंवा रिस्क शोधा")}
                className="w-full h-[40px] rounded-md bg-surface-lowest border border-outline pl-[34px] pr-[34px] text-[13.5px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-ink-3"
              />
              {q && (
                <button onClick={() => setQ("")} aria-label={t("Clear", "हटाएँ", "काढा")}
                  className="absolute right-[8px] top-1/2 -translate-y-1/2 w-[22px] h-[22px] rounded-full flex items-center justify-center text-ink-3 hover:bg-surface-high">
                  <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
                    <path d="M18 6 6 18M6 6l12 12" />
                  </svg>
                </button>
              )}
            </div>
            <div className="flex gap-[6px] overflow-x-auto hidescroll">
              {([
                ["all", t("All", "सभी", "सर्व")],
                ["LOW", t("Low risk", "कम रिस्क", "कमी रिस्क")],
                ["MEDIUM", t("Medium", "मीडियम", "मध्यम")],
                ["HIGH", t("High risk", "ज़्यादा रिस्क", "जास्त रिस्क")],
                ["bounced", t("Bounced", "बाउंस हुआ", "बाउन्स झाले")],
              ] as [BandFilter, string][]).map(([k, label]) => (
                <button key={k} onClick={() => setFilter(k)}
                  className={cx("state shrink-0 h-[28px] px-[11px] rounded-full text-[12px] font-bold transition-colors",
                    filter === k ? "bg-primary text-primary-on" : "bg-surface-c text-ink-2")}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="max-h-[420px] overflow-y-auto scroll">
            {list.map((p, i) => (
              <button key={p.id} onClick={() => { setSel(p); setQr(null); setPending(null); }}
                className={cx("state w-full flex items-center gap-3 px-4 py-[12px] text-left transition-colors",
                  i > 0 && "border-t border-outline-variant",
                  sel?.id === p.id ? "bg-primary-container text-primary-onContainer" : "text-ink")}>
                <span className={cx("w-[8px] h-[8px] rounded-full shrink-0", BAND_DOT[p.band])} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold truncate">{nameOf(p.id) || p.name}</span>
                  <span className="block text-[11.5px] opacity-70 mt-[2px] truncate">
                    {nameOf(p.id) && <span>{p.name} &middot; </span>}
                    <span className="tnum">{p.vpa}</span> &middot; {p.visits} {t("visits", "बार आए", "वेळा आले")}
                    {p.bounces > 0 && <span className="text-neg"> &middot; {p.bounces} {t("bounce", "बाउंस", "बाउन्स")}</span>}
                  </span>
                </span>
                <span className="text-[16px] font-bold tnum shrink-0">{p.score}</span>
              </button>
            ))}
            {!list.length && (
              <div className="px-4 py-8 text-center">
                <p className="text-[13px] text-ink-3">{t("No customer matches that.", "कोई ग्राहक नहीं मिला।", "कोणताही ग्राहक सापडला नाही.")}</p>
                <button onClick={() => { setQ(""); setFilter("all"); }}
                  className="text-[12.5px] font-bold text-primary mt-2">{t("Clear search", "खोज हटाएँ", "शोध काढा")}</button>
              </div>
            )}
          </div>
        </Panel>

        {/* ---- verdict + plan ---- */}
        <div className="xl:col-span-3 space-y-4">
          {!sel ? (
            <Panel>
              <div className="py-12 text-center">
                <p className="text-[14px] text-ink-2 font-medium">{t("Pick a customer to check Split-Pay eligibility.", "Split-Pay की पात्रता देखने के लिए ग्राहक चुनें।", "Split-Pay पात्रता पाहण्यासाठी ग्राहक निवडा.")}</p>
              </div>
            </Panel>
          ) : (
            <>
              {/* who this is. The merchant names them; Paytm never stores a name. */}
              <div className="rounded-lg bg-surface-lowest border border-outline-variant px-4 py-[13px] flex flex-wrap items-center gap-3">
                <span className="w-[38px] h-[38px] rounded-full bg-primary-container text-primary-onContainer text-[14px] font-bold flex items-center justify-center shrink-0">
                  {(nameOf(sel.id) || sel.name).trim().charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold text-ink truncate">{nameOf(sel.id) || sel.name}</span>
                  <span className="block text-[11.5px] text-ink-3 mt-[2px] truncate">
                    {nameOf(sel.id) && <span>{sel.name} &middot; </span>}
                    <span className="tnum">{sel.vpa}</span> &middot; {t("last seen", "पिछली बार", "शेवटचे")} {sel.lastSeenDays}{t("d ago", " दिन पहले", " दिवसांपूर्वी")}
                  </span>
                </span>
                <span className="flex-1" />
                <span className="flex items-center gap-2">
                  <input
                    value={nameDraft}
                    onChange={(e) => setNameDraft(e.target.value.slice(0, 28))}
                    onBlur={() => {
                      const v = nameDraft.trim();
                      const next = { ...nicknames };
                      if (v) next[sel.id] = v; else delete next[sel.id];
                      setNicknames(next);
                    }}
                    onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
                    placeholder={t("Add your own label", "अपना नाम लिखें", "तुमचे नाव लिहा")}
                    className="h-[36px] w-[190px] rounded-md bg-surface-lowest border border-outline px-3 text-[13px] outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 placeholder:text-ink-3"
                  />
                </span>
              </div>

              <div className={cx("rounded-lg p-5 animate-popIn", BAND_FILL[sel.band], BAND_ON[sel.band])}>
                <div className="flex items-center justify-between gap-3 mb-5">
                  <h2 className="text-[14px] font-bold">{t("Bharosa score", "भरोसा स्कोर", "भरवसा स्कोअर")}</h2>
                  <span className="inline-flex items-center h-[26px] px-[10px] rounded-sm text-[11.5px] font-bold bg-black/10">
                    {sel.band === "LOW" ? t("Low risk", "कम रिस्क", "कमी रिस्क") : sel.band === "MEDIUM" ? t("Medium risk", "मीडियम रिस्क", "मध्यम रिस्क") : t("High risk", "ज़्यादा रिस्क", "जास्त रिस्क")}
                  </span>
                </div>

                <div className="flex items-start gap-7">
                  <div className="shrink-0">
                    <div className="text-[48px] font-bold tracking-[-.04em] tnum leading-none">{sel.score}</div>
                    <div className="text-label uppercase opacity-70 mt-[8px]">{t("out of 100", "100 में से", "100 पैकी")}</div>
                  </div>
                  <div className="flex-1 min-w-0 space-y-[10px]">
                    {[
                      [t("Tenure", "कितने पुराने", "किती जुने"), sel.parts.tenure, 24],
                      [t("Visit frequency", "कितनी बार आए", "किती वेळा आले"), sel.parts.frequency, 24],
                      [t("Money spent here", "यहाँ कितना खर्च", "येथे किती खर्च"), sel.parts.value, 18],
                      [t("Payment reliability", "पेमेंट भरोसा", "पेमेंट भरवसा"), sel.parts.reliability, 28],
                    ].map(([l, v, max]) => (
                      <div key={l as string}>
                        <div className="flex justify-between text-[12px] mb-[5px] font-semibold">
                          <span className="opacity-80">{l as string}</span>
                          <span className="tnum">{v as number}/{max as number}</span>
                        </div>
                        <div className="h-[6px] rounded-full bg-black/10 overflow-hidden">
                          <div className="h-full rounded-full bar-fill bg-current opacity-70"
                            style={{ width: ((v as number) / (max as number)) * 100 + "%" }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="mt-5 pt-5 border-t border-black/10 text-[15px] leading-[1.55] font-semibold">
                  {sel.band === "HIGH"
                    ? t(
                        `Only ${sel.visits} ${sel.visits === 1 ? "visit" : "visits"}${sel.bounces ? ` and ${sel.bounces} insufficient-funds ${sel.bounces === 1 ? "failure" : "failures"}` : ""}. Take full payment, or at least 50% upfront.`,
                        `सिर्फ़ ${sel.visits} बार आए हैं${sel.bounces ? ` और ${sel.bounces} बार बैलेंस कम था` : ""}। पूरा पेमेंट लें, या कम से कम 50% एडवांस।`,
                        `फक्त ${sel.visits} वेळा आले आहेत${sel.bounces ? ` आणि ${sel.bounces} वेळा बॅलन्स कमी होता` : ""}. पूर्ण पेमेंट घ्या, किंवा किमान 50% अॅडव्हान्स.`
                      )
                    : t(
                        `${sel.visits} visits over ${Math.round(sel.tenureDays / 30)} months, ${inr(sel.spend)} spent, ${sel.bounces} bounces. Approved up to ${inr(sel.maxEligible)}.`,
                        `${Math.round(sel.tenureDays / 30)} महीने में ${sel.visits} बार आए, ${inr(sel.spend)} खर्च, ${sel.bounces} बाउंस। ${inr(sel.maxEligible)} तक मंज़ूर।`,
                        `${Math.round(sel.tenureDays / 30)} महिन्यांत ${sel.visits} वेळा आले, ${inr(sel.spend)} खर्च, ${sel.bounces} बाउन्स. ${inr(sel.maxEligible)} पर्यंत मंजूर.`
                      )}
                </p>
              </div>

              {/* the AI's date pick, matching the Ask Saathi affordance */}
              <div className="rounded-lg bg-brand-container text-brand-onContainer px-5 py-[15px] flex items-start gap-[12px]">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mt-[2px] shrink-0">
                  <rect x="3" y="4.5" width="18" height="16" rx="2.5" /><path d="M3 9.5h18M8 2.5v4M16 2.5v4" />
                </svg>
                <p className="text-[13.5px] leading-[1.55] font-medium">
                  {t(
                    `Debit on the ${sel.payday.debitDay}${ord(sel.payday.debitDay)}. ${sel.payday.sharePct}% of this customer's spending here lands between the ${sel.payday.from}${ord(sel.payday.from)} and ${sel.payday.to}${ord(sel.payday.to)}, so the money is in the account then.`,
                    `${sel.payday.debitDay} तारीख को डेबिट करें। इस ग्राहक का ${sel.payday.sharePct}% खर्च ${sel.payday.from}-${sel.payday.to} तारीख के बीच होता है, तब खाते में पैसे होते हैं।`,
                    `${sel.payday.debitDay} तारखेला डेबिट करा. या ग्राहकाचा ${sel.payday.sharePct}% खर्च ${sel.payday.from}-${sel.payday.to} तारखेदरम्यान होतो, तेव्हा खात्यात पैसे असतात.`
                  )}
                </p>
              </div>

              {/* ---- plan builder ---- */}
              <Panel title={t("Build the plan", "प्लान बनाएँ", "प्लॅन बनवा")}>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Field label={t("Item", "सामान", "वस्तू")}>
                    <input value={item} onChange={(e) => setItem(e.target.value)} className={INPUT} />
                  </Field>
                  <Field label={t("Total amount", "कुल रक़म", "एकूण रक्कम")}>
                    <input type="number" value={total} onChange={(e) => setTotal(Math.max(0, +e.target.value))} className={INPUT} />
                  </Field>
                  <Field label={t("Down payment", "एडवांस", "अ‍ॅडव्हान्स")}>
                    <input type="number" value={upfront} onChange={(e) => setUpfront(Math.max(0, Math.min(total, +e.target.value)))} className={INPUT} />
                  </Field>
                  <Field label={t("Convenience fee", "सुविधा शुल्क", "सुविधा शुल्क")}>
                    <input type="number" value={fee} onChange={(e) => setFee(Math.max(0, +e.target.value))} className={INPUT} />
                  </Field>
                  <Field label={t("Instalments", "कितनी किस्त", "किती हप्ते")}>
                    <Segmented value={months} onChange={setMonths}
                      options={[2, 3, 4, 6].map((m) => ({ k: m, label: `${m}×` }))} />
                  </Field>
                  <Field label={t("Debit date", "डेबिट तारीख", "डेबिट तारीख")}>
                    <div className="flex items-center gap-[10px]">
                      <input type="number" min={1} max={28} value={debitDay}
                        onChange={(e) => setDebitDay(Math.max(1, Math.min(28, +e.target.value)))}
                        className={INPUT + " w-[84px]"} />
                      {debitDay === sel.payday.debitDay && <span className="whitespace-nowrap"><Badge tone="brand">{t("AI pick", "AI की पसंद", "AI ची निवड")}</Badge></span>}
                    </div>
                  </Field>
                </div>

                <div className="mt-5 pt-5 border-t border-outline-variant flex flex-wrap items-end justify-between gap-5">
                  <Figure size="md"
                    label={t(`${months} monthly instalments of`, `${months} महीने की किस्त`, `${months} महिन्यांचा हप्ता`)}
                    value={inr(installment)}
                    sub={upfront > 0 ? t(`after ${inr(upfront)} down`, `${inr(upfront)} एडवांस के बाद`, `${inr(upfront)} अ‍ॅडव्हान्सनंतर`) : undefined} />
                  <div className="flex flex-wrap items-center gap-2 max-w-full">
                    {free
                      ? <Badge tone="pos">{t("Zero-PIN Autopay eligible", "ज़ीरो-PIN Autopay मंज़ूर", "झिरो-PIN Autopay मंजूर")}</Badge>
                      : <Badge tone="neg">{t(`Over the ${inr(AUTOPAY_PIN_FREE_CAP)} no-PIN cap`, `no-PIN सीमा ${inr(AUTOPAY_PIN_FREE_CAP)} से ऊपर`, `no-PIN मर्यादा ${inr(AUTOPAY_PIN_FREE_CAP)} पेक्षा जास्त`)}</Badge>}
                    {overLimit && sel.band !== "HIGH" && <Badge tone="neg">{t(`Above ${inr(sel.maxEligible)} limit`, `सीमा ${inr(sel.maxEligible)} से ऊपर`, `मर्यादा ${inr(sel.maxEligible)} पेक्षा जास्त`)}</Badge>}
                  </div>
                </div>

                <div className="mt-4">
                  <Button full onClick={generate} disabled={blocked}>
                    {sel.band === "HIGH"
                      ? t("Not eligible for Split-Pay", "Split-Pay के लिए पात्र नहीं", "Split-Pay साठी पात्र नाही")
                      : overLimit
                      ? t(`Reduce to ${inr(sel.maxEligible)} or below`, `${inr(sel.maxEligible)} या उससे कम करें`, `${inr(sel.maxEligible)} किंवा त्याहून कमी करा`)
                      : t("Generate Autopay QR", "Autopay QR बनाएँ", "Autopay QR बनवा")}
                  </Button>
                </div>
              </Panel>

              {/* ---- mandate QR ---- */}
              {qr && pending && (
                <Panel title={t("UPI Autopay mandate", "UPI Autopay मैंडेट", "UPI Autopay मँडेट")}>
                  <div className="flex flex-col sm:flex-row gap-6 items-start">
                    <img src={qr} alt="UPI Autopay mandate QR" width={190} height={190}
                      className="rounded-md shrink-0 animate-popIn" />
                    <div className="flex-1 min-w-0">
                      <div className="rounded-md bg-surface-c overflow-hidden">
                        {[
                          [t("Payee", "पाने वाला", "घेणारा"), facts.merchant.name],
                          [t("Instalment", "किस्त", "हप्ता"), `${inr(pending.installment)} × ${pending.months}`],
                          [t("Debits on", "डेबिट तारीख", "डेबिट तारीख"), t(`${pending.debitDay}${ord(pending.debitDay)} monthly`, `हर महीने ${pending.debitDay} तारीख`, `दर महिन्याला ${pending.debitDay} तारीख`)],
                          [t("Customer", "ग्राहक", "ग्राहक"), pending.vpa],
                        ].map(([k, v]) => (
                          <div key={k} className="flex items-center justify-between px-4 py-[11px] gap-3 border-b border-white/70 last:border-0">
                            <span className="text-[12.5px] text-ink-2 shrink-0">{k}</span>
                            <span className="text-[13px] font-semibold tnum truncate">{v}</span>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3">
                        <Button full onClick={approve}>{t("Simulate customer PIN approval", "ग्राहक की PIN मंज़ूरी simulate करें", "ग्राहकाची PIN मंजुरी simulate करा")}</Button>
                      </div>
                    </div>
                  </div>
                </Panel>
              )}
            </>
          )}
        </div>
      </div>

      {/* ---- active mandates ---- */}
      <Panel title={t("Split-Pay plans", "Split-Pay प्लान", "Split-Pay प्लॅन")} flush
        action={<span className="text-[12.5px] text-ink-3 tnum pr-5">
          {mandates.filter((m) => m.status !== "COLLECTED").length} {t("running", "चल रहे हैं", "सुरू आहेत")}
        </span>}>
        {mandates.length === 0 ? (
          <p className="text-[13.5px] text-ink-3 py-10 text-center">{t("No plans yet.", "अभी कोई प्लान नहीं।", "अजून कोणताही प्लॅन नाही.")}</p>
        ) : (
          mandates.map((m, i) => {
            const open = openPlan === m.id;
            const done = m.status === "COLLECTED";
            return (
              <div key={m.id} className={cx(i > 0 && "border-t border-outline-variant")}>
                <button
                  onClick={() => setOpenPlan(open ? null : m.id)}
                  aria-expanded={open}
                  className={cx("state w-full flex items-center gap-4 px-5 py-[15px] text-left transition-colors", open && "bg-surface-c")}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold text-ink truncate">{m.item}</span>
                    <span className="block text-[12px] text-ink-3 mt-[2px]">{nameFor(m.customerId, m.vpa)} <span className="tnum">&middot; {m.vpa}</span></span>
                  </span>

                  <span className="hidden sm:block w-[150px] shrink-0">
                    <span className="flex items-baseline justify-between mb-[5px]">
                      <span className="text-[12px] font-bold tnum text-ink">{m.paid}/{m.months}</span>
                      <span className="text-[11.5px] text-ink-3 tnum">{inr(m.installment * m.paid)}</span>
                    </span>
                    <span className="block h-[6px] rounded-full bg-surface-high overflow-hidden">
                      <span className="block h-full rounded-full bg-primary transition-all duration-500 ease-decel"
                        style={{ width: (m.paid / m.months) * 100 + "%" }} />
                    </span>
                  </span>

                  <span className="hidden md:block text-[12.5px] tnum text-ink-2 w-[62px] text-right shrink-0">
                    {done ? "\u2014" : nextDebitLabel(m.debitDay, m.paid)}
                  </span>
                  <Badge tone={statusTone[m.status]}>{statusLabel[m.status]}</Badge>
                  <svg width="11" height="7" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                    className={cx("shrink-0 text-ink-3 transition-transform duration-200", open && "rotate-180")}>
                    <path d="M1 1.5 6 6.5l5-5" />
                  </svg>
                </button>

                <div className={cx("grid transition-all duration-300 ease-decel", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="overflow-hidden">
                    <div className="px-5 pb-5 bg-surface-c">
                      <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 pt-1">
                        {/* the schedule */}
                        <div className="lg:col-span-3">
                          <Label className="mb-3">{t("Instalment schedule", "किस्त का शेड्यूल", "हप्त्यांचे शेड्यूल")}</Label>
                          <div className="rounded-md bg-surface-lowest overflow-hidden">
                            {Array.from({ length: m.months }, (_, k) => {
                              const paid = k < m.paid;
                              const next = k === m.paid && !done;
                              return (
                                <div key={k} className={cx("flex items-center gap-3 px-4 py-[11px]", k > 0 && "border-t border-outline-variant")}>
                                  <span className={cx("w-[20px] h-[20px] rounded-full shrink-0 flex items-center justify-center text-[10px] font-bold",
                                    paid ? "bg-pos text-white" : next ? "bg-primary text-white" : "bg-surface-high text-ink-3")}>
                                    {paid ? (
                                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M20 6 9 17l-5-5" />
                                      </svg>
                                    ) : k + 1}
                                  </span>
                                  <span className="flex-1 min-w-0 text-[13px] text-ink-2">
                                    {t(`Instalment ${k + 1} of ${m.months}`, `किस्त ${k + 1} / ${m.months}`, `हप्ता ${k + 1} / ${m.months}`)}
                                  </span>
                                  <span className="text-[12.5px] tnum text-ink-3 w-[62px] text-right shrink-0">
                                    {paid ? t("Paid", "मिल गया", "मिळाले") : nextDebitLabel(m.debitDay, k - m.paid)}
                                  </span>
                                  <span className="text-[13px] font-bold tnum text-ink w-[76px] text-right shrink-0">{inr(m.installment)}</span>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* the terms */}
                        <div className="lg:col-span-2">
                          <Label className="mb-3">{t("Plan terms", "प्लान की शर्तें", "प्लॅनच्या अटी")}</Label>
                          <div className="rounded-md bg-surface-lowest overflow-hidden">
                            {[
                              [t("Item value", "सामान की क़ीमत", "वस्तूची किंमत"), inr(m.total)],
                              [t("Down payment", "एडवांस", "अ‍ॅडव्हान्स"), m.upfront ? inr(m.upfront) : t("None", "कोई नहीं", "नाही")],
                              [t("Convenience fee", "सुविधा शुल्क", "सुविधा शुल्क"), m.fee ? inr(m.fee) : t("None", "कोई नहीं", "नाही")],
                              [t("Debits on", "डेबिट तारीख", "डेबिट तारीख"), t(`${m.debitDay}${ord(m.debitDay)} monthly`, `हर महीने ${m.debitDay} तारीख`, `दर महिन्याला ${m.debitDay} तारीख`)],
                              [t("Collected so far", "अब तक मिला", "आतापर्यंत मिळाले"), inr(m.installment * m.paid)],
                            ].map(([k, v], j) => (
                              <div key={k} className={cx("flex items-center justify-between gap-3 px-4 py-[10px]", j > 0 && "border-t border-outline-variant")}>
                                <span className="text-[12.5px] text-ink-2">{k}</span>
                                <span className="text-[13px] font-semibold tnum text-ink">{v}</span>
                              </div>
                            ))}
                          </div>

                          {!done && (
                            <div className="flex gap-2 mt-3">
                              <Button size="sm" variant="secondary"
                                onClick={() => { setWaFor(m); patch(m.id, { status: "REMINDER_SENT" }); }}>
                                {t("Send reminder", "रिमाइंडर भेजें", "रिमाइंडर पाठवा")}
                              </Button>
                              <Button size="sm" onClick={() => collect(m)}>{t("Run debit", "डेबिट चलाएँ", "डेबिट चालवा")}</Button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </Panel>

      {/* ---- whatsapp preview ---- */}
      {waFor && (
        <div className="fixed inset-0 z-[60] bg-black/32 flex items-end sm:items-center justify-center p-4" onClick={() => setWaFor(null)}>
          <div className="bg-surface-lowest rounded-xl w-full max-w-[420px] overflow-hidden shadow-overlay animate-popIn" onClick={(e) => e.stopPropagation()}>
            <header className="flex items-center justify-between px-5 h-[56px] border-b border-outline-variant">
              <h2 className="text-[14px] font-semibold">{t("24-hour pre-debit notice", "डेबिट से 24 घंटे पहले का नोटिस", "डेबिटच्या 24 तास आधीची सूचना")}</h2>
              <button onClick={() => setWaFor(null)} className="text-ink-3 hover:text-ink text-[18px] leading-none">&times;</button>
            </header>
            <div className="p-5" style={{ background: "#ECE5DD" }}>
              <div className="rounded-lg rounded-tl-[3px] px-[11px] py-[8px] max-w-[92%]" style={{ background: "#FFFFFF" }}>
                <p className="text-[13.5px] leading-[1.5] text-[#111B21]">{waText(waFor)}</p>
                <div className="text-[10.5px] text-[#667781] text-right mt-[4px]">
                  {new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}
                </div>
              </div>
            </div>
            <div className="p-4 border-t border-outline-variant">
              <Button full onClick={() => { setToast(t("Reminder sent on WhatsApp.", "WhatsApp पर रिमाइंडर भेज दिया।", "WhatsApp वर रिमाइंडर पाठवला.")); setWaFor(null); }}>
                {t("Send on WhatsApp", "WhatsApp पर भेजें", "WhatsApp वर पाठवा")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const INPUT = "w-full h-[40px] rounded-md bg-surface-lowest border border-outline px-3 text-[13.5px] text-ink outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 tnum";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div><Label className="mb-[7px]">{label}</Label>{children}</div>;
}

function ord(n: number) {
  if (n % 10 === 1 && n !== 11) return "st";
  if (n % 10 === 2 && n !== 12) return "nd";
  if (n % 10 === 3 && n !== 13) return "rd";
  return "th";
}
