import { useContext, useEffect } from "react";
import { X, ArrowUpRight, Plus, CheckCircle2 } from "lucide-react";
import { UserContext } from "../state_management/UserContext";
import { PAGE_CONTAINER, PAGE_MAIN } from "../styles/layout";
import gulfPricing from "../data/gulfPricing.json";

type PlanKey = "prime" | "ignite" | "professional" | "executive";
type GulfCurrency = "AED" | "SAR" | "QAR" | "KWD" | "BHD" | "OMR";
type Currency = "USD" | "CAD" | "GBP" | "AUD" | "EUR" | GulfCurrency;

// Gulf prices are keyed by the USD price; links by product (see gulfPricing.json).
const GULF_PRICES: Record<string, Record<string, number>> = gulfPricing.prices;
const GULF_LINKS: Record<string, string> = gulfPricing.links;

const PLAN_LABELS: Record<PlanKey, string> = {
  prime: "Prime", ignite: "Ignite", professional: "Professional", executive: "Executive",
};
const PLAN_APPS: Record<PlanKey, number> = {
  prime: 160, ignite: 250, professional: 500, executive: 1200,
};
const PLAN_FEATURES: Record<PlanKey, string[]> = {
  prime: ["No Time Constraint", "We Find Jobs", "AI Custom Resumes", "Expert Resume Writing"],
  ignite: ["No Time Constraint", "We Find Jobs", "AI Custom Resumes", "Expert Resume Writing"],
  professional: ["No Time Constraint", "We Find Jobs", "LinkedIn Makeover", "Interview Prep Material"],
  executive: ["Cover Letter Included", "Emailing Recruiters", "Portfolio Website"],
};

const CURRENCY_SYMBOL: Record<Currency, string> = { USD: "$", CAD: "CA$", GBP: "£", AUD: "AU$", EUR: "€", AED: "AED ", SAR: "SAR ", QAR: "QAR ", KWD: "KWD ", BHD: "BHD ", OMR: "OMR " };

// Upgrade links: { to, priceUSD, priceCAD, priceGBP, urlUSD, urlCAD, urlGBP }
// priceAUD / urlAUD (and priceEUR / urlEUR) are optional: until they are filled in, those clients see "Coming soon".
const UPGRADES_DATA: Record<string, { to: PlanKey; priceUSD: number; priceCAD: number; priceGBP: number; urlUSD: string; urlCAD: string; urlGBP: string; priceAUD?: number; urlAUD?: string; priceEUR?: number; urlEUR?: string }[]> = {
  prime: [
    {
      to: "professional",
      priceUSD: 240, urlUSD: "https://buy.stripe.com/7sY7sN2128uS1DWdcz3AY08",
      priceCAD: 240, urlCAD: "https://buy.stripe.com/bJe28t9tu26u96o5K73AY0q",
      priceGBP: 220, urlGBP: "https://buy.stripe.com/5kQbJ36hi5iG96o3BZ3AY0Q",
    },
    {
      to: "executive",
      priceUSD: 490, urlUSD: "https://buy.stripe.com/fZu3cx6hi9yW82k0pN3AY09",
      priceCAD: 490, urlCAD: "https://buy.stripe.com/6oU8wRcFG4eC5Uc1tR3AY0r",
      priceGBP: 420, urlGBP: "https://buy.stripe.com/9B6aEZbBCeTg82k0pN3AY0R",
    },
  ],
  ignite: [
    {
      to: "professional",
      priceUSD: 170, urlUSD: "https://buy.stripe.com/28E6oJ9tu7qOfuM3BZ3AY0d",
      priceCAD: 170, urlCAD: "https://buy.stripe.com/00w9AV212eTg6YgfkH3AY0n",
      priceGBP: 150, urlGBP: "https://buy.stripe.com/6oU14pdJK26udmE7Sf3AY0V",
      priceAUD: 250, urlAUD: "https://buy.stripe.com/3cIeVf3564eC3M44G33AY1n",
      priceEUR: 130, urlEUR: "https://buy.stripe.com/7sY14p8pq6mKeqIegD3AY1o",
    },
    {
      to: "executive",
      priceUSD: 420, urlUSD: "https://buy.stripe.com/5kQcN7eNO7qO2I06Ob3AY0e",
      priceCAD: 420, urlCAD: "https://buy.stripe.com/fZu5kF9tueTg82kc8v3AY0v",
      priceGBP: 350, urlGBP: "https://buy.stripe.com/bJe8wRaxy8uS5Uc0pN3AY0W",
      priceAUD: 600, urlAUD: "https://buy.stripe.com/cNi5kFaxy5iG82k3BZ3AY1p",
      priceEUR: 330, urlEUR: "https://buy.stripe.com/6oUfZjbBC8uS3M4egD3AY1q",
    },
  ],
  professional: [
    {
      to: "executive",
      priceUSD: 285, urlUSD: "https://buy.stripe.com/00w7sNgVW4eCbew1tR3AY0f",
      priceCAD: 285, urlCAD: "https://buy.stripe.com/5kQ5kF212aD0eqIfkH3AY0x",
      priceGBP: 200, urlGBP: "https://buy.stripe.com/14A28t8pq26u0zSdcz3AY11",
      priceAUD: 350, urlAUD: "https://buy.stripe.com/5kQdRb0WYfXk5Uc0pN3AY1r",
      priceEUR: 200, urlEUR: "https://buy.stripe.com/00w4gBaxy3aybewa0n3AY1s",
    },
  ],
  executive: [],
};

// Booster links per plan per currency
const BOOSTERS_DATA: Record<PlanKey, { apps: number; priceUSD: number; priceCAD: number; priceGBP: number; urlUSD: string; urlCAD: string; urlGBP: string; priceAUD?: number; urlAUD?: string; priceEUR?: number; urlEUR?: string }[]> = {
  prime: [
    { apps: 250, priceUSD: 120, priceCAD: 170, priceGBP: 95, urlUSD: "https://buy.stripe.com/dRmeVf7lm8uSaas6Ob3AY05", urlCAD: "https://buy.stripe.com/00w9AV212eTg6YgfkH3AY0n", urlGBP: "https://buy.stripe.com/eVq6oJdJK26u6Yg7Sf3AY0M" },
    { apps: 500, priceUSD: 200, priceCAD: 280, priceGBP: 160, urlUSD: "https://buy.stripe.com/28E5kF3567qObewegD3AY06", urlCAD: "https://buy.stripe.com/00w7sN2124eCdmE0pN3AY0o", urlGBP: "https://buy.stripe.com/00w9AVcFGdPcciA6Ob3AY0N" },
    { apps: 1000, priceUSD: 350, priceCAD: 490, priceGBP: 275, urlUSD: "https://buy.stripe.com/00w28t35626udmE2xV3AY07", urlCAD: "https://buy.stripe.com/00w14pcFGfXk96o7Sf3AY0p", urlGBP: "https://buy.stripe.com/eVqbJ38pq5iGeqI2xV3AY0O" },
  ],
  ignite: [
    { apps: 250, priceUSD: 130, priceCAD: 180, priceGBP: 105, urlUSD: "https://buy.stripe.com/28E7sN9tufXk6Yga0n3AY0a", urlCAD: "https://buy.stripe.com/cNi3cx49ah1odmEc8v3AY0s", urlGBP: "https://buy.stripe.com/8x2bJ3bBC12q2I0dcz3AY0S", priceAUD: 199, urlAUD: "https://buy.stripe.com/00w7sNaxydPcaasgoL3AY1t", priceEUR: 99, urlEUR: "https://buy.stripe.com/8x2fZjeNOcL8aasdcz3AY1u" },
    { apps: 500, priceUSD: 220, priceCAD: 305, priceGBP: 175, urlUSD: "https://buy.stripe.com/eVqaEZ5debH4fuM7Sf3AY0b", urlCAD: "https://buy.stripe.com/9B65kF9tu12qfuM0pN3AY0t", urlGBP: "https://buy.stripe.com/aFa5kF8pqdPcgyQb4r3AY0T", priceAUD: 349, urlAUD: "https://buy.stripe.com/7sY28t212aD04Q8egD3AY1v", priceEUR: 169, urlEUR: "https://buy.stripe.com/6oUeVf7lmdPc96ogoL3AY1w" },
    { apps: 1000, priceUSD: 380, priceCAD: 530, priceGBP: 300, urlUSD: "https://buy.stripe.com/9B69AVfRS6mKdmEgoL3AY0c", urlCAD: "https://buy.stripe.com/9B69AV7lmbH46Yg8Wj3AY0u", urlGBP: "https://buy.stripe.com/6oU7sN212fXk3M48Wj3AY0U", priceAUD: 599, urlAUD: "https://buy.stripe.com/6oU5kF35626ugyQdcz3AY1x", priceEUR: 289, urlEUR: "https://buy.stripe.com/cNi8wR6hi8uS3M47Sf3AY1y" },
  ],
  professional: [
    { apps: 250, priceUSD: 120, priceCAD: 170, priceGBP: 95, urlUSD: "https://buy.stripe.com/dRmeVf7lm8uSaas6Ob3AY05", urlCAD: "https://buy.stripe.com/00w9AV212eTg6YgfkH3AY0n", urlGBP: "https://buy.stripe.com/9B6bJ3bBC3ay4Q86Ob3AY0Y", priceAUD: 179, urlAUD: "https://buy.stripe.com/5kQ4gB7lm3ayaasc8v3AY1z", priceEUR: 89, urlEUR: "https://buy.stripe.com/14AbJ349abH44Q8fkH3AY1A" },
    { apps: 500, priceUSD: 200, priceCAD: 280, priceGBP: 160, urlUSD: "https://buy.stripe.com/28E5kF3567qObewegD3AY06", urlCAD: "https://buy.stripe.com/7sYcN7eNObH41DW8Wj3AY0w", urlGBP: "https://buy.stripe.com/00w7sN8pqaD096ogoL3AY0Z", priceAUD: 319, urlAUD: "https://buy.stripe.com/8x2bJ3bBCaD01DW7Sf3AY1B", priceEUR: 149, urlEUR: "https://buy.stripe.com/bJe28t7lmcL82I01tR3AY1C" },
    { apps: 1000, priceUSD: 350, priceCAD: 490, priceGBP: 275, urlUSD: "https://buy.stripe.com/00w28t35626udmE2xV3AY07", urlCAD: "https://buy.stripe.com/00w14pcFGfXk96o7Sf3AY0p", urlGBP: "https://buy.stripe.com/fZucN7gVW12q1DWgoL3AY10", priceAUD: 549, urlAUD: "https://buy.stripe.com/cNi5kFcFG6mKdmEdcz3AY1D", priceEUR: 259, urlEUR: "https://buy.stripe.com/dRm9AVgVW7qOciAfkH3AY1E" },
  ],
  executive: [
    { apps: 250, priceUSD: 110, priceCAD: 155, priceGBP: 88, urlUSD: "https://buy.stripe.com/28EfZj9tu9yW2I0goL3AY0g", urlCAD: "https://buy.stripe.com/14A8wRfRS9yWdmEb4r3AY0y", urlGBP: "https://buy.stripe.com/dRm9AV2123ayfuM3BZ3AY13", priceAUD: 169, urlAUD: "https://buy.stripe.com/aFaaEZ6hibH4gyQ1tR3AY1F", priceEUR: 79, urlEUR: "https://buy.stripe.com/7sYdRb49a8uS4Q86Ob3AY1G" },
    { apps: 500, priceUSD: 190, priceCAD: 265, priceGBP: 150, urlUSD: "https://buy.stripe.com/fZu6oJdJK7qObew1tR3AY0h", urlCAD: "https://buy.stripe.com/5kQ6oJ356fXk1DWc8v3AY0z", urlGBP: "https://buy.stripe.com/fZufZj6hi9yW6Yg2xV3AY14", priceAUD: 299, urlAUD: "https://buy.stripe.com/fZudRbcFGdPceqI3BZ3AY1H", priceEUR: 139, urlEUR: "https://buy.stripe.com/7sYeVffRS3ay96oa0n3AY1I" },
    { apps: 1000, priceUSD: 330, priceCAD: 460, priceGBP: 260, urlUSD: "https://buy.stripe.com/4gM5kF9tu6mK1DW3BZ3AY0i", urlCAD: "https://buy.stripe.com/eVqaEZ3565iG3M4dcz3AY0A", urlGBP: "https://buy.stripe.com/28EeVfcFG6mKaas6Ob3AY15", priceAUD: 499, urlAUD: "https://buy.stripe.com/4gM28t2126mKciAegD3AY1J", priceEUR: 239, urlEUR: "https://buy.stripe.com/fZufZjfRS5iGgyQ7Sf3AY1K" },
  ],
};

function normalizePlan(raw: string | undefined): PlanKey {
  const l = (raw || "").toLowerCase();
  if (l.includes("executive")) return "executive";
  if (l.includes("professional")) return "professional";
  if (l.includes("ignite")) return "ignite";
  return "prime";
}

function detectCurrency(currency: string | undefined): Currency {
  if (!currency) return "USD";
  const c = currency.toUpperCase();
  if (c === "CAD") return "CAD";
  if (c === "GBP") return "GBP";
  if (c === "AUD") return "AUD";
  if (c === "EUR") return "EUR";
  if (c in GULF_PRICES) return c as GulfCurrency;
  return "USD";
}

type PriceRow = { priceUSD: number; priceCAD: number; priceGBP: number; urlUSD: string; urlCAD: string; urlGBP: string; priceAUD?: number; urlAUD?: string; priceEUR?: number; urlEUR?: string };

function pickPrice(row: PriceRow, currency: Currency, product: string): { price: number | undefined; url: string | undefined } {
  if (currency in GULF_PRICES) {
    return { price: GULF_PRICES[currency][row.priceUSD], url: GULF_LINKS[`${currency}_${product}`] };
  }
  if (currency === "CAD") return { price: row.priceCAD, url: row.urlCAD };
  if (currency === "GBP") return { price: row.priceGBP, url: row.urlGBP };
  if (currency === "AUD") return { price: row.priceAUD, url: row.urlAUD };
  if (currency === "EUR") return { price: row.priceEUR, url: row.urlEUR };
  return { price: row.priceUSD, url: row.urlUSD };
}

const PENDING_URL = "#"; // no Stripe link configured yet for this currency

// Append email as prefilled_email and client_reference_id so the Stripe webhook knows who paid
function withEmail(url: string, email: string | undefined): string {
  if (!email || url === "#") return url;
  const encoded = encodeURIComponent(email);
  return `${url}?prefilled_email=${encoded}&client_reference_id=${encoded}`;
}

interface Props { open: boolean; onClose: () => void; inline?: boolean; }

export default function ChoosePlan({ open, onClose, inline = false }: Props) {
  const context = useContext(UserContext);
  const userDetails = context?.userDetails;
  const currentPlan = normalizePlan(userDetails?.planType);
  const currency = detectCurrency(userDetails?.currency);
  const email = userDetails?.email;
  const sym = CURRENCY_SYMBOL[currency];

  const upgradesRaw = UPGRADES_DATA[currentPlan] || [];
  const boostersRaw = BOOSTERS_DATA[currentPlan];

  useEffect(() => {
    if (!open || inline) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose, inline]);

  if (!open) return null;

  const inner = (
    <div className={inline ? "w-full bg-gray-50 min-h-screen" : "fixed right-0 top-0 h-full w-full max-w-xl bg-gray-50 z-50 shadow-2xl flex flex-col overflow-hidden"}>

      {/* ── Header ── */}
      <div className="bg-white border-b border-gray-200">
        <div className={`flex items-center justify-between gap-4 py-5 ${inline ? PAGE_CONTAINER : "px-6"}`}>
          <div>
            <h1 className="text-lg font-bold text-gray-900 leading-tight">
              {currentPlan === "executive" ? "Boost Your Plan" : "Choose a Plan"}
            </h1>
            <p className="text-sm text-gray-500 mt-0.5">
              Currently on <span className="font-semibold text-gray-700">{PLAN_LABELS[currentPlan]}</span> · {PLAN_APPS[currentPlan]} Applications
            </p>
          </div>
          {!inline && (
            <button
              onClick={onClose}
              className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── Content ── */}
      <div className={inline ? `${PAGE_MAIN} w-full` : "flex-1 overflow-y-auto px-6 py-6"}>
      <main className={inline ? "bg-white border border-gray-300 p-3 sm:p-4 md:p-6 space-y-6" : "space-y-6"}>

        {/* UPGRADE */}
        {upgradesRaw.length > 0 && (
          <section>
            <div className="flex items-center gap-1.5 mb-1">
              <ArrowUpRight className="w-3.5 h-3.5 text-gray-900" />
              <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Upgrade Plan</h2>
            </div>
            <p className="text-xs text-gray-400 mb-3">Unlock more applications and premium features</p>
            <div className={`grid gap-3 ${inline ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"}`}>
              {upgradesRaw.map((row) => {
                const { to } = row;
                const isPopular = to === "executive";
                const { price, url: rawUrl } = pickPrice(row, currency, `UPGRADE_${currentPlan}_${to}`);
                const url = rawUrl ? withEmail(rawUrl, email) : PENDING_URL;
                return (
                  <div key={to} className={`relative overflow-hidden border border-gray-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${isPopular ? "" : "bg-white"}`}>
                    {isPopular && (
                      <div className="bg-orange-500 px-4 py-1 flex items-center justify-between">
                        <span className="text-white text-[11px] font-bold uppercase tracking-widest">Most Popular</span>
                        <span className="text-orange-100 text-[11px]">Best value</span>
                      </div>
                    )}
                    <div className={`p-4 ${isPopular ? "bg-gray-50" : "bg-white"}`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-base font-extrabold text-gray-900">{PLAN_LABELS[to]}</span>
                            <span className="text-[11px] font-semibold text-white bg-gray-800 px-2 py-0.5">{PLAN_APPS[to].toLocaleString()} apps</span>
                          </div>
                          <ul className="space-y-1">
                            {PLAN_FEATURES[to].map((f) => (
                              <li key={f} className="flex items-center gap-1.5 text-xs text-gray-600">
                                <CheckCircle2 className="w-3 h-3 text-gray-900 flex-shrink-0" />
                                {f}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div className="flex flex-col items-end gap-2 flex-shrink-0">
                          <div className="text-right">
                            <div className="text-2xl font-extrabold text-gray-900">{price != null ? `${sym}${price}` : "—"}</div>
                            <div className="text-[10px] text-gray-400">{rawUrl ? "upgrade price" : "coming soon"}</div>
                          </div>
                          <a href={url} target="_blank" rel="noopener noreferrer"
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap bg-gray-900 hover:bg-gray-800 text-white">
                            {rawUrl ? "Upgrade" : "Coming soon"} <ArrowUpRight className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* BOOSTER */}
        <section>
          <div className="flex items-center gap-1.5 mb-1">
            <Plus className="w-3.5 h-3.5 text-gray-900" />
            <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider">Booster Add-On</h2>
          </div>
          <p className="text-xs text-gray-400 mb-3">Add more applications to your {PLAN_LABELS[currentPlan]} plan — no tier change</p>
          <div className="grid grid-cols-3 gap-3">
            {boostersRaw.map((row, i) => {
              const { apps } = row;
              const isBest = i === 2;
              const { price, url: rawUrl } = pickPrice(row, currency, `ADDON_${apps}_${row.priceUSD}`);
              const url = rawUrl ? withEmail(rawUrl, email) : PENDING_URL;
              return (
                <a key={apps} href={url} target="_blank" rel="noopener noreferrer"
                  className={`group relative flex flex-col items-center border border-gray-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] pt-5 pb-4 px-3 transition-all text-center ${isBest ? "bg-gray-50" : "bg-white"}`}>
                  {isBest && (
                    <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-orange-500 text-white text-[9px] font-bold px-2.5 py-0.5 uppercase tracking-wider whitespace-nowrap">
                      Best Value
                    </span>
                  )}
                  <span className={`text-2xl font-extrabold text-gray-900 transition-colors`}>+{apps}</span>
                  <span className="text-[10px] text-gray-400 mt-0.5">Applications</span>
                  <div className="w-full border-t border-gray-100 mt-3 pt-3">
                    <span className="text-lg font-extrabold text-gray-900">{price != null ? `${sym}${price}` : "—"}</span>
                  </div>
                  <span className={`mt-2 text-[11px] font-bold px-2.5 py-0.5 border transition-colors ${isBest ? "bg-gray-900 text-white border-gray-900" : "bg-white text-gray-900 border-gray-300 group-hover:bg-gray-900 group-hover:text-white"}`}>
                    {rawUrl ? "Add On" : "Coming soon"}
                  </span>
                </a>
              );
            })}
          </div>
        </section>

        {["KWD", "BHD", "OMR"].includes(currency) && (
          <p className="text-xs text-gray-500 text-center">Checkout is charged in AED at the equivalent amount.</p>
        )}

        {/* Footer */}
        <p className="text-xs text-gray-400 text-center pb-2">
          All plans include <span className="font-semibold text-gray-600">no time constraint</span> — applications run until completed.
        </p>
      </main>
      </div>
    </div>
  );

  if (inline) return inner;
  return (
    <>
      <div className="fixed inset-0 bg-black/30 z-40" onClick={onClose} />
      {inner}
    </>
  );
}
