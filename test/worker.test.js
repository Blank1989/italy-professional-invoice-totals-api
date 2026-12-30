import test from "node:test";
import assert from "node:assert/strict";
import worker, { calculate, fromNet } from "../src/worker.js";

test("cassa: VAT base includes fund, withholding base excludes it", () => {
  const r = calculate({ fee: 1000, professionalFundRate: 4, vatRate: 22, withholdingRate: 20 });
  assert.equal(r.professionalFund, 40);
  assert.equal(r.vatBase, 1040);
  assert.equal(r.vat, 228.8);
  assert.equal(r.withholdingBase, 1000);
  assert.equal(r.withholdingTax, 200);
  assert.equal(r.grossTotal, 1268.8);
  assert.equal(r.netPayable, 1068.8);
});
test("rivalsa INPS: included in both VAT and withholding bases", () => {
  const r = calculate({ fee: 1000, inpsRechargeRate: 4, vatRate: 22, withholdingRate: 20 });
  assert.equal(r.withholdingBase, 1040);
  assert.equal(r.withholdingTax, 208);
  assert.equal(r.netPayable, 1060.8);
});
test("forfettario stamp duty over 77.47", () => {
  const r = calculate({ fee: 100, vatRate: 0, applyWithholding: false });
  assert.equal(r.stampDutyRequired, true);
  assert.equal(r.stampDutyCharged, 2);
  assert.equal(r.netPayable, 102);
  assert.equal(calculate({ fee: 77.47, vatRate: 0, applyWithholding: false }).stampDutyRequired, false);
});
test("split payment withholds VAT from payable", () => {
  const r = calculate({ fee: 1000, vatRate: 22, splitPayment: true, applyWithholding: false });
  assert.equal(r.grossTotal, 1220);
  assert.equal(r.netPayable, 1000);
});
test("from-net reaches target", () => {
  const r = fromNet({ netPayable: 1000, professionalFundRate: 4, vatRate: 22, withholdingRate: 20 });
  assert.ok(r.netPayable >= 1000 && r.netPayable < 1000.02);
  assert.ok(r.requiredFee > 935 && r.requiredFee < 936);
});
test("validation", () => {
  assert.match(calculate({}).error, /fee/);
  assert.match(calculate({ fee: 100, professionalFundRate: 4, inpsRechargeRate: 4 }).error, /either/);
  assert.match(calculate({ fee: -1 }).error, /fee/);
});
test("health public, data gated, proxy secret enforced", async () => {
  let res = await worker.fetch(new Request("https://x/health"), {});
  assert.equal(res.status, 200);
  res = await worker.fetch(new Request("https://x/calculate?fee=1000"), {});
  assert.equal(res.status, 401);
  res = await worker.fetch(new Request("https://x/calculate?fee=1000",
    { headers: { "x-rapidapi-proxy-secret": "wrong" } }), { RAPIDAPI_PROXY_SECRET: "right" });
  assert.equal(res.status, 401);
  res = await worker.fetch(new Request("https://x/calculate?fee=1000",
    { headers: { "x-rapidapi-proxy-secret": "right" } }), { RAPIDAPI_PROXY_SECRET: "right" });
  assert.equal(res.status, 200);
});
