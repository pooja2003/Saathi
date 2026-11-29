"use client";
import React, { useEffect, useState } from "react";
import type { Facts, BriefCard } from "@/lib/types";
import { type Lang, translator, offerHeadline, offerRule, timeBand, offerWindow } from "@/lib/narrate";
import { Panel, Label, Figure, Delta, Button, Badge, Skeleton, cx } from "../ui";
import { RevenueChart, Legend, Spark } from "../charts";
import { inr, inrShort } from "@/lib/analytics";

const SECTION: Record<string, string> = {
  dip: "sales", payday: "sales", churn: "customers", refund: "payments", failed: "payments", offer: "overview",
};

const DOT = { bad: "bg-neg", warn: "bg-warn", good: "bg-pos", info: "bg-primary" } as const;
const CHIP = { bad: "bg-neg-container text-neg-on", warn: "bg-warn-container text-warn-on",
               good: "bg-pos-container text-pos-on", info: "bg-primary-container text-primary-onContainer" } as const;

export default function Overview({ facts, lang, go }: { facts: Facts; lang: Lang; go: (v: string) => void }) {
  const [headline, setHeadline] = useState<string | null>(null);
  const [cards, setCards] = useState<BriefCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [launched, setLaunched] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const t = translator(lang);
  const s = facts.sales, c = facts.customers, r = facts.refunds, x = facts.failed, o = facts.offer;

  useEffect(() => {
    let alive = true;
    setLoading(true); setHeadline(null); setLaunched(false); setOpenId(null);
    fetch("/api/brief", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ merchantId: facts.merchant.merchant_id, lang }) })
      .then((res) => res.json())
      .then((d) => { if (!alive) return; setHeadline(d.headline); setCards(d.cards); setLoading(false); })
      .catch(() => alive && setLoading(false));
    return () => { alive = false; };
  }, [facts.merchant.merchant_id, lang]);

  const last30 = s.daily.slice(-30);
  const spark = last30.slice(-14).map((d) => d.revenue);

  const kpis = [
    { label: t("Revenue, 7 days", "7 दिनों की कमाई", "7 दिवसांचे उत्पन्न"), value: inr(s.last7), n: s.last7, fmt: inr, delta: s.changePct },
    { label: t("Average bill", "औसत बिल", "सरासरी बिल"), value: inr(s.ticketNow), n: s.ticketNow, fmt: inr, delta: s.ticketChangePct },
    { label: t("Bills", "कुल बिल", "एकूण बिल"), value: String(s.countNow), n: s.countNow, fmt: (v: number) => String(v), delta: s.countChangePct },
    { label: `${facts.merchant.cohortSize} ${t("nearby shops", "आस-पास की दुकानें", "जवळची दुकाने")}`,
      value: (s.cohortChangePct >= 0 ? "+" : "−") + Math.abs(s.cohortChangePct) + "%", n: 0, fmt: () => "", delta: null },
  ];

  const attention = [
    { k: "refund", label: t("Refund rate", "रिफ़ंड दर", "रिफंड दर"), value: r.rateNow + "%", note: `${r.multiple}× ${t("normal", "सामान्य से", "नेहमीपेक्षा")}`, tone: "bad" as const, to: "payments" },
    { k: "churn", label: t("Regulars gone quiet", "नियमित ग्राहक ग़ायब", "नियमित ग्राहक गैरहजर"), value: String(c.atRisk), note: inrShort(c.revenueAtRisk) + t("/mo at risk", "/महीना ख़तरे में", "/महिना धोक्यात"), tone: "warn" as const, to: "customers" },
    { k: "failed", label: t("Failed payments", "फ़ेल हुए पेमेंट", "फेल झालेले पेमेंट"), value: String(x.count7), note: inr(x.lostValue7) + t(" lost", " चला गया", " गेले"), tone: "bad" as const, to: "payments" },
    { k: "band", label: t("Weakest slot", "सबसे कमज़ोर समय", "सर्वात कमकुवत वेळ"), value: Math.abs(s.worstBand.changePct) + "%", note: timeBand(lang, facts.keys.worstBand.from, facts.keys.worstBand.to, facts.keys.worstBand.k), tone: "warn" as const, to: "sales" },
  ];

  return (
    <div className="view space-y-4">
      {/* Saathi's read, the most saturated thing on the page */}
      <div className="bg-primary-container rounded-lg p-5">
        <div className="flex items-start gap-[14px]">
          <span className={cx("w-[34px] h-[34px] rounded-sm shrink-0 flex items-center justify-center bg-primary", loading && "animate-breathe")}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v2M12 19v2M5 12H3M21 12h-2M6.3 6.3 4.9 4.9M19.1 19.1l-1.4-1.4M17.7 6.3l1.4-1.4M4.9 19.1l1.4-1.4" />
              <circle cx="12" cy="12" r="3.4" />
            </svg>
          </span>
          <div className="flex-1 min-w-0 pt-[3px]">
            {loading || !headline ? (
              <div className="space-y-[9px] py-[3px]"><Skeleton /><Skeleton w="72%" /></div>
            ) : (
              <p className="text-[16px] leading-[1.55] font-medium text-primary-onContainer">{headline}</p>
            )}
          </div>
        </div>
      </div>

      {/* headline numbers */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((k) => (
          <Panel key={k.label} className="overflow-hidden">
            <Label>{k.label}</Label>
            <div className="flex items-baseline gap-[10px] mt-[8px] flex-wrap">
              <span className="text-figureSm lg:text-figure tnum text-ink">{k.value}</span>
              {k.delta !== null && <Delta v={k.delta} />}
            </div>
            {k.delta !== null && (
              <div className="mt-3 -mb-1 -mx-1"><Spark values={spark} negative={k.delta < 0} /></div>
            )}
          </Panel>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel className="xl:col-span-2" title={t("Revenue", "कमाई", "उत्पन्न")}
          action={<Legend items={[
            { color: "#002E6E", label: t("You", "आप", "तुम्ही") },
            { color: "#727785", label: t("Peer group", "आस-पास की दुकानें", "जवळची दुकाने"), dash: true },
          ]} />}>
          <RevenueChart data={last30} />
        </Panel>

        <Panel title={t("Needs attention", "ध्यान दीजिए", "लक्ष द्या")} flush>
          {attention.map((a, i) => (
            <button key={a.k} onClick={() => go(a.to)}
              className={cx("state w-full flex items-center gap-[13px] px-5 py-[15px] text-left transition-colors",
                i > 0 && "border-t border-outline-variant")}>
              <span className={cx("w-[6px] h-[6px] rounded-full shrink-0", DOT[a.tone])} />
              <span className="flex-1 min-w-0">
                <span className="block text-[13.5px] font-semibold text-ink">{a.label}</span>
                <span className="block text-[12px] text-ink-3 mt-[2px] truncate">{a.note}</span>
              </span>
              <span className={cx("text-[20px] font-bold tnum", a.tone === "bad" ? "text-neg" : "text-warn")}>{a.value}</span>
              <svg width="7" height="11" viewBox="0 0 8 13" fill="none" stroke="#727785" strokeWidth="2" strokeLinecap="round" className="shrink-0">
                <path d="M1.5 1.5 6.5 6.5l-5 5" />
              </svg>
            </button>
          ))}
        </Panel>
      </div>

      {/* the recommended move */}
      <Panel title={t("Recommended campaign", "सुझाया गया कैम्पेन", "सुचवलेली मोहीम")}
        action={<Badge tone="primary">{o.roi}&times; {t("return", "रिटर्न", "परतावा")}</Badge>}>
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
          <div className="lg:col-span-3">
            <h3 className="text-[18px] font-bold tracking-[-.022em] leading-[1.35] text-ink">{offerHeadline(lang, facts)}</h3>
            <p className="text-[13.5px] text-ink-2 leading-[1.6] mt-[10px]">{offerRule(lang, facts)}</p>
            <div className="flex flex-wrap gap-2 mt-4">
              <Badge>{o.targetCount} {t("customers", "ग्राहक", "ग्राहक")}</Badge>
              <Badge>{offerWindow(lang, facts)}</Badge>
              <Badge>{Math.round(o.redemption * 100)}% {t("expected redemption", "रिडेम्पशन की उम्मीद", "अपेक्षित रिडेम्पशन")}</Badge>
            </div>
          </div>
          <div className="lg:col-span-2">
            <div className="rounded-md bg-surface-c overflow-hidden">
              {[
                [t("Cashback cost", "कैशबैक ख़र्च", "कॅशबॅक खर्च"), "−" + inr(o.cost), ""],
                [t("Sales recovered", "बिक्री वापस", "विक्री परत"), inr(o.projectedRecovery), ""],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between px-4 py-[12px]">
                  <span className="text-[13px] text-ink-2">{k}</span>
                  <span className="text-[13.5px] font-bold tnum text-ink">{v}</span>
                </div>
              ))}
              <div className="flex items-center justify-between px-4 py-[13px] bg-pos-container">
                <span className="text-[13px] font-semibold text-pos-on">{t("You keep", "आपके पास बचता है", "तुमच्याकडे शिल्लक")}</span>
                <span className="text-[15px] font-bold tnum text-pos-on">{inr(o.netGain)}</span>
              </div>
            </div>
            <div className="mt-3">
              <Button full variant={launched ? "done" : "primary"} disabled={launched} onClick={() => setLaunched(true)}>
                {launched ? t("Campaign live", "कैम्पेन चालू है", "मोहीम सुरू आहे") : t("Launch campaign", "कैम्पेन शुरू कीजिए", "मोहीम सुरू करा")}
              </Button>
            </div>
          </div>
        </div>
      </Panel>

      <Panel title={t("Today's findings", "आज के नतीजे", "आजचे निष्कर्ष")} flush>
        {loading && !cards.length ? (
          <div className="p-5 space-y-3"><Skeleton /><Skeleton w="82%" /><Skeleton w="64%" /></div>
        ) : (
          cards.filter((cd) => cd.kind !== "offer").map((cd, i) => {
            const open = openId === cd.id;
            return (
              <div key={cd.id} className={cx(i > 0 && "border-t border-outline-variant")}>
                <button
                  onClick={() => setOpenId(open ? null : cd.id)}
                  aria-expanded={open}
                  className={cx("state w-full flex items-start gap-[13px] px-5 py-[15px] text-left transition-colors",
                    open && "bg-surface-c")}
                >
                  <span className={cx("w-[24px] h-[24px] rounded-sm shrink-0 flex items-center justify-center mt-[1px]", CHIP[cd.tone])}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                      {cd.tone === "good" ? <path d="M20 6 9 17l-5-5" /> : cd.tone === "info" ? <path d="M12 8h.01M11 12h1v5h1" /> : <path d="M12 8v5M12 17h.01" />}
                    </svg>
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block text-[14px] font-semibold text-ink leading-[1.4]">{cd.title}</span>
                    {!open && cd.action && <span className="block text-[12.5px] text-ink-2 mt-[3px]">{cd.action}</span>}
                  </span>
                  {cd.metric && <span className="text-[14px] font-bold tnum text-ink shrink-0">{cd.metric}</span>}
                  <svg width="11" height="7" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                    className={cx("shrink-0 mt-[6px] text-ink-3 transition-transform duration-200", open && "rotate-180")}>
                    <path d="M1 1.5 6 6.5l5-5" />
                  </svg>
                </button>

                <div className={cx("grid transition-all duration-300 ease-decel", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                  <div className="overflow-hidden">
                    <div className="px-5 pb-5 pl-[52px] bg-surface-c">
                      <p className="text-[13.5px] leading-[1.62] text-ink-2">{cd.body}</p>
                      <div className="flex flex-wrap items-center gap-3 mt-4">
                        {cd.metric && (
                          <span className="inline-flex items-baseline gap-[6px]">
                            <span className="text-[17px] font-bold tnum text-ink">{cd.metric}</span>
                            <span className="text-[12px] text-ink-3 font-semibold">{cd.metricLabel}</span>
                          </span>
                        )}
                        <span className="flex-1" />
                        <Button size="sm" variant="secondary" onClick={() => go(SECTION[cd.kind] ?? "overview")}>
                          {t("Open", "खोलें", "उघडा")}
                        </Button>
                      </div>
                      {cd.action && (
                        <div className="flex items-start gap-[8px] mt-4 pt-4 border-t border-outline-variant">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
                            strokeLinecap="round" strokeLinejoin="round" className="mt-[2px] shrink-0 text-primary">
                            <path d="M5 12h13M13 6l6 6-6 6" />
                          </svg>
                          <span className="text-[13px] font-semibold text-primary leading-[1.45]">{cd.action}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </Panel>
    </div>
  );
}
