// Italy Professional Invoice Totals API
// Deterministic calculation of Italian professional invoice totals:
// fee, professional fund (cassa), INPS recharge (rivalsa), VAT (IVA),
// withholding tax (ritenuta d'acconto), stamp duty (bollo), split payment
// and net payable. Reference calculation only, not tax advice.

const cents = (eur) => Math.round(eur * 100);
const eur = (c) => Math.round(c) / 100;
const pctOf = (baseCents, rate) => Math.round(baseCents * rate / 100);
const truthy = (v, dflt = false) => v === undefined ? dflt :
  ["true", "1", "yes", "si", "sì"].includes(String(v).toLowerCase());

function num(v, name, { min = 0, max = 1e9, required = false, dflt } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required) return { error: `${name} is required` };
    return { value: dflt };
  }
  const n = typeof v === "number" ? v : Number(String(v).replace(",", "."));
  if (!Number.isFinite(n) || n < min || n > max)
    return { error: `${name} must be a number between ${min} and ${max}` };
  return { value: n };
}

export function calculate(input = {}) {
  const example = "/calculate?fee=1000&professionalFundRate=4&vatRate=22&withholdingRate=20";
  const fee = num(input.fee, "fee", { required: true, max: 10000000 });
  if (fee.error) return { error: fee.error, example };
  const vatRate = num(input.vatRate, "vatRate", { max: 100, dflt: 22 });
  const fundRate = num(input.professionalFundRate, "professionalFundRate", { max: 20, dflt: 0 });
  const inpsRate = num(input.inpsRechargeRate, "inpsRechargeRate", { max: 20, dflt: 0 });
  const whRate = num(input.withholdingRate, "withholdingRate", { max: 100, dflt: 20 });
  const expenses = num(input.taxableExpenses, "taxableExpenses", { max: 10000000, dflt: 0 });
  for (const r of [vatRate, fundRate, inpsRate, whRate, expenses])
    if (r.error) return { error: r.error, example };
  if (fundRate.value > 0 && inpsRate.value > 0)
    return { error: "Use either professionalFundRate (cassa) or inpsRechargeRate (rivalsa INPS), not both", example };

  const applyWithholding = truthy(input.applyWithholding, true);
  const splitPayment = truthy(input.splitPayment, false);
  const chargeStamp = truthy(input.chargeStampDutyToClient, true);
  const stampMode = String(input.stampDuty || "auto").toLowerCase();
  if (!["auto", "true", "false"].includes(stampMode))
    return { error: "stampDuty must be auto, true or false", example };

  const feeC = cents(fee.value), expC = cents(expenses.value);
  const fundC = pctOf(feeC, fundRate.value);
  const inpsC = pctOf(feeC, inpsRate.value);
  const vatBaseC = feeC + expC + fundC + inpsC;
  const vatC = pctOf(vatBaseC, vatRate.value);
  // Agenzia Entrate: INPS recharge is in the withholding base; the
  // professional-order fund recharge is not.
  const whBaseC = feeC + expC + inpsC;
  const whC = applyWithholding ? pctOf(whBaseC, whRate.value) : 0;
  const stampRequired = vatRate.value === 0 && vatBaseC > 7747;
  const stampApplies = stampMode === "true" || (stampMode === "auto" && stampRequired);
  const stampC = stampApplies && chargeStamp ? 200 : 0;
  const grossC = vatBaseC + vatC + stampC;
  const splitVatC = splitPayment ? vatC : 0;
  const netC = grossC - whC - splitVatC;

  return {
    currency: "EUR",
    inputs: {
      fee: eur(feeC), taxableExpenses: eur(expC), vatRate: vatRate.value,
      professionalFundRate: fundRate.value, inpsRechargeRate: inpsRate.value,
      withholdingRate: applyWithholding ? whRate.value : 0,
      splitPayment, stampDuty: stampMode, chargeStampDutyToClient: chargeStamp,
    },
    professionalFund: eur(fundC),
    inpsRecharge: eur(inpsC),
    vatBase: eur(vatBaseC),
    vat: eur(vatC),
    withholdingBase: eur(whBaseC),
    withholdingTax: eur(whC),
    stampDutyRequired: stampRequired,
    stampDutyCharged: eur(stampC),
    grossTotal: eur(grossC),
    splitPaymentVatWithheldByClient: eur(splitVatC),
    netPayable: eur(netC),
    notes: [
      "Cassa previdenziale and rivalsa INPS are included in the VAT base.",
      "Rivalsa INPS is included in the withholding base; cassa professionale is not.",
      "Stamp duty: EUR 2 for VAT-exempt/out-of-scope invoices over EUR 77.47 (check the applicable Natura code).",
      "Reference calculation only; verify regime, rates and exemptions with your accountant.",
    ],
  };
}

export function fromNet(input = {}) {
  const target = num(input.netPayable, "netPayable", { required: true, max: 10000000 });
  if (target.error) return { error: target.error,
    example: "/from-net?netPayable=1000&professionalFundRate=4&vatRate=22&withholdingRate=20" };
  // Binary search on fee cents; calculate() is monotonic in fee.
  let lo = 0, hi = Math.max(cents(target.value) * 3, 100000);
  for (let i = 0; i < 60; i++) {
    const mid = Math.floor((lo + hi) / 2);
    const r = calculate({ ...input, fee: eur(mid) });
    if (r.error) return r;
    if (cents(r.netPayable) < cents(target.value)) lo = mid + 1; else hi = mid;
  }
  const result = calculate({ ...input, fee: eur(lo) });
  return { targetNetPayable: target.value, requiredFee: eur(lo), ...result };
}

export const PRESETS = {
  professionalFund: { label: "Professionista con cassa 4%, IVA 22%, ritenuta 20%",
    params: { professionalFundRate: 4, vatRate: 22, withholdingRate: 20 } },
  gestioneSeparata: { label: "Gestione separata, rivalsa INPS 4%, IVA 22%, ritenuta 20%",
    params: { inpsRechargeRate: 4, vatRate: 22, withholdingRate: 20 } },
  forfettario: { label: "Regime forfettario: no IVA, no ritenuta, bollo automatico",
    params: { vatRate: 0, applyWithholding: false, stampDuty: "auto" } },
  splitPaymentPA: { label: "Split payment PA: IVA esposta ma pagata dal cliente",
    params: { vatRate: 22, splitPayment: true, applyWithholding: false } },
};

function json(body, status = 200, extra = {}) {
  return new Response(JSON.stringify(body, null, 1), { status,
    headers: { "content-type": "application/json", ...extra } });
}
function rapidApiAuthorized(request, env) {
  const secret = request.headers.get("x-rapidapi-proxy-secret");
  if (env && env.RAPIDAPI_PROXY_SECRET) return secret === env.RAPIDAPI_PROXY_SECRET;
  return Boolean(secret || request.headers.get("x-rapidapi-user") ||
    request.headers.get("x-rapidapi-subscription") ||
    request.headers.get("x-rapidapi-key") || request.headers.get("x-rapidapi-host"));
}
const ENDPOINTS = ["/calculate?fee=1000&professionalFundRate=4&vatRate=22&withholdingRate=20",
  "/from-net?netPayable=1000&professionalFundRate=4&vatRate=22&withholdingRate=20",
  "/presets", "/health"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/" || url.pathname === "/health")
      return json({ status: "ok", service: "Italy Professional Invoice Totals API",
        version: "1.0.0", endpoints: ENDPOINTS,
        source: "Agenzia delle Entrate guidance on ritenuta, cassa/rivalsa and bollo" },
        200, { "cache-control": "public, max-age=3600" });
    if (url.pathname === "/presets")
      return json({ presets: PRESETS }, 200, { "cache-control": "public, max-age=3600" });
    if (!["/calculate", "/from-net"].includes(url.pathname))
      return json({ error: "Unknown endpoint. Use /calculate, /from-net, /presets, /health" }, 404);
    if (!rapidApiAuthorized(request, env))
      return json({ error: "Subscribe on RapidAPI and call this API through the RapidAPI gateway (X-RapidAPI-Key). Direct access is disabled." }, 401);
    let input = Object.fromEntries(url.searchParams);
    if (request.method === "POST") {
      try { input = { ...input, ...(await request.json()) }; }
      catch { return json({ error: "POST body must be valid JSON" }, 400); }
    } else if (request.method !== "GET") {
      return json({ error: "Use GET or POST" }, 405);
    }
    const r = url.pathname === "/calculate" ? calculate(input) : fromNet(input);
    return json(r, r.error ? 400 : 200);
  },
};
