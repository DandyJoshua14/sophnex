# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
npx sv create --template minimal --types ts --add prettier eslint vitest="usages:unit,component" tailwindcss="plugins:none" --install npm invoice-system
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

# BizOne

Business operations and payment orchestration platform.

## Brand Kit — AI website generation

Describe a business and the AI builds a complete single-page website: preview it in the sandboxed in-app browser, download `index.html`, or publish it live at `/sites/[slug]`.

**Setup**

1. Create an OpenCode Go API key (a service-account key is recommended for integrations) and add it to the server environment — never expose it to the browser. The app spends this key exactly the way the Open Design desktop app does in its "BYOK OpenCode" connection: as the provider credential on a plain OpenAI-compatible `POST {baseURL}/chat/completions` call (provider id `open-design-byok` on the wire):
   ```sh
   OPENCODE_GO_API_KEY=oc_sk_your-key-here
   # BYOK endpoint + explicit model (no silent defaults — generation fails
   # loudly if the model is unset, mirroring the desktop BYOK form):
   OPENDESIGN_BYOK_BASE_URL=https://opencode.ai/inference/go/openai/v1
   OPENDESIGN_BYOK_MODEL=deepseek-v4.1-flash
   # Optional: token budget per generation (default 24000). Reasoning models
   # spend a large share thinking before writing, so keep this high enough for
   # reasoning plus a complete page; lower it only to cap cost/latency.
   #OPENDESIGN_BYOK_MAX_TOKENS=24000
   ```
2. Apply migrations: `supabase db push` (or run `supabase/migrations/*_brandkit_sites.sql` in the SQL editor). This creates the private `brandkit-sites` storage bucket and the `brandkit_versions` / publish-column schema.
3. Model selection is explicit: `OPENDESIGN_BYOK_MODEL` is the raw model string from your working desktop BYOK connection (e.g. `deepseek-v4.1-flash`, or `muse-spark-1.3-contributor` where your Go subscription and region permit it — Contributor-tier models need the workspace "Allow paid endpoints that train on request data" toggle). There is no catalog auto-resolve and no silent model swap.
4. Every generation request sends `x-opencode-session` (one UUID per generation, the web equivalent of the CLI's root session) as required by the Go gateway for routing. Missing/invalid sessions return HTTP 400 (`MissingSessionID`).

**How it works**

- The prompt is assembled server-side: a hidden system prompt (output contract: one self-contained `index.html`, inline CSS/JS only, no external calls) + the user's business info and free-text request appended as the user message. The system prompt is never sent to the browser. The AI determines the business name itself from the request; after generation the server reads it back from the page `<title>` and stores it as the project/brief name (driving the publish slug suggestion).
- Generation streams over SSE (`POST /api/brandkit/generate`, owner/admin/member only) and each finished site is stored as a versioned file in Supabase Storage with the DB as the source of truth.
- Published sites are served verbatim at `/sites/[slug]` (public route) inside a sandboxed top-level document (`Content-Security-Policy: sandbox allow-scripts`), so AI-authored markup cannot touch dashboard cookies or DOM.

**Vercel note:** streaming keeps the function alive during long generations. If you hit function timeouts on very long briefs, raise `maxDuration` for the `/api/brandkit/generate` function in `vercel.json` and/or lower the token cap (`OPENDESIGN_BYOK_MAX_TOKENS`, default 24000 in `src/lib/brandkit/byok.ts`).

**Privacy note:** Contributor-tier models (Muse Spark) may use prompts and completions to train future models, subject to Meta's geographic policy. The dashboard shows a disclosure under the Generate button; don't put secrets or private data in briefs.
