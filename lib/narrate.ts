import type { Facts, BriefCard } from "./types";
import { inr, inrShort } from "./analytics";

export type Lang = "en" | "hi" | "mr";

/**
 * One translator for the whole app. Components call `const t = translator(lang)`
 * and then `t(english, hindi, marathi)`. Hindi and Marathi are written in
 * Devanagari; nothing in this codebase transliterates into Latin script.
 */
export const translator = (lang: Lang) => (en: string, hi: string, mr: string) =>
  lang === "mr" ? mr : lang === "hi" ? hi : en;

export const LANGS: { k: Lang; short: string; full: string }[] = [
  { k: "en", short: "EN", full: "English" },
  { k: "hi", short: "हिं", full: "हिंदी" },
  { k: "mr", short: "मरा", full: "मराठी" },
];

const sign = (n: number) => (n >= 0 ? "+" : "−") + Math.abs(n) + "%";
const abs = (n: number) => Math.abs(n) + "%";

/** The brief Saathi shows when the merchant opens the app. Pure function of computed facts. */
export function buildBrief(f: Facts, lang: Lang = "en"): BriefCard[] {
  const L = lang;
  const _worst = () => timeBand(L, f.keys.worstBand.from, f.keys.worstBand.to, f.keys.worstBand.k);
  const _steady = () => timeBand(L, f.keys.steadyBand.from, f.keys.steadyBand.to, f.keys.steadyBand.k);
  const _peak = () => dayBand(L, f.keys.peak.day, f.keys.peak.from, f.keys.peak.to);
  const _failWhen = () => timeBand(L, f.keys.failPeak.from, f.keys.failPeak.to);
  const _window = () => offerWindow(L, f);
  const s = f.sales, c = f.customers, r = f.refunds, x = f.failed, pd = f.payday, o = f.offer;
  const basketStory = s.countChangePct >= -4 && s.ticketChangePct < -8;
  const fewer = Math.abs(s.countNow - s.countBefore);
  const redemption = Math.round(o.redemption * 100);
  const margin = Math.round(o.marginPct * 100);

  const en: BriefCard[] = [
    {
      id: "dip",
      kind: "dip",
      tag: s.changePct < 0 ? "Sales alert" : "Sales",
      tone: s.changePct < -10 ? "bad" : s.changePct < 0 ? "warn" : "good",
      title:
        s.changePct < 0
          ? `Sales fell ${abs(s.changePct)} this week while the market held`
          : `Sales grew ${abs(s.changePct)} this week`,
      body: basketStory
        ? `${s.countNow} bills came in, ${sign(s.countChangePct)} on last week, so customers kept coming. Each bill fell from ${inr(s.ticketBefore)} to ${inr(s.ticketNow)}. ${f.merchant.cohortSize} ${f.merchant.cohortLabel} moved ${sign(s.cohortChangePct)}, so this is your shop, not the market.`
        : `Bill size barely moved at ${inr(s.ticketNow)}, but you served ${fewer} fewer customers, ${sign(s.countChangePct)} on last week. ${f.merchant.cohortSize} ${f.merchant.cohortLabel} moved ${sign(s.cohortChangePct)}, so this is your shop, not the market.`,
      metric: inrShort(s.last7 - s.prev7),
      metricLabel: "vs last week",
      action: `${_worst()} is down ${abs(s.worstBand.changePct)}. Start there.`,
    },
    {
      id: "churn",
      kind: "churn",
      tag: "Churn radar",
      tone: c.atRisk > 0 ? "warn" : "good",
      title: `${c.atRisk} regulars have stopped coming`,
      body: `They used to pay you every few days and have now been quiet past their usual gap. Together they were worth ${inr(c.revenueAtRisk)} a month. Your ${c.loyalists} active regulars still bring ${c.loyalistRevenueShare}% of all revenue.`,
      metric: inrShort(c.revenueAtRisk),
      metricLabel: "monthly revenue at risk",
      action: "Win them back before the gap becomes permanent.",
    },
    {
      id: "offer",
      kind: "offer",
      tag: "Recommended offer",
      tone: "good",
      title: offerHeadline(lang, f),
      body: `At a ${redemption}% redemption rate this brings back about ${inr(o.projectedRecovery)} in sales. After ${inr(o.cost)} of cashback and ${margin}% margin, you keep ${inr(o.netGain)}.`,
      metric: o.roi + "x",
      metricLabel: "return on offer spend",
      action: `Launch for ${_window().toLowerCase()}`,
    },
    {
      id: "refund",
      kind: "refund",
      tag: "Refund leak",
      tone: r.multiple >= 2 ? "bad" : "warn",
      title: `Refunds are running ${r.multiple}× your normal rate`,
      body: `${r.rateNow}% of bills are being refunded against ${r.rateBefore}% before. ${refundFinding(L, f)}`,
      metric: inrShort(r.value),
      metricLabel: "refunded in 90 days",
      action: "Check who is at the counter during " + r.hotspot,
    },
    {
      id: "failed",
      kind: "failed",
      tag: "Lost revenue",
      tone: "bad",
      title: `${x.count7} payments failed this week, ${inr(x.lostValue7)} walked out`,
      body: `${failFinding(L, f)} Over three weeks that splits into ${x.technical} bank timeouts, ${x.congestion} customers abandoning mid payment and ${x.insufficient} with low balance.`,
      metric: inrShort(x.lostValue7),
      metricLabel: "lost in 7 days",
      action: x.technical >= x.congestion ? "Send fallback payment links" : "Add a second payment point in the rush",
    },
    {
      id: "payday",
      kind: "payday",
      tag: "Payday pattern",
      tone: "info",
      title: `Bills are ${pd.paydayMultiple}× bigger in the first week of the month`,
      body: `Between the 1st and 7th your average bill is ${inr(pd.paydayAvgTicket)} against ${inr(pd.restAvgTicket)} for the rest of the month, and most of it lands in the ${pd.topBandPayday} range. ${pd.recommendation}`,
      metric: pd.paydayMultiple + "x",
      metricLabel: "payday week lift",
      action: "Plan stock around the 1st",
    },
  ];

  if (lang === "en") return en;

  const hi: BriefCard[] = [
    {
      ...en[0],
      tag: s.changePct < 0 ? "बिक्री चेतावनी" : "बिक्री",
      metricLabel: "पिछले हफ़्ते से",
      title:
        s.changePct < 0
          ? `इस हफ़्ते बिक्री ${abs(s.changePct)} गिरी, जबकि बाज़ार नहीं गिरा`
          : `इस हफ़्ते बिक्री ${abs(s.changePct)} बढ़ी`,
      body: basketStory
        ? `${s.countNow} बिल बने, पिछले हफ़्ते से ${sign(s.countChangePct)}, यानी ग्राहक आते रहे। लेकिन हर बिल ${inr(s.ticketBefore)} से घटकर ${inr(s.ticketNow)} रह गया। आस-पास की ${f.merchant.cohortSize} दुकानें ${sign(s.cohortChangePct)} पर हैं, इसलिए दिक़्क़त बाज़ार में नहीं, आपकी दुकान में है।`
        : `बिल का आकार ${inr(s.ticketNow)} पर लगभग वही रहा, लेकिन ${fewer} ग्राहक कम आए, पिछले हफ़्ते से ${sign(s.countChangePct)}। आस-पास की ${f.merchant.cohortSize} दुकानें ${sign(s.cohortChangePct)} पर हैं, इसलिए दिक़्क़त बाज़ार में नहीं, आपकी दुकान में है।`,
      action: `${_worst()} में ${abs(s.worstBand.changePct)} की गिरावट है। वहीं से शुरू कीजिए।`,
    },
    {
      ...en[1],
      tag: "ग्राहक रडार",
      metricLabel: "हर महीने का जोखिम",
      title: `${c.atRisk} पुराने ग्राहक आना बंद हो गए`,
      body: `ये लोग हर कुछ दिन में आते थे और अब अपने सामान्य अंतराल से ज़्यादा समय से नहीं आए। इनसे महीने के ${inr(c.revenueAtRisk)} आते थे। आपके ${c.loyalists} नियमित ग्राहक अब भी कुल कमाई का ${c.loyalistRevenueShare}% देते हैं।`,
      action: "इन्हें अभी वापस बुलाइए, वरना ये हमेशा के लिए चले जाएँगे।",
    },
    {
      ...en[2],
      tag: "सुझाया गया ऑफ़र",
      metricLabel: "ऑफ़र पर रिटर्न",
      body: `${redemption}% लोग ऑफ़र इस्तेमाल करें तो लगभग ${inr(o.projectedRecovery)} की बिक्री वापस आएगी। ${inr(o.cost)} कैशबैक और ${margin}% मार्जिन के बाद आपके पास ${inr(o.netGain)} बचते हैं।`,
      action: `${_window()} के लिए शुरू कीजिए`,
    },
    {
      ...en[3],
      tag: "रिफ़ंड लीक",
      metricLabel: "90 दिनों में रिफ़ंड",
      title: `रिफ़ंड सामान्य से ${r.multiple}× ज़्यादा हो रहे हैं`,
      body: `${r.rateNow}% बिल रिफ़ंड हो रहे हैं, पहले ${r.rateBefore}% थे। सबसे ज़्यादा ${r.hotspot} के बीच, कुल का ${r.hotspotShare}%। यह भीड़ के समय सामान देने में हुई ग़लती लगती है, सामान ख़राब होने की नहीं।`,
      action: r.hotspot + " के समय काउंटर कौन सँभाल रहा है, यह देखिए",
    },
    {
      ...en[4],
      tag: "गया हुआ पैसा",
      metricLabel: "7 दिनों में नुकसान",
      title: `${x.count7} पेमेंट फ़ेल हुए, ${inr(x.lostValue7)} चला गया`,
      body: `तीन हफ़्तों में ${x.technical} बैंक टाइमआउट, ${x.congestion} ग्राहक बीच में ही चले गए, और ${x.insufficient} के खाते में पैसे कम थे। सबसे ज़्यादा ${_failWhen()} के बीच।`,
      action: x.technical >= x.congestion ? "फ़ॉलबैक पेमेंट लिंक भेजिए" : "भीड़ के समय दूसरा पेमेंट पॉइंट लगाइए",
    },
    {
      ...en[5],
      tag: "पगार के दिनों का पैटर्न",
      metricLabel: "पगार हफ़्ते की बढ़त",
      title: `महीने के पहले हफ़्ते बिल ${pd.paydayMultiple}× बड़े होते हैं`,
      body: `1 से 7 तारीख़ तक औसत बिल ${inr(pd.paydayAvgTicket)} रहता है, बाक़ी महीने ${inr(pd.restAvgTicket)}। ज़्यादातर ${pd.topBandPayday} की रेंज में। इसी हिसाब से स्टॉक रखिए।`,
      action: "1 तारीख़ के आस-पास स्टॉक बढ़ाइए",
    },
  ];

  if (lang === "hi") return hi;

  const mr: BriefCard[] = [
    {
      ...en[0],
      tag: s.changePct < 0 ? "विक्री इशारा" : "विक्री",
      metricLabel: "मागच्या आठवड्याच्या तुलनेत",
      title:
        s.changePct < 0
          ? `या आठवड्यात विक्री ${abs(s.changePct)} घसरली, पण बाजार घसरला नाही`
          : `या आठवड्यात विक्री ${abs(s.changePct)} वाढली`,
      body: basketStory
        ? `${s.countNow} बिल झाले, मागच्या आठवड्यापेक्षा ${sign(s.countChangePct)}, म्हणजे ग्राहक येतच होते. पण प्रत्येक बिल ${inr(s.ticketBefore)} वरून ${inr(s.ticketNow)} पर्यंत खाली आले. जवळची ${f.merchant.cohortSize} दुकाने ${sign(s.cohortChangePct)} वर आहेत, त्यामुळे अडचण बाजारात नाही, तुमच्या दुकानात आहे.`
        : `बिलाचा आकार ${inr(s.ticketNow)} वर जवळपास तसाच राहिला, पण ${fewer} ग्राहक कमी आले, मागच्या आठवड्यापेक्षा ${sign(s.countChangePct)}. जवळची ${f.merchant.cohortSize} दुकाने ${sign(s.cohortChangePct)} वर आहेत, त्यामुळे अडचण बाजारात नाही, तुमच्या दुकानात आहे.`,
      action: `${_worst()} मध्ये ${abs(s.worstBand.changePct)} घट आहे. तिथूनच सुरुवात करा.`,
    },
    {
      ...en[1],
      tag: "ग्राहक रडार",
      metricLabel: "दरमहा धोक्यात",
      title: `${c.atRisk} जुने ग्राहक येणे बंद झाले`,
      body: `हे लोक दर काही दिवसांनी यायचे आणि आता त्यांच्या नेहमीच्या अंतरापेक्षा जास्त काळ आलेले नाहीत. त्यांच्याकडून महिन्याला ${inr(c.revenueAtRisk)} मिळायचे. तुमचे ${c.loyalists} नियमित ग्राहक अजूनही एकूण उत्पन्नाच्या ${c.loyalistRevenueShare}% देतात.`,
      action: "त्यांना आताच परत बोलवा, नाहीतर ते कायमचे जातील.",
    },
    {
      ...en[2],
      tag: "सुचवलेली ऑफर",
      metricLabel: "ऑफरवर परतावा",
      body: `${redemption}% लोकांनी ऑफर वापरली तर सुमारे ${inr(o.projectedRecovery)} ची विक्री परत येईल. ${inr(o.cost)} कॅशबॅक आणि ${margin}% मार्जिननंतर तुमच्याकडे ${inr(o.netGain)} शिल्लक राहतात.`,
      action: `${_window()} साठी सुरू करा`,
    },
    {
      ...en[3],
      tag: "रिफंड गळती",
      metricLabel: "90 दिवसांत रिफंड",
      title: `रिफंड नेहमीपेक्षा ${r.multiple}× जास्त होत आहेत`,
      body: `${r.rateNow}% बिल परत होत आहेत, पूर्वी ${r.rateBefore}% होते. सर्वाधिक ${r.hotspot} दरम्यान, एकूण ${r.hotspotShare}%. ही गर्दीच्या वेळी माल देताना झालेली चूक दिसते, माल खराब असण्याची नाही.`,
      action: r.hotspot + " या वेळेत काउंटरवर कोण आहे ते पहा",
    },
    {
      ...en[4],
      tag: "गेलेला पैसा",
      metricLabel: "7 दिवसांत नुकसान",
      title: `${x.count7} पेमेंट फेल झाले, ${inr(x.lostValue7)} गेले`,
      body: `तीन आठवड्यांत ${x.technical} बँक टाइमआउट, ${x.congestion} ग्राहक मध्येच निघून गेले, आणि ${x.insufficient} जणांच्या खात्यात पैसे कमी होते. सर्वाधिक ${_failWhen()} दरम्यान.`,
      action: x.technical >= x.congestion ? "फॉलबॅक पेमेंट लिंक पाठवा" : "गर्दीच्या वेळी दुसरा पेमेंट पॉइंट ठेवा",
    },
    {
      ...en[5],
      tag: "पगाराच्या दिवसांचा पॅटर्न",
      metricLabel: "पगार आठवड्यातील वाढ",
      title: `महिन्याच्या पहिल्या आठवड्यात बिल ${pd.paydayMultiple}× मोठे असतात`,
      body: `1 ते 7 तारखेपर्यंत सरासरी बिल ${inr(pd.paydayAvgTicket)} असते, उरलेल्या महिन्यात ${inr(pd.restAvgTicket)}. बहुतेक ${pd.topBandPayday} या श्रेणीत. त्यानुसारच स्टॉक ठेवा.`,
      action: "1 तारखेच्या आसपास स्टॉक वाढवा",
    },
  ];
  return mr;
}

/** Used when no model key is configured, or the model call fails. Never leaves the demo blank. */
export function fallbackAsk(f: Facts, q: string, lang: Lang): string {
  const L = lang;
  const _worst = () => timeBand(L, f.keys.worstBand.from, f.keys.worstBand.to, f.keys.worstBand.k);
  const _steady = () => timeBand(L, f.keys.steadyBand.from, f.keys.steadyBand.to, f.keys.steadyBand.k);
  const _peak = () => dayBand(L, f.keys.peak.day, f.keys.peak.from, f.keys.peak.to);
  const _failWhen = () => timeBand(L, f.keys.failPeak.from, f.keys.failPeak.to);
  const _window = () => offerWindow(L, f);
  const query = q.toLowerCase();
  const s = f.sales, c = f.customers, r = f.refunds, x = f.failed, pd = f.payday, o = f.offer;
  const hit = (...k: string[]) => k.some((w) => query.includes(w));
  const pick = (en: string, hi: string, mr: string) => (lang === "mr" ? mr : lang === "hi" ? hi : en);
  const redemption = Math.round(o.redemption * 100);

  if (hit("refund", "रिफ़ंड", "रिफंड", "परत", "वापस"))
    return pick(
      `Refunds are at ${r.rateNow}% against a ${r.rateBefore}% baseline, that is ${r.multiple} times normal. ${r.hotspotShare}% of them land in ${r.hotspot} and ${inr(r.value)} went back over 90 days. Next step: check who is handling the counter in that slot.`,
      `रिफ़ंड अभी ${r.rateNow}% पर हैं, पहले ${r.rateBefore}% थे, यानी सामान्य से ${r.multiple} गुना। इनमें से ${r.hotspotShare}% ${r.hotspot} के बीच होते हैं और 90 दिनों में ${inr(r.value)} वापस गया। अगला क़दम: उस समय काउंटर पर कौन है, यह देखिए।`,
      `रिफंड सध्या ${r.rateNow}% आहेत, पूर्वी ${r.rateBefore}% होते, म्हणजे नेहमीपेक्षा ${r.multiple} पट. त्यातील ${r.hotspotShare}% ${r.hotspot} दरम्यान होतात आणि 90 दिवसांत ${inr(r.value)} परत गेले. पुढचे पाऊल: त्या वेळी काउंटरवर कोण आहे ते तपासा.`
    );

  if (hit("fail", "timeout", "decline", "फ़ेल", "फेल", "टाइमआउट"))
    return pick(
      `${x.count7} payments failed last week and ${inr(x.lostValue7)} walked out. Across three weeks: ${x.technical} bank timeouts, ${x.congestion} customers abandoning mid payment, ${x.insufficient} low balance. The worst slot is ${_failWhen()}. Next step: ${x.technical >= x.congestion ? "send a fallback payment link on every timeout" : "open a second payment point during the rush"}.`,
      `पिछले हफ़्ते ${x.count7} पेमेंट फ़ेल हुए और ${inr(x.lostValue7)} का नुकसान हुआ। तीन हफ़्तों का हिसाब: ${x.technical} बैंक टाइमआउट, ${x.congestion} ग्राहक बीच में चले गए, ${x.insufficient} के खाते में पैसे कम। सबसे ख़राब समय ${_failWhen()}। अगला क़दम: ${x.technical >= x.congestion ? "हर टाइमआउट पर फ़ॉलबैक पेमेंट लिंक भेजिए" : "भीड़ के समय दूसरा पेमेंट पॉइंट खोलिए"}।`,
      `मागच्या आठवड्यात ${x.count7} पेमेंट फेल झाले आणि ${inr(x.lostValue7)} चे नुकसान झाले. तीन आठवड्यांचा हिशोब: ${x.technical} बँक टाइमआउट, ${x.congestion} ग्राहक मध्येच गेले, ${x.insufficient} जणांकडे पैसे कमी. सर्वात वाईट वेळ ${_failWhen()}. पुढचे पाऊल: ${x.technical >= x.congestion ? "प्रत्येक टाइमआउटला फॉलबॅक पेमेंट लिंक पाठवा" : "गर्दीच्या वेळी दुसरा पेमेंट पॉइंट उघडा"}.`
    );

  if (hit("customer", "repeat", "churn", "loyal", "ग्राहक", "गिऱ्हाईक"))
    return pick(
      `Of ${c.total} customers, ${c.loyalists} are regulars and they carry ${c.loyalistRevenueShare}% of revenue, while ${c.oneTimers} came only once. ${c.atRisk} regulars have gone quiet past their usual gap, putting ${inr(c.revenueAtRisk)} a month at risk. Next step: send those ${c.atRisk} an offer this weekend.`,
      `${c.total} ग्राहकों में से ${c.loyalists} नियमित हैं और वे कुल कमाई का ${c.loyalistRevenueShare}% देते हैं, जबकि ${c.oneTimers} सिर्फ़ एक बार आए। ${c.atRisk} नियमित ग्राहक अपने सामान्य अंतराल से ज़्यादा समय से नहीं आए, जिससे महीने के ${inr(c.revenueAtRisk)} ख़तरे में हैं। अगला क़दम: इन ${c.atRisk} लोगों को इस वीकेंड ऑफ़र भेजिए।`,
      `${c.total} ग्राहकांपैकी ${c.loyalists} नियमित आहेत आणि ते एकूण उत्पन्नाच्या ${c.loyalistRevenueShare}% देतात, तर ${c.oneTimers} फक्त एकदाच आले. ${c.atRisk} नियमित ग्राहक त्यांच्या नेहमीच्या अंतरापेक्षा जास्त काळ आलेले नाहीत, त्यामुळे महिन्याचे ${inr(c.revenueAtRisk)} धोक्यात आहेत. पुढचे पाऊल: या ${c.atRisk} जणांना या वीकेंडला ऑफर पाठवा.`
    );

  if (hit("offer", "cashback", "discount", "campaign", "ऑफ़र", "ऑफर", "कैशबैक", "कॅशबॅक"))
    return pick(
      `Recommended: ${offerHeadline(L, f)}. At ${redemption}% redemption that is ${inr(o.projectedRecovery)} of sales back for ${inr(o.cost)} of cashback, leaving ${inr(o.netGain)} after margin, a ${o.roi}x return. Launch it for ${_window().toLowerCase()}.`,
      `सुझाव: ${offerHeadline(L, f)}। ${redemption}% रिडेम्पशन पर ${inr(o.projectedRecovery)} की बिक्री वापस आएगी, ${inr(o.cost)} कैशबैक ख़र्च होगा, मार्जिन के बाद ${inr(o.netGain)} बचेंगे, यानी ${o.roi}x रिटर्न। ${_window()} के लिए शुरू कीजिए।`,
      `सूचना: ${offerHeadline(L, f)}. ${redemption}% रिडेम्पशनवर ${inr(o.projectedRecovery)} ची विक्री परत येईल, ${inr(o.cost)} कॅशबॅक खर्च होईल, मार्जिननंतर ${inr(o.netGain)} शिल्लक राहतील, म्हणजे ${o.roi}x परतावा. ${_window()} साठी सुरू करा.`
    );

  if (hit("payday", "month", "salary", "पगार", "महीन", "महिन", "तारीख", "तारख"))
    return pick(
      `Between the 1st and 7th your average bill is ${inr(pd.paydayAvgTicket)} against ${inr(pd.restAvgTicket)} for the rest of the month, a ${pd.paydayMultiple}x lift, mostly in the ${pd.topBandPayday} range. ${pd.recommendation}`,
      `1 से 7 तारीख़ तक औसत बिल ${inr(pd.paydayAvgTicket)} है, बाक़ी महीने ${inr(pd.restAvgTicket)}, यानी ${pd.paydayMultiple}× ज़्यादा। ज़्यादातर ${pd.topBandPayday} की रेंज में। इसी हिसाब से स्टॉक की योजना बनाइए।`,
      `1 ते 7 तारखेपर्यंत सरासरी बिल ${inr(pd.paydayAvgTicket)} आहे, उरलेल्या महिन्यात ${inr(pd.restAvgTicket)}, म्हणजे ${pd.paydayMultiple}× जास्त. बहुतेक ${pd.topBandPayday} या श्रेणीत. त्यानुसार स्टॉकचे नियोजन करा.`
    );

  if (hit("time", "hour", "peak", "busy", "window", "समय", "वेळ", "गर्दी", "भीड़"))
    return pick(
      `Your strongest window is ${_peak()}. Right now the weakest slot is ${_worst()} at ${abs(s.worstBand.changePct)} down, while ${_steady()} is at ${abs(s.steadyBand.changePct)}.`,
      `सबसे ज़्यादा बिक्री ${_peak()} में होती है। अभी सबसे कमज़ोर समय ${_worst()} है, ${abs(s.worstBand.changePct)} नीचे, जबकि ${_steady()} ${abs(s.steadyBand.changePct)} पर है।`,
      `सर्वाधिक विक्री ${_peak()} मध्ये होते. सध्या सर्वात कमकुवत वेळ ${_worst()} आहे, ${abs(s.worstBand.changePct)} खाली, तर ${_steady()} ${abs(s.steadyBand.changePct)} वर आहे.`
    );

  // default: the sales answer
  return pick(
    `You did ${inr(s.last7)} over the last 7 days against ${inr(s.prev7)} the week before, ${sign(s.changePct)}. Bills went from ${s.countBefore} to ${s.countNow} (${sign(s.countChangePct)}) and the average bill from ${inr(s.ticketBefore)} to ${inr(s.ticketNow)} (${sign(s.ticketChangePct)}). ${f.merchant.cohortSize} ${f.merchant.cohortLabel} moved ${sign(s.cohortChangePct)}. ${_worst()} carries most of the fall.`,
    `पिछले 7 दिनों में ${inr(s.last7)} की बिक्री हुई, उससे पहले के हफ़्ते ${inr(s.prev7)}, यानी ${sign(s.changePct)}। बिल ${s.countBefore} से ${s.countNow} हुए (${sign(s.countChangePct)}) और औसत बिल ${inr(s.ticketBefore)} से ${inr(s.ticketNow)} (${sign(s.ticketChangePct)})। आस-पास की ${f.merchant.cohortSize} दुकानें ${sign(s.cohortChangePct)} पर हैं। सबसे ज़्यादा गिरावट ${_worst()} में है।`,
    `मागच्या 7 दिवसांत ${inr(s.last7)} ची विक्री झाली, त्याआधीच्या आठवड्यात ${inr(s.prev7)}, म्हणजे ${sign(s.changePct)}. बिल ${s.countBefore} वरून ${s.countNow} झाले (${sign(s.countChangePct)}) आणि सरासरी बिल ${inr(s.ticketBefore)} वरून ${inr(s.ticketNow)} (${sign(s.ticketChangePct)}). जवळची ${f.merchant.cohortSize} दुकाने ${sign(s.cohortChangePct)} वर आहेत. सर्वाधिक घट ${_worst()} मध्ये आहे.`
  );
}

/** The only numbers the model is allowed to use. */
export function factSheet(f: Facts): string {
  const s = f.sales, c = f.customers, r = f.refunds, x = f.failed, pd = f.payday, o = f.offer;
  return JSON.stringify(
    {
      shop: `${f.merchant.name}, ${f.merchant.category}, ${f.merchant.area}`,
      window: "last 7 days vs the 7 before, from 6 months of payment data",
      sales_last7: s.last7, sales_prev7: s.prev7, sales_change_pct: s.changePct,
      sales_yesterday: s.yesterday,
      peer_group: `${f.merchant.cohortSize} ${f.merchant.cohortLabel}`,
      peer_change_pct: s.cohortChangePct,
      avg_bill_now: s.ticketNow, avg_bill_before: s.ticketBefore, avg_bill_change_pct: s.ticketChangePct,
      bill_count_now: s.countNow, bill_count_before: s.countBefore, bill_count_change_pct: s.countChangePct,
      weakest_time_band: s.worstBand, steadiest_time_band: s.steadyBand,
      busiest_window: s.peakHourLabel,
      payday_avg_bill: pd.paydayAvgTicket, rest_of_month_avg_bill: pd.restAvgTicket,
      payday_multiple: pd.paydayMultiple, payday_top_range: pd.topBandPayday,
      customers_total: c.total, regulars: c.loyalists, one_timers: c.oneTimers,
      regulars_revenue_share_pct: c.loyalistRevenueShare,
      at_risk_regulars: c.atRisk, monthly_revenue_at_risk: c.revenueAtRisk,
      refund_rate_now_pct: r.rateNow, refund_rate_before_pct: r.rateBefore,
      refund_multiple: r.multiple, refund_value_90d: r.value,
      refund_hotspot: r.hotspot, refund_hotspot_share_pct: r.hotspotShare,
      failed_count_7d: x.count7, failed_value_7d: x.lostValue7,
      failed_bank_timeouts_21d: x.technical, failed_customer_abandoned_21d: x.congestion,
      failed_low_balance_21d: x.insufficient, failed_worst_slot: x.peakHourLabel,
      recommended_offer: o.headline, offer_cost: o.cost, offer_recovered_sales: o.projectedRecovery,
      offer_net_gain: o.netGain, offer_roi: o.roi,
    },
    null,
    0
  );
}

/** Used for the morning hero when no model is configured, or the call fails. */
export function fallbackHeadline(f: Facts, lang: Lang): string {
  const _worst = () => timeBand(lang, f.keys.worstBand.from, f.keys.worstBand.to, f.keys.worstBand.k);
  const _peak = () => dayBand(lang, f.keys.peak.day, f.keys.peak.from, f.keys.peak.to);
  const s = f.sales, c = f.customers;
  const up = s.changePct > 0;
  const pct = Math.abs(s.changePct);
  const basket = Math.abs(s.ticketChangePct) > Math.abs(s.countChangePct);
  const delta = Math.abs(s.countNow - s.countBefore);

  const driver = basket
    ? {
        en: `bill size moved ${s.ticketChangePct >= 0 ? "up" : "down"} to ${inr(s.ticketNow)}`,
        hi: `बिल का आकार ${s.ticketChangePct >= 0 ? "बढ़कर" : "घटकर"} ${inr(s.ticketNow)} हो गया`,
        mr: `बिलाचा आकार ${s.ticketChangePct >= 0 ? "वाढून" : "घटून"} ${inr(s.ticketNow)} झाला`,
      }
    : {
        en: `${delta} ${up ? "more" : "fewer"} customers paid`,
        hi: `${delta} ग्राहक ${up ? "ज़्यादा" : "कम"} आए`,
        mr: `${delta} ग्राहक ${up ? "जास्त" : "कमी"} आले`,
      };

  if (lang === "hi") {
    return up
      ? `बिक्री ${pct}% बढ़ी क्योंकि ${driver.hi}। सबसे अच्छा समय ${_peak()} है। ${c.atRisk} पुराने ग्राहक अब भी नहीं लौटे हैं।`
      : `बिक्री ${pct}% गिरी क्योंकि ${driver.hi}। सबसे ज़्यादा असर ${_worst()} में है, और ${c.atRisk} नियमित ग्राहक आना बंद कर चुके हैं।`;
  }
  if (lang === "mr") {
    return up
      ? `विक्री ${pct}% वाढली कारण ${driver.mr}. सर्वात चांगली वेळ ${_peak()} आहे. ${c.atRisk} जुने ग्राहक अजूनही परतलेले नाहीत.`
      : `विक्री ${pct}% घसरली कारण ${driver.mr}. सर्वाधिक परिणाम ${_worst()} मध्ये आहे, आणि ${c.atRisk} नियमित ग्राहक येणे बंद झाले आहेत.`;
  }
  return up
    ? `Sales are up ${pct}% because ${driver.en}. Your strongest window is ${_peak()}. ${c.atRisk} regulars are still missing.`
    : `Sales are down ${pct}% because ${driver.en}. ${_worst()} carries most of it, and ${c.atRisk} regulars have gone quiet.`;
}

/* ------------------------------------------------------------------ *
 * Sentences the analytics engine used to author in English. Built here
 * from raw keys instead, so Hindi and Marathi read natively rather than
 * showing a translated-looking English string.
 * ------------------------------------------------------------------ */

const DAYS_L: Record<Lang, string[]> = {
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
  hi: ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
  mr: ["रविवार", "सोमवार", "मंगळवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"],
};

const PERIOD: Record<Lang, Record<string, string>> = {
  en: { morning: "Morning", afternoon: "Afternoon", evening: "Evening", night: "Night" },
  hi: { morning: "सुबह", afternoon: "दोपहर", evening: "शाम", night: "रात" },
  mr: { morning: "सकाळी", afternoon: "दुपारी", evening: "संध्याकाळी", night: "रात्री" },
};

const periodOf = (h: number) => (h < 12 ? "morning" : h < 17 ? "afternoon" : h < 22 ? "evening" : "night");
const h12 = (h: number) => (h % 12 === 0 ? 12 : h % 12);

/** "Evening 5–9 PM" / "शाम 5–9 बजे" / "संध्याकाळी 5–9 वाजता" */
export function timeBand(lang: Lang, from: number, to: number, key?: string) {
  const word = PERIOD[lang][key ?? periodOf(from)];
  const range = `${h12(from)}–${h12(to)}`;
  if (lang === "hi") return `${word} ${range} बजे`;
  if (lang === "mr") return `${word} ${range} वाजता`;
  return `${word} ${range} ${to < 12 ? "AM" : "PM"}`;
}

export function dayBand(lang: Lang, day: number, from: number, to: number) {
  return `${DAYS_L[lang][day]} ${timeBand(lang, from, to)}`;
}

export function offerHeadline(lang: Lang, f: Facts) {
  const k = f.keys.offer;
  const cb = inr(k.cashback), min = inr(k.minSpend);
  if (k.churn) {
    return lang === "hi" ? `${min}+ पर ${cb} कैशबैक, उन ${k.count} नियमित ग्राहकों के लिए जो आना बंद कर चुके हैं`
      : lang === "mr" ? `${min}+ वर ${cb} कॅशबॅक, येणं बंद केलेल्या ${k.count} नियमित ग्राहकांसाठी`
      : `Flat ${cb} back on ${min}+ for ${k.count} regulars who stopped coming`;
  }
  const band = timeBand(lang, f.keys.worstBand.from, f.keys.worstBand.to, k.deadBand);
  return lang === "hi" ? `${band} के दौरान ${min}+ पर ${cb} कैशबैक`
    : lang === "mr" ? `${band} ${min}+ वर ${cb} कॅशबॅक`
    : `Flat ${cb} back on ${min}+ during ${band}`;
}

export function offerRule(lang: Lang, f: Facts) {
  const cb = inr(f.keys.offer.cashback), min = inr(f.keys.offer.minSpend);
  return lang === "hi" ? `${cb} कैशबैक, कम से कम ${min} का बिल, हर ग्राहक एक बार`
    : lang === "mr" ? `${cb} कॅशबॅक, किमान ${min} चं बिल, प्रत्येक ग्राहकाला एकदा`
    : `${cb} cashback, minimum bill ${min}, one use per customer`;
}

export function rootCause(lang: Lang, f: Facts) {
  const band = timeBand(lang, f.keys.worstBand.from, f.keys.worstBand.to, f.keys.worstBand.k);
  if (f.keys.cause === "basket") {
    return lang === "hi" ? "ग्राहक उतने ही आए। हर बिल छोटा हुआ, यानी नुकसान बिल के आकार का है, ग्राहकों का नहीं।"
      : lang === "mr" ? "ग्राहक तेवढेच आले. प्रत्येक बिल लहान झालं, म्हणजे तोटा बिलाच्या आकाराचा आहे, ग्राहकांचा नाही."
      : "Footfall held up. Each bill got smaller, so the loss is basket size, not customers.";
  }
  if (f.keys.cause === "footfall") {
    return lang === "hi" ? "बिल का आकार वही रहा। कम लोग आए, यानी नुकसान ग्राहकों की संख्या का है, दाम का नहीं।"
      : lang === "mr" ? "बिलाचा आकार तोच राहिला. कमी लोक आले, म्हणजे तोटा ग्राहकसंख्येचा आहे, किमतीचा नाही."
      : "Bill size held up. Fewer people paid, so the loss is footfall, not pricing.";
  }
  return lang === "hi" ? `ग्राहक और बिल दोनों बदले, सबसे ज़्यादा असर ${band} में।`
    : lang === "mr" ? `ग्राहक आणि बिल दोन्ही बदलले, सर्वात जास्त परिणाम ${band} मध्ये.`
    : `Both footfall and basket size moved, with ${band.toLowerCase()} carrying most of the decline.`;
}

export function refundFinding(lang: Lang, f: Facts) {
  const r = f.keys.refundHotspot;
  const when = timeBand(lang, r.from, r.to);
  const lo = inrShort(r.lo), hi = Number.isFinite(r.hi) ? inrShort(r.hi) : "";
  const band = hi ? `${lo}–${hi}` : `${lo}+`;
  return lang === "hi"
    ? `${r.sharePct}% रिफ़ंड ${when} होते हैं, ज़्यादातर ${band} के बिलों पर। यह भीड़ के समय की गड़बड़ी है, सामान की ख़राबी नहीं।`
    : lang === "mr"
    ? `${r.sharePct}% रिफंड ${when} होतात, बहुतेक ${band} च्या बिलांवर. ही गर्दीच्या वेळची चूक आहे, मालाचा दोष नाही.`
    : `${r.sharePct}% of refunds land in ${when}, concentrated on ${band} bills. That is a rush-hour handover pattern, not a product fault.`;
}

export function failFinding(lang: Lang, f: Facts) {
  const when = timeBand(lang, f.keys.failPeak.from, f.keys.failPeak.to);
  if (f.keys.failTechnical) {
    return lang === "hi" ? `ज़्यादातर पेमेंट ${when} बैंक टाइमआउट से रुके। बिक्री गँवाने के बजाय फ़ॉलबैक पेमेंट लिंक भेजें।`
      : lang === "mr" ? `बहुतेक पेमेंट ${when} बँक टाइमआउटमुळे अडली. विक्री गमावण्यापेक्षा फॉलबॅक पेमेंट लिंक पाठवा.`
      : `Most drop-offs are bank timeouts in ${when}. Send a fallback payment link instead of losing the sale.`;
  }
  return lang === "hi" ? `ज़्यादातर ग्राहक ${when} पेमेंट बीच में छोड़ देते हैं। यह काउंटर पर भीड़ है, बैंक की दिक़्क़त नहीं।`
    : lang === "mr" ? `बहुतेक ग्राहक ${when} पेमेंट अर्धवट सोडतात. ही काउंटरवरची गर्दी आहे, बँकेची अडचण नाही.`
    : `Most drop-offs are customers abandoning mid payment in ${when}. That is counter congestion, not a bank problem.`;
}

export function paydayAdvice(lang: Lang, f: Facts) {
  if (f.keys.paydayStrong) {
    return lang === "hi" ? "1 से 7 तारीख़ के बीच ज़्यादा मुनाफ़े का सामान और EMI ऑफ़र रखें। वैल्यू पैक और छोटे सामान महीने के आख़िरी दस दिनों में।"
      : lang === "mr" ? "1 ते 7 तारखेदरम्यान जास्त नफ्याचा माल आणि EMI ऑफर ठेवा. व्हॅल्यू पॅक आणि छोटं सामान महिन्याच्या शेवटच्या दहा दिवसांत."
      : "Push high-margin stock and EMI offers in the 1st–7th window. Move value packs and small baskets to the last ten days.";
  }
  return lang === "hi" ? "महीने भर ख़र्च लगभग बराबर रहता है। दाम स्थिर रखें और 1–7 तारीख़ की बढ़त बल्क पैक पर लगाएँ, महँगे सामान पर नहीं।"
    : lang === "mr" ? "महिनाभर खर्च जवळपास सारखाच असतो. किमती स्थिर ठेवा आणि 1–7 तारखेची वाढ बल्क पॅकसाठी वापरा, महागड्या मालासाठी नाही."
    : "Spending is fairly even across the month. Hold pricing steady and use the 1st–7th lift for bulk packs rather than premium stock.";
}

/** "62 kirana stores within 1 km", in the reader's language. */
export function peerLabel(lang: Lang, f: Facts) {
  const n = f.merchant.cohortSize, km = f.merchant.cohortKm;
  const kirana = f.merchant.cohortKind === "kirana";
  if (lang === "hi")
    return `${km} किमी के अंदर ${n} ${kirana ? "किराना" : "इलेक्ट्रॉनिक्स"} दुकानें`;
  if (lang === "mr")
    return `${km} किमी परिसरातील ${n} ${kirana ? "किराणा" : "इलेक्ट्रॉनिक्स"} दुकानं`;
  return `${n} ${kirana ? "kirana stores" : "electronics retailers"} within ${km} km`;
}

/** "This weekend" or the dead band, in the reader's language. */
export function offerWindow(lang: Lang, f: Facts) {
  if (f.keys.offer.churn)
    return lang === "hi" ? "इस weekend" : lang === "mr" ? "या weekend" : "This weekend";
  return timeBand(lang, f.keys.worstBand.from, f.keys.worstBand.to, f.keys.offer.deadBand);
}
