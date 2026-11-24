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

1. Create an OpenCode Go API key (a service-account key is recommended for integrations) and add it to the server environment — never expose it to the browser:
   ```sh
   OPENCODE_GO_API_KEY=oc_sk_your-key-here
   # Optional overrides (defaults shown):
   #OPENCODE_GO_API_URL=https://opencode.ai/inference/go
   #OPENCODE_GO_MODEL=
   ```
2. Apply migrations: `supabase db push` (or run `supabase/migrations/*_brandkit_sites.sql` in the SQL editor). This creates the private `brandkit-sites` storage bucket and the `brandkit_versions` / publish-column schema.
3. If `OPENCODE_GO_MODEL` is empty, the model is auto-resolved from the Go catalog's `GET /inference/go/v1/models` (Muse Spark preferred, DeepSeek v4.1 fallback per AGENTS.md).

**How it works**

- The prompt is assembled server-side: a hidden system prompt (output contract: one self-contained `index.html`, inline CSS/JS only, no external calls) + the user's business info and free-text request appended as the user message. The system prompt is never sent to the browser.
- Generation streams over SSE (`POST /api/brandkit/generate`, owner/admin/member only) and each finished site is stored as a versioned file in Supabase Storage with the DB as the source of truth.
- Published sites are served verbatim at `/sites/[slug]` (public route) inside a sandboxed top-level document (`Content-Security-Policy: sandbox allow-scripts`), so AI-authored markup cannot touch dashboard cookies or DOM.

**Vercel note:** streaming keeps the function alive during long generations. If you hit function timeouts on very long briefs, raise `maxDuration` for the `/api/brandkit/generate` function in `vercel.json` and/or lower the token cap in `src/lib/brandkit/ai.ts`.
