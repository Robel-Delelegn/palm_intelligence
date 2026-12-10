# Arabic / English

New visitors start in English. A saved Arabic preference is respected. The same default is used by the page and the API proxy, so new AI replies follow the selected language.

The **العربية / English** button in the top bar switches the whole interface between English and Arabic. The choice is saved in the `palm-language` cookie, so the server renders the right language and direction (`<html lang="ar" dir="rtl">`) on the next visit without a flash of English.

## Fonts

Arabic uses **IBM Plex Sans Arabic** for interface text and **Noto Naskh Arabic** for the editorial accents (where English uses Newsreader). Both are served from [`public/fonts/arabic`](../../public/fonts/arabic) under the SIL Open Font License. They cover Arabic letters only, so palm labels, index names and digits inside Arabic text keep the app's Latin typefaces. `size-adjust` enlarges Arabic letters slightly so small labels stay readable without changing any layout rule.

## AI and backend text

- **AI replies** follow the farmer's language: the frontend proxy sends `X-Palm-Language`, and the OpenAI investigator is asked to write farmer-facing fields in Arabic. Earlier replies keep the language they were written in.
- **Fixed backend sentences** (screening results, data-quality reasons, notification titles, case history, the offline investigator) stay English in the database and API. They are translated for display by `useRecordText()` using [arabic-records.ts](arabic-records.ts), which matches whole sentences or `{placeholder}` patterns only, so free text is never altered.

## Adding or changing text

Write interface text in English and wrap it with `t()`:

```tsx
const t = useT();
<button>{t("Send response")}</button>
<p>{t("Save farm & {count} palms", { count })}</p>
```

Then add the Arabic for the exact same English text to [arabic.ts](arabic.ts). Text without an Arabic entry falls back to English, and development builds log `[i18n] Missing Arabic text` in the browser console.

Outside React components (map markers, date helpers), use `translate(activeLanguage(), "…")` and `activeLocale()`.

## Right-to-left notes

- Layout follows `dir="rtl"` automatically through flex and grid. Directional icons (arrows, chevrons) are mirrored in [globals.css](../../app/globals.css).
- Maps, coordinates and the coordinates input stay left-to-right.
- Paragraphs use `unicode-bidi: plaintext`, so English text inside an Arabic page (a farm name, an older AI reply) keeps correct punctuation.
- Dates use Arabic month names with Western digits (`ar-AE-u-nu-latn`).
