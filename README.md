# Kalimati · كلماتي

[Open Kalimati](https://ahmadwajid.github.io/kalimati/)

Kalimati means “my words” in Arabic. This independent project used the [ArabicHub app](https://play.google.com/store/apps/details?id=com.zinteli.arabichub) by Zintelli Ltd as a reference for the course structure and study activities. It includes the Madinah course as adapted by ArabicHub and can also open compatible learner files. The original lessons belong to their respective authors. Kalimati is unaffiliated with Zintelli Ltd.

A personal Next.js and React study site for English-speaking Arabic learners. Study locally or publish the static interface on GitHub Pages. The site runs without a hosted database.

## Run locally

Use Node.js 22.22 or newer. Run `npm ci`, then `npm run dev` and visit [Kalimati](http://127.0.0.1:3140). Keep using that address to see the same local progress. The server listens on the loopback interface.

For a production build, run `npm run build` and then `npm start` with the development server stopped. Both use port 3140. Run `npm test` for the course and review tests and `npm run typecheck` for TypeScript.

## Course source

On a fresh checkout without a local course, the app uses the included public/lessons.json. When available, the preparation script reads the schema 2 course from the installed ArabicHub 11.0.0 bundle under `/Applications/Runner.app`. It copies just the English course data to the ignored file `public/course.json`. A prepared copy can run without launching Runner. To specify another compatible file, use `ARABIC_COURSE=/path/to/course.json npm run dev`.

The local server serves the course to anyone who can reach it. Keep that server on loopback. The Pages build includes the fixed public/lessons.json course and omits the local public/course.json override. Never put a personal backup in the published file. Publish only the pages-dist directory. Fonts are bundled through Fontsource. The header illustration is original to this project.

## First visit

Enter a first name or nickname, choose a daily XP goal and select **Start learning**. No account or file is required. Returning browsers reopen their saved lessons. **Continue with Google** can restore progress on a new device even if the Drive backup contains no course file. The site uses the bundled lessons when a separate course is missing.

## Studying

- **Learn** opens at Stage 1, Lesson 1. Use Alphabet for introductory letters. Select any group and lesson to see activities and notes. Unit notes open first, with examples and audio. Use the note index to revisit a topic, or start practice directly. Finishing the notes counts once toward completion.
- **Vocabulary** searches Arabic, English, and available transliterations and alternate translations. Choose a stage or lesson, filter out phrases with Single words only, or bookmark entries to build a personal deck. Study words uses the current results across all pages. The Words and Sentences tabs switch the material. Open Filters to narrow the results by stage, lesson or progress.
- **Study through** sets the last lesson to include in word sessions and vocabulary practice. Use the current lesson shortcut or choose any lesson from the list. Select All stages to include previous stages, or pick a stage to stay within it. Studied words only uses words already rated or answered here. All lessons clears the cutoff. The setting persists across visits and leaves sentence and grammar study unchanged.
- **Practice** defaults to multiple choice. Choose a group of words or sentences, then select multiple choice, flashcards, listening or typing. Only typing requires entering an answer. A 60-second timer is available for multiple choice. Quick practice includes smart review, grammar and the alphabet chart. Settings shows the current Arabic voice and download progress.
- **Progress** tracks activity, XP, recall, and course completion. Settings let you change your name, daily target, appearance, playback, and vowel marks.
- Space reveals a flashcard. Keys 1 through 4 rate recall or choose a quiz option. Escape exits a session. Again schedules a review in five minutes and Hard in thirty minutes. Good and Easy increase the interval. Due cards come before new cards in the default order.

State is stored in browser local storage, separate from the original app. Each lesson activity remembers its own place. Use Back or × to leave, then choose Resume or Start over on the activity. Notes reopen at the last page. Lesson positions travel with backups and Drive sync. Starting over retains earned XP, past answers and completion history. The latest untimed practice deck is available in Practice and Vocabulary on this device only. Speed rounds start fresh. Finishing a round earns XP. Google Drive sync is optional.

## Arabic pronunciation

Kalimati uses [Nutuq](https://github.com/KhaledElAnsari/nutuq) with [Nipponjo Mixer-TTS](https://huggingface.co/nutuq-tts/tts-arabic-nipponjo-ONNX), speaker 1, a synthetic male voice trained on Modern Standard Arabic material. The model and Arabic text frontend are licensed CC BY-NC 4.0 for noncommercial use. Speech runs locally. Marked text keeps its supplied vowels even when the display hides them. For unmarked text, libtashkeel predicts vowels and can make mistakes.

The site starts downloading about 58 MB of voice files in the background. If the browser reports cellular, Data Saver or a slow connection, use Settings to start manually. Browsers that omit connection information start automatically. Pause retains complete files. A partially downloaded file starts over on resume. A tap during download waits for Fusha. A device voice may use a regional accent and plays only if the learner selects it in Settings. The selection and cached files stay on this device.

The first dev or production build downloads pinned, checksum-verified model files from Hugging Face. The Pages export serves the reader locally under the configured base path. See scripts/reader-notices.txt for credits. Bump the cache name in src/lib/voicePack.ts when changing the model or runtime binaries.

## Progress transfers

Use **Progress → Export** to save a private JSON backup. **Progress → Import** previews a merge before writing anything. It combines completed activities and bookmarks, keeps the more recent review for each item, and uses the larger count for overlapping daily totals to prevent double counting. Local settings stay in place. The browser keeps the previous state under `arabichub.study.v1.beforeImport`. Imports are one-time snapshots. Other browsers and devices have independent storage.

For a compatible single-learner ArabicHub 11 backup restored by the official app, the converter reads a private copy of `arabichub_progress.db` using read-only SQLite. Use Node 22.22 or later and the sqlite3 CLI. Keep the copy and the JSON outside the project. Run `node --experimental-strip-types scripts/convert-ipad.mjs /path/to/copy.db /private/path/to/new-file.json` and select the resulting JSON in Import. The converter expects the observed course layout and stops on unmatched cards or activities. It reads only learning records. It does not import accounts, class data, or sign-in details.

Native review days map to local calendar days. The site uses the imported levels and due dates as a starting point and applies its own scheduling rules to subsequent reviews. Difficult words are approximated using low-strength cards with recorded misses. Native badges and perfect-lesson totals appear in the iPad summary. Website accuracy and review counts only include answers submitted on the website.

## Moving to a new device

On the original browser, open **Progress → Download private device file**. On a fresh hosted site choose **Restore from a file → Open a device or course file** and select that JSON file. It includes lessons, learning history and preferences, so keep it private. The regular Export button saves only progress. A compatible course file alone also works for a fresh start.

## Google Drive

To sync after starting, open **Progress → Continue with Google**. Confirm the account, select the option to save lessons in Drive if desired, then press **Connect & sync**. Wait for **Saved to Drive** before leaving the page. Sign in with that same account on the second device.

The first sync merges both histories. While connected, changes upload automatically. Use **Sync now** to pull changes from another browser. Reconnect after a reload or when Google’s short-lived token expires. Offline edits remain in the browser until the next sync. Use one study tab at a time. Disconnect ends the connection in this tab and retains the local profile. Use a separate browser profile for another learner.

Google supplies a verified email and account identifier. The site keeps the access token in memory and stores the account identifier locally to prevent accidental merges across accounts. Each browser writes a separate progress snapshot in the website’s [private Drive application folder](https://developers.google.com/workspace/drive/api/guides/appdata). The optional course is stored separately. Only the website’s own Google project can read these files. The original mobile app uses a different Google project. To revoke access, use [Google account connections](https://myaccount.google.com/connections). To remove local copies, clear site data after backing up.

## Hosting and Google configuration

1. In a Google Cloud project enable the Google Drive API, set up Google Auth Platform branding and audience, and add the learners as test users while in testing. Add the scopes `openid`, `email` and `https://www.googleapis.com/auth/drive.appdata`.
2. Create a [web application OAuth client](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid). Register the JavaScript origins `http://127.0.0.1:3140` and the actual HTTPS host, without a repository path. Use a domain where you trust every hosted project, since browser storage and OAuth origins are shared across paths.
3. Set `NEXT_PUBLIC_GOOGLE_CLIENT_ID` in the ignored `.env.local` for local use and set the GitHub Actions repository variable `GOOGLE_CLIENT_ID` to the same public client ID. Restart the dev server after changes. Never provide a client secret. The site uses [Google's browser token flow](https://developers.google.com/identity/oauth2/web/guides/use-token-model).
4. For Pages, select GitHub Actions as the Pages source, set the repository variable `PAGES_ENABLED` to `true` and run **Publish Kalimati**. Future pushes to main deploy automatically. Run the workflow again after changing the client ID. `npm run build:pages` builds a static preview for `/kalimati` by default. Use `PAGES_PATH` to override the base path.
5. CI runs type checks and the full test suite with the included course.
