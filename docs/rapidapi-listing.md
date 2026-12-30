# RapidAPI listing — Italy Professional Invoice Totals API
Category: Finance. Short description: Italian professional invoice totals: compenso, cassa previdenziale, rivalsa INPS, IVA, ritenuta d'acconto, bollo, split payment and netto a pagare.
Plans: Basic $0/500 req/month; Pro $9/10,000; Ultra $29/100,000 (hard limit).
Backend: https://italy-professional-invoice-totals-api.bianchini-luka.workers.dev (after Cloudflare deploy)
Endpoints: GET /health, GET /presets, GET|POST /calculate, GET|POST /from-net.
After creating the RapidAPI app: copy its Proxy Secret into Cloudflare Worker secret RAPIDAPI_PROXY_SECRET (Luca personally, never in chat/file), then verify gateway call.
