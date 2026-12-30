# Italy Professional Invoice Totals API

Calculate Italian professional invoice totals (totale fattura professionista):
fee (compenso), professional fund (cassa previdenziale), INPS recharge
(rivalsa INPS), VAT (IVA), withholding tax (ritenuta d'acconto), stamp duty
(imposta di bollo), split payment and net payable (netto a pagare).

## Endpoints
- `GET /health` — public health check
- `GET /presets` — common scenarios (cassa, gestione separata, forfettario, split payment PA)
- `GET|POST /calculate?fee=1000&professionalFundRate=4&vatRate=22&withholdingRate=20`
- `GET|POST /from-net?netPayable=1000&professionalFundRate=4&vatRate=22&withholdingRate=20`

Example: fee EUR 1,000 + cassa 4% = VAT base EUR 1,040, IVA 22% EUR 228.80,
ritenuta 20% on EUR 1,000 = EUR 200, net payable EUR 1,068.80.

Key rules: cassa and rivalsa INPS are in the VAT base; rivalsa INPS is also
in the withholding base, cassa professionale is not (Agenzia delle Entrate).
Stamp duty EUR 2 applies automatically in the calculation for VAT-exempt /
out-of-scope invoices over EUR 77.47 (verify the applicable Natura code).

Reference calculation only, not tax advice. Access through RapidAPI
(Basic free 500 requests/month). Direct data access is disabled;
`/health` and `/presets` are public.
