# Technical decisions

These notes explain the main engineering choices in MacroAI. They describe the implementation, including the tradeoffs that remain.

## Separate AI identification from nutrition lookup

OpenAI is used to interpret a meal description or photo: which foods are present, what quantity was stated or visually estimated, and whether the input needs clarification. The model is instructed not to return calories, protein, carbohydrates, or fat.

Nutrition comes from USDA FoodData Central for generic and branded foods, and from Open Food Facts for packaged barcodes. That split keeps calorie math tied to inspectable database records. It also means a fluent model response cannot silently invent a nutrition label. The cost is an extra matching step, and a correct identification can still fail if USDA has no usable record.

## Confidence-based matching and serving resolution

`matchParsedMeal` ranks USDA candidates with token overlap, preparation, brand, and source rules, then classifies the result as `strong`, `uncertain`, or `unmatched`. A strong match requires a high score, full coverage of the food-name tokens, a clear lead over the next distinct food, and no preparation or identity conflict. Anything weaker stays visible as a suggestion that the user must confirm.

Serving resolution is similarly conservative. Grams, household units, and unambiguous counts can resolve automatically when the matched food has a compatible serving. Bowls, plates, handfuls, glasses, and unspecified portions stay unresolved. Photo portions are always treated as estimates, even when the model proposes a quantity.

This approach prefers an extra confirmation over a silent wrong serving. The tradeoff is more review work for ambiguous meals.

## Explicit review before AI meals are saved

The diary is updated only after the user logs a reviewed meal. Logging stays disabled until every remaining food has a resolved serving and valid nutrition, and until uncertain matches and estimated portions are confirmed, replaced, or removed.

AI output can be incomplete, lookalike, or adversarial. Review is the control point where the user can change the USDA match, serving, quantity, or meal assignment. Editing a serving after matching recalculates nutrition locally and does not call OpenAI again.

## Local-first storage

Plans, diary entries, water, weight history, and theme preference live in browser `localStorage`. The app works without accounts or a hosted database, and personal logs stay on the current origin.

The limitations are part of the design:

- Data is unencrypted and readable by any script on that origin.
- Clearing site data deletes the plan and diary.
- There is no sync across browsers, devices, or tabs.
- Historical targets are not snapshotted, so Progress compares past intake with the current plan.
- Water storage cannot tell an unrecorded day from an explicit zero.

A public multi-user product would need a different persistence and security model. MacroAI does not implement that model.

## Server-side API keys

USDA and OpenAI keys are read by Vite middleware from `.env` or the process environment. They are never placed in `VITE_*` variables and are not bundled into the client. The browser talks only to local `/api/*` routes.

This keeps secrets out of DevTools and the production JavaScript bundle. It also means `npm run dev` or `npm run preview` must be running. A static `dist/` upload cannot search USDA, parse meals, analyze photos, or look up barcodes.

Loopback checks, Host and Origin validation, a required same-origin request header, disabled default CORS, and in-memory rate limits reduce accidental exposure during local use. They are not a substitute for production authentication, HTTPS termination, or abuse protection.

USDA FoodData Central’s official API guide and OpenAPI spec document the key as the `api_key` query parameter. MacroAI keeps that documented method on the server and does not log upstream URLs that contain the key. api.data.gov also describes an `X-Api-Key` header for participating services, but FoodData Central’s own spec lists query authentication only.

Successful USDA responses are reduced to the fields needed for matching, servings, and nutrition. Local responses also send browser security headers that do not interfere with Vite development, camera capture, barcode WASM, or theme initialization. A production Content-Security-Policy remains a deployment requirement.

## Camera privacy and track cleanup

Camera access starts only after the user chooses **Take photo** or **Scan with camera**. Live preview frames are not uploaded. A meal photo is sent to the local analysis route only after the user captures or selects a still and confirms analysis. Barcode scanning sends only the decoded digits.

Both camera sessions stop every media track when the preview ends, including after capture, cancellation, a successful scan, and dialog close. That prevents the camera indicator from remaining active after the user has left the workflow. Upload and typed fallbacks cover denied, missing, busy, or unsupported cameras.

## Lazy loading Progress and the barcode reader

The dashboard is the default saved-plan screen. Progress charts and weight history load only when `#/progress` is opened. The WASM barcode reader loads only when native `BarcodeDetector` is unavailable or fails.

Those splits keep the main bundle focused on onboarding, the dashboard, and the common logging paths. The tradeoff is a short load on first Progress visit or first WASM scan, plus a dedicated recovery message if a lazy chunk fails to load.

On the verified production build, the main JavaScript bundle was 126.64 kB gzip. Progress and the barcode reader remained separate chunks.

## Persist-first state updates

Diary, plan, and weight writes go to `localStorage` before React state updates. If the write fails, the UI keeps the last saved data, leaves logging dialogs open, and asks the user to try again. Success messages appear only after a successful save.

This avoids a common local-app failure mode: the screen shows a meal that disappears on refresh. The tradeoff is that a failed save feels stricter. The in-progress form stays open until storage accepts the change.

Unreadable stored blobs are left in place. MacroAI does not “repair” them by overwriting with empty defaults. The user can copy a backup and reset one category after confirmation.

## Testing strategy and provider mocking

Vitest covers nutrition math, storage recovery, serving resolution, match ranking, barcode normalization, camera session cleanup, request gates, and the Vite middleware. Middleware tests inject `fetchImpl` so USDA, OpenAI, and Open Food Facts responses can be simulated, including timeouts, malformed payloads, and rate limits. Browser barcode tests mock `zxing-wasm` rather than loading the real decoder in every unit test.

That suite is fast and deterministic. It does not replace live provider checks. Final verification used mocked AI responses for broad coverage and a small number of live OpenAI requests to confirm the actual integration. Chromium end-to-end checks covered the main workflows on a production preview. Safari was only partially verified, and physical mobile devices were not tested.

Passing tests reduce regression risk. They do not prove that every browser, camera, or provider response will succeed.
