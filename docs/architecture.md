# Architecture

MacroAI is a local-first React application. The browser owns the nutrition plan, food diary, water log, weight history, and theme preference. Vite development and preview servers provide the only server-side boundary: they keep provider keys off the client, validate inbound requests, and normalize USDA, OpenAI, and Open Food Facts responses.

This document describes the current MacroAI implementation.

## System overview

```mermaid
flowchart TB
  subgraph browser [Browser]
    UI["Pages and dialogs"]
    Hooks["Hooks"]
    Services["Client services"]
    Utils["Pure utilities"]
    Store["localStorage"]
    UI --> Hooks
    Hooks --> Services
    Hooks --> Utils
    Services --> Store
  end

  subgraph vite [Vite dev or preview server]
    USDAProxy["/api/foods/search and /api/foods/:id"]
    BarcodeProxy["/api/foods/barcode/:barcode"]
    ParseProxy["POST /api/ai/parse-meal"]
    PhotoProxy["POST /api/ai/analyze-meal-photo"]
  end

  Services --> USDAProxy
  Services --> BarcodeProxy
  Services --> ParseProxy
  Services --> PhotoProxy
  USDAProxy --> USDA["USDA FoodData Central"]
  BarcodeProxy --> OFF["Open Food Facts"]
  ParseProxy --> OpenAI["OpenAI Responses API"]
  PhotoProxy --> OpenAI
```

The middleware accepts loopback clients only (`127.0.0.1`, `::1`, and IPv4-mapped `::ffff:127.0.0.1`) and ignores forwarded IP headers. It also requires a loopback `Host` header, rejects mismatched `Origin` values, and requires the `X-MacroAI-Request: 1` header on API calls. Vite development and preview disable default CORS and send local security headers. Those checks are local safeguards. They are not production authentication.

`dist/` contains the compiled client. Serving that folder from a static host does not provide the `/api/*` routes.

## Frontend structure

| Area | Role |
| --- | --- |
| `src/pages/` | Welcome, onboarding, results, dashboard, and Progress screens |
| `src/components/` | Shell, dashboard, logging dialogs, Progress charts, onboarding steps, and UI primitives |
| `src/hooks/` | App state, diary, meal analysis, photo analysis, barcode lookup, analytics, routing, and theme-adjacent UI state |
| `src/services/` | Storage, USDA client, barcode client, meal parse/photo clients, matching, camera, and barcode detection |
| `src/utils/` | Nutrition math, servings, diary totals, analytics, validation, request gates, and submit locks |
| `src/types/` | Shared TypeScript models for plans, foods, matches, analytics, barcodes, and weight |
| `src/theme/` | Light, dark, and system preference stored under `macroai:theme:v1` |
| `src/brand/` | Dynamic M mark and wordmark |
| `server/` | Vite middleware for USDA, barcode, meal parse, and meal photo routes |

`src/main.tsx` mounts the app in React Strict Mode, wraps it in `ThemeProvider` and `AppErrorBoundary`, and loads local Inter and Manrope fonts.

`src/App.tsx` switches among welcome, onboarding, results, and the saved-plan home screens. After a plan is saved, `HomePage` keeps the food diary mounted while hash routes switch between `#/dashboard` and `#/progress`. Progress is loaded with `React.lazy`. Dashboard date selection is stored in the hash so refresh and browser back/forward restore the same day.

## Vite server middleware

`vite.config.ts` registers four plugins on both `configureServer` and `configurePreviewServer`:

| Route | File | Provider | Key |
| --- | --- | --- | --- |
| `GET /api/foods/search?q=` | `server/usdaProxy.ts` | USDA FoodData Central | `USDA_FDC_API_KEY` |
| `GET /api/foods/:fdcId` | `server/usdaProxy.ts` | USDA FoodData Central | `USDA_FDC_API_KEY` |
| `GET /api/foods/barcode/:barcode` | `server/barcodeLookup.ts` | Open Food Facts | none |
| `POST /api/ai/parse-meal` | `server/mealParse.ts` | OpenAI | `OPENAI_API_KEY` |
| `POST /api/ai/analyze-meal-photo` | `server/mealPhoto.ts` | OpenAI | `OPENAI_API_KEY` |

Each route validates input, applies an in-memory rate limit, times out upstream calls, and returns JSON errors the client can display. Unauthorized Host, Origin, or missing request-header checks fail before USDA, OpenAI, or Open Food Facts are contacted. USDA search allows 120 requests per client per minute so multi-food matching can finish. Meal parse allows 8 requests per minute. Photo analysis allows 4 requests per minute. Barcode lookup allows 10 requests per minute and caches successful products in memory.

Missing USDA or OpenAI keys return a recoverable unavailable response. Manual logging continues to work.

## OpenAI integration

Meal parsing and photo analysis both call the OpenAI Responses API with model `gpt-6-luna` and `store: false`. That flag is a provider request setting. It does not guarantee zero provider-side retention.

`POST /api/ai/parse-meal` accepts a natural-language description. The model extracts foods, stated quantities, preparation, and brand. It is instructed not to invent gram amounts or nutrition values. Vague portions set `needsClarification`.

`POST /api/ai/analyze-meal-photo` accepts one JPEG, PNG, or WebP image as a data URL. Images must be at least 32 pixels on each side and no larger than 4 MB or 4,096 pixels. The model identifies visible foods and may attach a cautious portion estimate. Photo quantities are never treated as user-specified. Uploaded images are not written to disk or stored in the diary.

Both endpoints return structured meal data only. USDA matching happens afterward in the browser through the existing food-search proxy. If the browser cancels or disconnects, the middleware aborts the in-flight OpenAI request.

## USDA integration

The USDA proxy searches Foundation, SR Legacy, Survey (FNDDS), and Branded records, then fetches food details by FDC ID. Successful USDA payloads are validated and reduced to the fields MacroAI uses for matching, serving resolution, and nutrition. The browser client in `src/services/foodSearch/` then normalizes nutrients and servings. Search queries are capped at 80 characters.

A successful search with no matching foods is an empty result. A non-JSON body, JSON without a `foods` array, or a details payload without a usable food identity is treated as a recoverable provider error. Individual malformed rows in an otherwise valid array are dropped.

USDA FoodData Central documents API-key authentication as the `api_key` query parameter. MacroAI keeps that key on the Vite server and does not log upstream USDA URLs.

## Open Food Facts integration

Barcode lookup validates UPC-A, UPC-E, EAN-8, EAN-13, and GTIN-14 codes, including check digits. Codes stay strings so leading zeros are preserved. The middleware queries Open Food Facts by exact product code, verifies the returned barcode, and sends a normalized product to the browser. Raw provider payloads stay on the server.

Open Food Facts requires a custom User-Agent and publishes a public read limit. MacroAI stays below that limit with a local rate limit and a short-lived cache. Missing nutrients remain missing. Per-100 g, per-100 ml, and per-serving values stay distinct. Milliliters are not converted to grams.

USDA text search is not used for barcode lookup. FoodData Central has no dedicated barcode endpoint, and branded search by barcode is fuzzy.

## Barcode detection

Camera frames stay in the browser. Only the decoded barcode string is sent to `/api/foods/barcode/:barcode`.

`src/services/barcodeScanner/detect.ts` uses the native `BarcodeDetector` API when it can read EAN-13 or UPC-A. If the native detector is missing or fails, MacroAI lazy-loads `zxing-wasm` and the local WASM binary. The WASM reader is a separate production chunk and is not part of the main dashboard bundle.

Scanning prefers the rear camera. Tracks stop when a code is found, when the user switches to manual entry or product review, and when the dialog closes. If the camera is denied, missing, or unsupported, typed barcode entry still works.

## AI meal analysis and nutrition matching

```mermaid
flowchart TD
  Input["Meal text or photo"] --> LocalAPI["Vite AI route"]
  LocalAPI --> Model["OpenAI structured extraction"]
  Model --> Parsed["Foods, quantities, clarification flags"]
  Parsed --> Search["USDA search and detail lookup"]
  Search --> Rank["Rank candidates and classify match"]
  Rank --> Serving["Resolve serving when quantity is specific"]
  Serving --> Review["Review screen"]
  Review --> Confirm{"Uncertain match or estimated portion?"}
  Confirm -->|Yes| UserFix["Confirm, replace, edit, or remove"]
  Confirm -->|No| Ready["Nutrition from matched USDA record"]
  UserFix --> Ready
  Ready --> Log["User logs the reviewed meal"]
  Log --> Diary["Persist diary, then update UI"]
```

`matchParsedMeal` in `src/services/mealMatch/matchMeal.ts` searches USDA with a concurrency of 3, caches duplicate lookups, ranks candidates with explainable token and preparation rules, and scales nutrition with the shared serving utilities. Unbranded foods can fall back to a generic USDA search so branded products do not crowd out Foundation, SR Legacy, and Survey records.

`classifyMatch` marks a candidate `strong` only when the best score is at least 5, the food name tokens are covered, the lead over the next distinct food is clear, and there is no preparation or identity conflict. Lower usable scores become `uncertain`. Scores below 3 are `unmatched`.

`resolveServing` accepts grams, kilograms, ounces, fluid ounces, household units, and unambiguous counts when the matched food has a compatible serving. Bowls, plates, handfuls, glasses, and similar portions stay unresolved until the user chooses a serving.

Photo results are adapted into the same parsed-food shape, then follow the same matching and review path. Estimated photo portions set `portionEstimated` and stay unconfirmed until the user accepts them.

## Food logging and persistence

```mermaid
flowchart LR
  Manual["Manual form"] --> Review["Confirm serving, quantity, meal"]
  USDASearch["USDA search"] --> Review
  AIText["AI text review"] --> Review
  AIPhoto["AI photo review"] --> Review
  Barcode["Barcode product review"] --> Review
  Review --> Save["addFood / addFoods / updateFood"]
  Save --> Write["localStorage write"]
  Write -->|Success| UI["Update in-memory diary"]
  Write -->|Failure| Keep["Keep last saved diary and show error"]
```

All five logging methods write the same food-entry shape into the daily diary. Water is stored as milliliters per local date. Dashboard totals, meal subtotals, and Progress analytics are derived from that diary. Derived totals are not stored separately.

Persist-first updates write `localStorage` before React state changes. If the write fails, the last saved state remains on screen and the dialog stays open.

Storage keys:

| Key | Contents |
| --- | --- |
| `macroai:onboarding:v1` | Onboarding draft, step, and completed plan |
| `macroai:food-diary:v1` | Food entries and daily water |
| `macroai:weight-history:v1` | Dated weigh-ins in canonical pounds |
| `macroai:theme:v1` | `light`, `dark`, or `system` |

Loading the app does not rewrite storage. An unreadable blob is left unchanged. Later saves refuse to replace that blob. The recovery UI can copy a backup and reset one category after confirmation. Resetting the diary does not clear the plan or weight history.

Onboarding drafts autosave after each change. Confirming a completed plan writes storage before the dashboard opens.

## Nutrition calculations and analytics

`src/utils/nutrition.ts` is pure TypeScript. BMR uses Mifflin-St Jeor. TDEE applies activity multipliers from 1.2 to 1.9. Loss and gain paces adjust calories, with floors of 1,500 kcal for male profiles and 1,200 kcal for female profiles. Protein is grams per pound by goal and activity. Fat starts at 0.35 g/lb. Carbohydrate fills the remaining calories. Water ranges from 0.5 to 0.9 oz/lb by activity and is displayed in liters.

Onboarding accepts adults aged 18–100 and weights from 70–700 lb. Later weigh-ins accept 50–1000 lb so progress logging is not blocked by the onboarding bounds.

`src/utils/nutritionAnalytics.ts` derives Progress results from the diary and the current plan. Rolling ranges cover the last 7, 14, 30, and 90 days, plus all available history. Averages use recorded days only. Chart series keep `null` for missing days. Macro distribution uses 4 kcal/g protein, 4 kcal/g carbohydrate, and 9 kcal/g fat. Target comparisons use the current plan because historical targets are not stored.

Weight history is independent of the diary. Recording a weigh-in does not change calorie targets or the onboarding profile weight.

## Request cancellation and duplicate submission protection

Meal analysis, photo analysis, and barcode lookup each keep an `AbortController`, an in-flight flag, and a request gate from `src/utils/requestGate.ts`. Starting a new request or closing the dialog aborts outstanding browser work and ignores stale results. Canceling AI analysis also aborts outstanding USDA matching requests. The meal-parse and meal-photo middleware abort the upstream OpenAI call when the browser disconnects.

Logging dialogs block a second save while the first submission is in flight. `FoodLogDialog` uses `createSubmitLock`. AI, photo, and barcode dialogs use an equivalent ref lock. Multi-food meals are written as one diary update.

The meal-parse and meal-photo middleware also reject overlapping in-flight requests from the same client and suppress immediate duplicate payloads.

## Error handling and storage recovery

Provider failures map to recoverable messages: timeout, rate limit, unavailable service, malformed response, unmatched food, or clarification needed. The UI keeps the current review state so the user can retry, search USDA, or enter the food manually.

A small error boundary recovers from unexpected render errors without clearing saved data. Progress has its own boundary so a Progress failure can return to the dashboard. Lazy-load failures ask the user to reload.

If `localStorage` is unavailable, MacroAI explains that the last saved data was not changed. Temporary write failures offer another attempt. Success messages appear only after a successful save.

## Camera privacy

Meal photo capture and barcode scanning request camera access only after the user chooses that action. Live frames stay in the browser. Meal photos are uploaded only after the user captures or selects a still and chooses **Analyze meal**. Barcode scanning uploads no image data.

`stopMediaStream` stops every track on the active `MediaStream`. Photo and barcode sessions release the camera after capture, cancellation, dialog close, and navigation away from the live preview. Upload and manual fallbacks remain available when the camera cannot start.

## Local security headers and production requirements

Development and preview responses include `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and `Cross-Origin-Opener-Policy`. A strict Content-Security-Policy is not enabled locally, because Vite development, the inline theme bootstrap, camera capture, and barcode WASM need a looser policy than a public deployment.

A public deployment would still need HTTPS, authentication, CSRF protection designed for a hosted origin, persistent rate limits, secret management, provider billing caps, a production CSP, and a privacy model beyond `localStorage`.
