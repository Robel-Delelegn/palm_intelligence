# PALM public demo API

[Open the demo](https://robel-delelegn.github.io/palm_intelligence/) · [Worker health](https://palm-care-api.robeldelelegn1.workers.dev/health)

GitHub Pages serves the website. The Worker stores a temporary workspace, screens the measured crowns, opens cases and handles notes, photos, follow-up questions, chat, voice transcription and case closure. The browser computes RGB estimates from map tiles. The full FastAPI application also supports server-side imagery imports.

## Finding palms

In Farm Explorer, pan or zoom to the part of the farm you want to check, then click **Detect palms**. During registration use **Detect palms automatically**. A scan starts only when requested. Review orange circles, adjust their size, reject mistakes and mark missed palms by hand. Save up to 300 palms per farm.

The browser reads the same satellite tile service as the map. It masks pixels outside the visible farm, omits markers and labels, and sends up to four JPEG crops through the Worker to GPT-6.3 Astra. The browser uses the map coordinates to position each circle, then removes overlapping suggestions and skips existing palms. No file selection is needed.

## Data and limits

- A random bearer ID in session storage opens one demo workspace. Treat it as private. No sign-in or permanent storage is provided. Reset deletes the active workspace. A Durable Object alarm clears changes 24 hours after the last edit.
- OpenAI receives submitted notes, a limited case history, photos for review and recordings for transcription. The Worker stores case records and text in SQLite. It passes photos and recordings through without saving the media bytes. Photo previews and drafts use browser storage.
- One Durable Object reserves up to 100 AI calls per UTC day across all visitors. Each attempt counts, including transcription and upstream errors. This limits requests, not currency. Detection reserves all tiles together before sending the first request. Detection allows up to 5,000 output tokens per tile. Care replies have a 600-token limit and recordings are limited to one minute.
- The site origin is configured in `wrangler.jsonc`. CORS limits browser origins. Anyone can use the public demo, so avoid sensitive information.

## Development and deployment

Install dependencies with `npm ci` here. Use `npm run check` for type checking and `npm test` for offline quota, retry and follow-up tests. Run `npm run dev` and then `node test.mjs` to check routes, screening and session isolation. The local Worker expects the site at `http://127.0.0.1:13222`. Set `NEXT_PUBLIC_PALM_API=http://127.0.0.1:8787` when building for that local test.

`npm run deploy` updates the Worker. Set or rotate the server secret with `npx wrangler secret put OPENAI_API_KEY` in this directory. Keep keys out of the web build. The health endpoint reports whether the secret is configured, without making a model request.

`npm run build:pages` copies the shared frontend files into a fresh build directory and applies the public demo changes in [pages](pages). It excludes the local Next.js server routes. Publish only the resulting `out` directory on the repository’s `gh-pages` branch. If the main frontend changes, check the patch and adjust it before republishing.
