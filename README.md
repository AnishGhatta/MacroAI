<p align="center">
  <img src="public/favicon.svg" alt="MacroAI logo" width="72" height="72" />
</p>

# MacroAI

MacroAI is a local-first nutrition tracker. It turns meal descriptions, photos, barcodes, and USDA food search into a daily calorie and macronutrient diary. The React app stores the nutrition plan and diary in the browser. A Vite development or preview server keeps USDA and OpenAI keys off the client, and AI is used only to identify foods and estimate portions. Nutrition values come from matched USDA FoodData Central or Open Food Facts records. Uncertain matches stay in review until the user confirms them.

<p align="center">
  <a href="docs/demo/MacroAI-Demo.mp4"><strong>Watch the demo video</strong></a>
</p>

<p align="center">
  <img src="docs/screenshots/dashboard-dark.png" alt="MacroAI dark mode dashboard showing Morgan's synthetic demonstration day with calorie, macro, hydration, and breakfast progress" width="100%" />
</p>

## Features

- Personalized calorie, protein, carbohydrate, fat, and water targets from onboarding answers
- Daily dashboard with meal subtotals, date navigation, over-target indicators, and hydration tracking
- USDA FoodData Central search and manual food entry with editable servings and meal assignment
- Natural-language meal logging and photo analysis, followed by USDA matching and a review step
- Packaged-food lookup by camera barcode scan or typed UPC/EAN, using Open Food Facts
- Progress analytics for calories, macros, hydration, and weight history
- Light, dark, and system themes, responsive layouts, and browser `localStorage` persistence

AI identifies foods and estimates portions. It does not calculate calories or macros. Uncertain USDA matches and visually estimated portions require confirmation, replacement, or removal before a meal can be logged.

## Screenshots and demo

The screenshots and [demo video](docs/demo/MacroAI-Demo.mp4) use a fictional demonstration profile named Morgan and synthetic diary, hydration, and weight history. They are not personal records. The AI text and photo review screenshots use mocked identification responses with live USDA matching.

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/ai-text-meal-review.png" alt="AI text meal review for 170 g nonfat Greek yogurt, 1 cup blueberries, and 1 oz almonds with matching servings, meal totals, snack assignment, and Log meal" width="100%" />
      <br />
      Natural-language logging
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/ai-photo-meal-review.png" alt="AI photo meal review of baked salmon, white rice, and asparagus with the meal photo, confirmed estimated portions, meal totals, dinner assignment, and Log meal" width="100%" />
      <br />
      AI photo analysis
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <img src="docs/screenshots/progress-nutrition-dark.png" alt="Progress page showing varied 30-day calorie totals, unlogged-day gaps, and macro distribution derived from synthetic diary entries" />
    </td>
  </tr>
</table>

<details>
<summary>Additional screenshots</summary>

![Light mode dashboard with the same synthetic demonstration day](docs/screenshots/dashboard-light.png)

![Weight history chart with synthetic weigh-ins fluctuating toward a 142 lb goal](docs/screenshots/progress-weight-dark.png)

![Mobile dashboard at a 390 by 844 viewport with the same synthetic demonstration data](docs/screenshots/dashboard-mobile-dark.png)

</details>

## Technology stack

| Layer | Choice |
| --- | --- |
| UI | React 19, TypeScript (strict), Tailwind CSS v4 |
| Build | Vite 8 |
| Tests | Vitest |
| Lint | oxlint |
| Persistence | Browser `localStorage` |
| Food data | USDA FoodData Central, Open Food Facts |
| AI | OpenAI Responses API (`gpt-6-luna`) |
| Barcode scanning | Native `BarcodeDetector`, with lazy-loaded `zxing-wasm` fallback |

## Architecture

MacroAI is a React single-page app. Vite development and preview servers host the UI and a small set of local API routes. Those routes keep USDA and OpenAI keys on the server, validate requests, and normalize provider responses before they reach the browser.

```mermaid
flowchart LR
  Browser["React app"] --> Middleware["Vite middleware"]
  Middleware --> OpenAI["OpenAI"]
  Middleware --> USDA["USDA FoodData Central"]
  Middleware --> OFF["Open Food Facts"]
  Browser --> Storage["localStorage"]
```

The static `dist/` directory is a client bundle. It is not a standalone backend. USDA search, barcode lookup, meal parsing, and photo analysis work only when `npm run dev` or `npm run preview` is serving the app.

See [docs/architecture.md](docs/architecture.md) for the frontend layout, provider pipelines, persistence model, and data-flow diagrams. See [docs/technical-decisions.md](docs/technical-decisions.md) for the main engineering tradeoffs.

## AI food logging pipeline

1. The user describes a meal or submits one JPEG, PNG, or WebP photo.
2. The browser sends that input to a local Vite route. The OpenAI key never ships in the client bundle.
3. The model returns structured foods, quantities, and clarification flags. It is instructed not to invent nutrition values.
4. MacroAI searches USDA FoodData Central, ranks candidates, and resolves servings when the quantity is specific enough.
5. The review screen shows suggested matches, alternatives, servings, and calculated nutrition.
6. The diary is updated only after the user logs the reviewed meal. Uncertain matches and estimated photo portions must be confirmed first.

Editing a quantity or serving after matching recalculates nutrition locally and does not call OpenAI again.

## Local setup

Requires Node.js 22.12 or later on the 22.x line, Node 24.x, or Node 26+. The locked Vitest 5.0.3 release supports `^22.12.0 || ^24.0.0 || >=26.0.0`. Vite 8.3.7, oxlint 1.86.0, and `@vitejs/plugin-react` 6.1.1 support `^20.19.0 || >=22.12.0`. Node 23 is outside the Vitest range.

```bash
git clone https://github.com/AnishGhatta/MacroAI.git
cd MacroAI
npm ci
cp .env.example .env
```

Set the keys in `.env`:

```bash
USDA_FDC_API_KEY=
OPENAI_API_KEY=
```

- `USDA_FDC_API_KEY` is required for USDA search and AI meal matching. Request a free key at [USDA FoodData Central](https://fdc.nal.usda.gov/api-key-signup.html). `DEMO_KEY` works for light local exploration and is shared and rate-limited.
- `OPENAI_API_KEY` is required for natural-language meal parsing and photo analysis.
- Open Food Facts barcode lookup does not use an API key.

Never put these values in `VITE_*` variables. Vite exposes `VITE_*` values to the browser.

Restart the server after changing `.env`.

```bash
npm run dev
```

Vite prints the local URL, usually `http://localhost:5173`. Manual food entry still works if a provider key is missing. USDA search and AI logging explain that the corresponding service is unavailable.

## Testing and verification

```bash
npm test           # Vitest
npm run lint       # oxlint
npm run typecheck  # tsc -b
npm run build      # typecheck + production build to dist/
npm run preview    # serve the production build with the same middleware
```

Run `npm run build` before `npm run preview`. Preview is the production check for middleware routes, lazy-loaded Progress, and the barcode reader.

Final verification of this repository snapshot:

- 415 passing tests across 63 files
- Successful lint, typecheck, and production build
- `npm audit` reported zero vulnerabilities at the time of verification
- Main JavaScript bundle: 126.64 kB gzip
- Progress and the WASM barcode reader load on demand

## Known limitations

- Safari was only partially verified. Physical mobile devices were not tested.
- Browser `localStorage` is unencrypted and stays on the current origin and device.
- The app has no production authentication, user accounts, or cloud synchronization.
- Vite loopback checks, Host/Origin validation, a same-origin request header, and in-memory rate limits are local safeguards, not a public deployment boundary.
- Local development and preview send basic browser security headers. A production Content-Security-Policy, HTTPS, and authentication are still required before any public hosting.
- AI portion estimates and USDA matches can be wrong and may need correction.
- Historical calorie, macro, water, and goal targets are not snapshotted. Progress comparisons use the current plan.
- A day with no food entries is treated as missing data, not as a confirmed zero-calorie day.
- Water storage cannot distinguish an unrecorded day from an explicitly recorded zero.
- Camera capture and barcode scanning need a secure context and permission. Upload and typed barcode entry remain available as fallbacks.
- Open Food Facts community data can be incomplete. Missing nutrients stay missing and are never treated as zero.

MacroAI is general nutrition software, not medical advice.

## Additional documentation

- [Architecture](docs/architecture.md)
- [Technical decisions](docs/technical-decisions.md)
- [Environment template](.env.example)
- [Demo video](docs/demo/MacroAI-Demo.mp4)
