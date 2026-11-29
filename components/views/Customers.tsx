"use client";
import React, { useEffect, useState } from "react";
import type { Facts } from "@/lib/types";
import { type Lang, translator } from "@/lib/narrate";
import { Panel, Figure, Label, cx } from "../ui";
import { Split } from "../charts";
import { inr, inrShort } from "@/lib/analytics";

export default function Customers({ facts, lang }: { facts: Facts; lang: Lang }) {
  const [openTier, setOpenTier] = useState<string | null>(null);
  useEffect(() => setOpenTier(null), [facts.merchant.merchant_id]);
  const t = translator(lang);
  const c = facts.customers;

  return (
    <div className="view space-y-4">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Panel><Figure size="md" label={t("Customers", "ग्राहक", "ग्राहक")} value={c.total.toLocaleString("en-IN")} /></Panel>
        <Panel><Figure size="md" label={t("Regulars", "नियमित ग्राहक", "नियमित ग्राहक")} value={String(c.loyalists)} sub={`${c.loyalistRevenueShare}% ${t("of revenue", "कमाई का", "उत्पन्नाचे")}`} /></Panel>
        <Panel><Figure size="md" label={t("Gone quiet", "आना बंद", "येणे बंद")} value={String(c.atRisk)} tone="neg" /></Panel>
        <Panel><Figure size="md" label={t("Revenue at risk", "कमाई ख़तरे में", "उत्पन्न धोक्यात")} value={inrShort(c.revenueAtRisk)} tone="neg" sub={t("per month", "हर महीने", "दरमहा")} /></Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel title={t("Customer mix", "ग्राहकों का मिश्रण", "ग्राहकांचे प्रमाण")}>
          <Split
            parts={[
              { label: t("Regulars, still active", "नियमित, अब भी आ रहे हैं", "नियमित, अजूनही येतात"), value: c.loyalists, color: "#006C4E" },
              { label: t("Regulars who stopped coming", "नियमित जो आना बंद हो गए", "येणे बंद झालेले नियमित"), value: c.atRisk, color: "#B4271F" },
              { label: t("Came once", "सिर्फ़ एक बार आए", "फक्त एकदाच आले"), value: c.oneTimers, color: "#C3CEDC" },
            ]}
            total={t(`A regular visits roughly every ${c.avgGapDays} days.`, `एक नियमित ग्राहक लगभग हर ${c.avgGapDays} दिन में आता है।`, `एक नियमित ग्राहक साधारण दर ${c.avgGapDays} दिवसांनी येतो.`)}
          />
        </Panel>

        <Panel title={t("Churn radar", "ग्राहक रडार", "ग्राहक रडार")}>
          <div className="bg-neg-container rounded-md p-4 flex items-end justify-between gap-4">
            <div>
              <div className="text-label uppercase text-neg-on opacity-80">{t("Regulars past their usual gap", "सामान्य अंतराल से ज़्यादा ग़ायब", "नेहमीच्या अंतरापेक्षा जास्त गैरहजर")}</div>
              <div className="text-figure tnum text-neg-on mt-[8px]">{c.atRisk}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[17px] font-bold tnum text-neg-on">{inrShort(c.revenueAtRisk)}</div>
              <div className="text-[11.5px] text-neg-on opacity-80 font-semibold">{t("per month", "हर महीने", "दरमहा")}</div>
            </div>
          </div>
          <p className="text-[13.5px] leading-[1.6] text-ink-2 mt-5">
            {t(
              `These customers used to pay every ${c.avgGapDays} days or so and have now been silent far longer. Reaching them this week is cheaper than finding new ones.`,
              `ये लोग लगभग हर ${c.avgGapDays} दिन में आते थे और अब बहुत दिनों से नहीं आए। इन्हें इसी हफ़्ते वापस बुलाना नए ग्राहक ढूँढने से सस्ता है।`,
              `हे लोक साधारण दर ${c.avgGapDays} दिवसांनी यायचे आणि आता बरेच दिवस आलेले नाहीत. त्यांना याच आठवड्यात परत बोलावणे नवीन ग्राहक शोधण्यापेक्षा स्वस्त आहे.`
            )}
          </p>
        </Panel>
      </div>

      <Panel title={t("Who spends what", "कौन कितना ख़र्च करता है", "कोण किती खर्च करतो")} flush>
        {c.tiers.map((tier, i) => {
          const open = openTier === tier.label;
          return (
            <div key={tier.label} className={cx(i > 0 && "border-t border-outline-variant")}>
              <button
                onClick={() => setOpenTier(open ? null : tier.label)}
                aria-expanded={open}
                className={cx("state w-full flex items-center gap-4 px-5 py-[15px] text-left transition-colors", open && "bg-surface-c")}
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold text-ink">{tier.label}</span>
                  <span className="block text-[12.5px] text-ink-3 mt-[2px]">
                    {tier.count.toLocaleString("en-IN")} {t("customers", "ग्राहक", "ग्राहक")} &middot; {inrShort(tier.avgSpend)} {t("avg", "औसत", "सरासरी")}
                  </span>
                </span>

                {/* share of revenue, as a bar so the three tiers compare at a glance */}
                <span className="hidden sm:flex items-center gap-3 w-[180px] shrink-0">
                  <span className="flex-1 h-[8px] rounded-full bg-surface-high overflow-hidden">
                    <span className="block h-full rounded-full bg-primary bar-fill" style={{ width: tier.revenueSharePct + "%" }} />
                  </span>
                  <span className="text-[13px] font-bold tnum text-ink w-[34px] text-right">{tier.revenueSharePct}%</span>
                </span>

                <svg width="11" height="7" viewBox="0 0 12 8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
                  className={cx("shrink-0 text-ink-3 transition-transform duration-200", open && "rotate-180")}>
                  <path d="M1 1.5 6 6.5l5-5" />
                </svg>
              </button>

              <div className={cx("grid transition-all duration-300 ease-decel", open ? "grid-rows-[1fr]" : "grid-rows-[0fr]")}>
                <div className="overflow-hidden">
                  <div className="px-5 pb-5 bg-surface-c">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                      {[
                        [t("Revenue from this group", "इस समूह से कमाई", "या गटाकडून उत्पन्न"), inr(tier.totalSpend)],
                        [t("Average spend each", "हर एक का औसत ख़र्च", "प्रत्येकाचा सरासरी खर्च"), inr(tier.avgSpend)],
                        [t("Average visits", "औसत फेरे", "सरासरी फेऱ्या"), String(tier.avgVisits)],
                        [t("Average bill", "औसत बिल", "सरासरी बिल"), inr(tier.avgTicket)],
                      ].map(([k, v]) => (
                        <div key={k} className="rounded-md bg-surface-lowest p-[13px]">
                          <div className="text-label uppercase text-ink-3 leading-[1.3]">{k}</div>
                          <div className="text-[17px] font-bold tnum text-ink mt-[7px]">{v}</div>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 mt-4 text-[12.5px] text-ink-2">
                      <span>
                        {t("Spend range", "ख़र्च की सीमा", "खर्चाची श्रेणी")}{" "}
                        <b className="text-ink tnum font-semibold">{inr(tier.minSpend)} – {inr(tier.maxSpend)}</b>
                      </span>
                      <span>
                        {t("Share of all customers", "कुल ग्राहकों में हिस्सा", "एकूण ग्राहकांतील वाटा")}{" "}
                        <b className="text-ink tnum font-semibold">{Math.round((tier.count / Math.max(1, c.total)) * 100)}%</b>
                      </span>
                    </div>

                    {tier.atRisk > 0 && (
                      <div className="mt-4 rounded-md bg-neg-container text-neg-on px-4 py-[13px] flex items-start gap-[10px]">
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"
                          strokeLinecap="round" strokeLinejoin="round" className="mt-[2px] shrink-0">
                          <path d="M12 8v5M12 17h.01" />
                          <path d="M10.3 3.9 2.4 17.4A2 2 0 0 0 4.1 20.4h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
                        </svg>
                        <p className="text-[13px] leading-[1.55] font-semibold">
                          {t(
                            `${tier.atRisk} of this group have gone quiet past their usual gap, worth about ${inr(tier.atRisk * Math.round(tier.avgSpend / 6))} a month.`,
                            `इस समूह के ${tier.atRisk} ग्राहक सामान्य अंतराल से ज़्यादा समय से नहीं आए, महीने के लगभग ${inr(tier.atRisk * Math.round(tier.avgSpend / 6))}।`,
                            `या गटातील ${tier.atRisk} ग्राहक नेहमीच्या अंतरापेक्षा जास्त काळ आलेले नाहीत, महिन्याचे अंदाजे ${inr(tier.atRisk * Math.round(tier.avgSpend / 6))}.`
                          )}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </Panel>
    </div>
  );
}
