import { NextResponse } from "next/server";
import { getFacts } from "@/lib/store";
import { factSheet, fallbackAsk, type Lang } from "@/lib/narrate";
import { complete, GUARD, activeProvider } from "@/lib/llm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const { merchantId, question, lang } = (await req.json()) as {
    merchantId: string; question: string; lang: Lang;
  };
  const facts = getFacts(merchantId);
  const L: Lang = lang === "hi" ? "hi" : lang === "mr" ? "mr" : "en";

  const style =
    L === "hi"
      ? "Reply in Hindi, written in the Devanagari script. Never transliterate Hindi into the Roman or Latin alphabet. Widely used English business terms such as UPI, QR, cashback, Autopay and offer may stay in Latin script; everything else must be Devanagari."
      : L === "mr"
      ? "Reply in Marathi, written in the Devanagari script. Write natural Marathi, not Hindi. Never transliterate Marathi into the Roman or Latin alphabet. Widely used English business terms such as UPI, QR, cashback, Autopay and offer may stay in Latin script; everything else must be Devanagari."
      : "Reply in simple Indian English.";

  const text = await complete([
    { role: "system", content: `${GUARD}\n${style}\nKeep it under 90 words.\n\nFACTS\n${factSheet(facts)}` },
    { role: "user", content: question.slice(0, 500) },
  ]);

  return NextResponse.json({
    answer: text ?? fallbackAsk(facts, question, L),
    grounded: true,
    source: text ? activeProvider() : "offline",
  });
}
