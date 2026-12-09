# COACH Motion Lab

This early development slice runs live camera and local video playback through MediaPipe in the browser. Opt in, then capture your body or hands in good lighting to see experimental 2D joint-angle estimates and observed ranges. Video, landmarks, and results are held locally. The browser fetches the model and WebAssembly assets from Google and jsDelivr.

Use Node.js 22.13 or later for development and verification. Run npm ci, then npm run dev. Open localhost:3000. Camera access requires a secure origin or localhost. Local videos play in real time while the lab samples frames. Videos must use a codec supported by your browser.

Run npm run typecheck, npm run lint, npm test, and npm run build. The SQL migration covers initial role and assignment access only. It requires a dedicated Supabase project and remains independent of the local Motion Lab.

See DEVELOPMENT_CHECKLIST.md for remaining work.


Choose Squat, Biceps curl, or Push-up, then select the side facing the camera. Experimental angle thresholds count completed cycles and provide English movement cues. Free tracking remains available. Enable Voice coach to hear cues using an English voice installed on your device. Exercise mode checks framing before counting and uses the full MediaPipe pose model.

The Learning tab provides a front-and-back muscle map, muscle filters, exercise instructions, and direct links to supported live coaching modes.
Learning opens a rotatable full-body anatomy model. Select individual muscles or bones, peel them back with Hide selected, or use the Deep muscles and Skeleton layers. The 2D map remains available. Model by Charleeh, based on BodyParts3D and Z-Anatomy. [Écorché attribution](https://github.com/Charleeh/ecorche/blob/320805e06aee51e2e6f6b22533eb2a59d43f2d4d/ATTRIBUTION.md) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).


Learning loads additional English exercise records from the public wger API for supported muscle groups. COACH lessons remain available independently.

## Account setup

Use Node.js 22.13 or newer. Apply supabase/migrations/202612080001_workout_accounts.sql to the COACH Supabase project. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (a Supabase publishable key also works) in the local environment and Vercel. Enable email authentication and set the Supabase Auth Site URL to the deployed /account page so the default magic link returns users to COACH. Configure SMTP for delivery to your intended users.

Set OPENAI_API_KEY as a server-side variable in Vercel. OPENAI_WORKOUT_MODEL optionally overrides gpt-4.1-mini. The account page accepts training preferences, produces a structured draft, and saves it only when the user clicks Save plan. It uses a daily per-account generation limit. Test email delivery, workout generation, and access isolation with two test accounts before production release.


## Personal training

- /account saves a training profile, drafts catalog-linked plans, and activates one plan. Version 1 plans remain readable.
- /workout opens the active plan, resumes an unfinished session, logs actual sets, and offers camera checks.
- /form-check keeps the standalone squat analyzer and has a catalog exercise picker. Camera permissions require HTTPS or localhost.
- /progress shows adherence, charts, the muscle map, weak-point suggestions, badges, and weekly reviews.

Install with npm ci, copy .env.example to .env.local and run npm run dev. Account and training features use NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY. The plan and weekly review routes also use the server-only OPENAI_API_KEY and optional OPENAI_WORKOUT_MODEL. A service-role key is unnecessary for the training routes. Configure the Supabase sign-in redirect for the deployed origin.

Apply supabase/migrations/202612090001_training_tracking.sql after the existing migrations before enabling the new training routes against that database. The migration is a single transaction. Use the two-account checks in SECURITY_AND_PRIVACY.md on staging before production rollout.

npm run typecheck, npm run lint, npm test, and npm run build check the project. npm test discovers all TypeScript test files in tests, including the catalog, profiles, planning, progression, camera patterns, summaries, stats, weak points, and reviews.

The catalog validates and caches RepDB on the server. The checked-in fallback consists of original COACH exercises. RepDB source data is fetched for in-app use. [Exercise data by RepDB (repdb.co)](https://repdb.co/) · [RepDB Free Tier License](https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md). See also [data and media licenses](LICENSES.md).

Camera checks are approximate. Review the estimated joint angles and ranges, visibility and frame margins, knee gap, heel rise, hold timing, smoothing, and debouncing against real footage from both camera views. Limited analysis supplies approximate movement counts or timing without a form score.

## Gemini and sports references

Set GEMINI_API_KEY on the server to use Gemini for workout plans and weekly reviews. GEMINI_WORKOUT_MODEL is optional. The OpenAI configuration remains available when Gemini is not configured.

Set SERPAPI_API_KEY on the server to enable Search sports references in Learning. The search uses predefined exercise topics and only displays HTTPS links on the NASM, ACE, NSCA, and ACSM domains. Results are reference links and are not used as planner inputs.
