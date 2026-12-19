# PALM public demo API

[Open the demo](https://robel-delelegn.github.io/palm_intelligence/) · [Worker health](https://palm-care-api.robeldelelegn1.workers.dev/health)

GitHub Pages serves the website. The Worker stores a temporary workspace, screens the measured crowns, opens cases and handles notes, photos, follow-up questions, chat, voice transcription and case closure. The browser computes RGB estimates from map tiles. The full FastAPI application also supports server-side imagery imports.

## Finding palms

In **Register farm**, choose an area and continue to **Mark palms**. Mark trees manually or select **Find palms from an image**. Upload a north-up 8-bit RGB GeoTIFF covering the farm (up to 40 MB and 40 megapixels, WGS84, WGS84 UTM or Web Mercator). Use a small, clear image so individual crowns remain visible.

The browser crops the image, masks land outside the boundary and scales the longest edge to at most 1,184 pixels. With permission, it sends up to four overlapping JPEGs to the selected provider through the Worker. The browser maps detections back to coordinates and removes overlaps. Review the circles, adjust radii, reject errors and mark missed palms by hand. Save up to 300 palms per farm.

## Data and limits

- A random bearer ID in session storage opens one demo workspace. Treat it as private. No sign-in or permanent storage is provided. Reset deletes the active workspace. A Durable Object alarm clears changes 24 hours after the last edit.
- OpenAI receives submitted notes, a limited case history, photos for review and recordings for transcription. The Worker stores case records and text in SQLite. It passes photos and recordings through without saving the media bytes. Photo previews and drafts use browser storage.
- One Durable Object reserves up to 100 AI calls per UTC day across all visitors. Each attempt counts, including transcription and upstream errors. This limits requests, not currency. Detection reserves all tiles together, including Roboflow calls. Detection allows up to 5,000 output tokens per tile. Care replies have a 600-token limit and recordings are limited to one minute.
- The site origin is configured in `wrangler.jsonc`. CORS limits browser origins. Anyone can use the public demo, so avoid sensitive information.

## Development and deployment

Install dependencies with `npm ci` here. Use `npm run check` for type checking and `npm test` for offline quota, retry and follow-up tests. Run `npm run dev` and then `node test.mjs` to check routes, screening and session isolation. The local Worker expects the site at `http://127.0.0.1:13222`. Set `NEXT_PUBLIC_PALM_API=http://127.0.0.1:8787` when building for that local test.

`npm run deploy` updates the Worker. Set or rotate the server secret with `npx wrangler secret put OPENAI_API_KEY` in this directory. For Roboflow, configure the optional `ROBOFLOW_API_KEY` Worker secret and check `ROBOFLOW_MODEL` in `wrangler.jsonc`. Keep keys out of the web build. The health endpoint reports whether the secret is configured, without making a model request.

`npm run build:pages` copies the shared frontend files into a fresh build directory and applies the public demo changes in [pages](pages). It excludes the local Next.js server routes. Publish only the resulting `out` directory on the repository’s `gh-pages` branch. If the main frontend changes, check the patch and adjust it before republishing.
