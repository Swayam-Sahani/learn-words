# Wordwise

Wordwise reads the vocabulary in the supplied Google Sheet directly and groups it into five-word study days. The app reads the `Word`, `Meaning`, and `Phrase 1` through `Phrase 5` columns from tab `335883043`.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The sheet must allow viewer access to anyone with its link.

## Enable writing back to Google Sheets

Google's public visualization endpoint is read-only. The included `google-apps-script/Code.gs` is the write bridge:

1. In the sheet, open **Extensions → Apps Script** and paste in `Code.gs`.
2. Replace `REPLACE_WITH_A_LONG_RANDOM_SECRET` with a private random token.
3. Deploy it as a **Web app** that executes as your Google account. The sheet owner must authorize it. Copy the deployed `/exec` URL.
4. Set `GOOGLE_APPS_SCRIPT_URL` to that URL and `GOOGLE_APPS_SCRIPT_TOKEN` to the same token in the Next.js server environment. See `.env.example`.
5. Restart the app. Editing a word or marking it done will then write the meaning, example sentences, and status back to the sheet. The bridge adds a `Status` column in H when first used.

Keep the URL and token in server-side environment variables; do not put them in client code. The app stores a local copy of edits and progress in the browser until the write bridge is connected.

## Enable server storage for Goal Roulette

Goal Roulette stores each browser's goals in the `Goal Tasks` tab of the same spreadsheet through the Apps Script bridge. After adding the updated `google-apps-script/Code.gs` to Apps Script, redeploy the Web app and configure `GOOGLE_APPS_SCRIPT_URL` and `GOOGLE_APPS_SCRIPT_TOKEN` in the Next.js server environment (including the Vercel project). The page keeps only a random browser ID locally so the server can return that browser's goals. If the bridge is not configured, the page reports that server storage is unavailable and does not claim additions or deletions were saved.
