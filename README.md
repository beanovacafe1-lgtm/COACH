# COACH Motion Lab

This early development slice runs live camera and local video playback through MediaPipe in the browser. Opt in, then capture your body or hands in good lighting to see experimental 2D joint-angle estimates and observed ranges. Video, landmarks, and results are held locally. The browser fetches the model and WebAssembly assets from Google and jsDelivr.

Use Node.js 22.13 or later for development and verification. Run npm ci, then npm run dev. Open localhost:3000. Camera access requires a secure origin or localhost. Local videos play in real time while the lab samples frames. Videos must use a codec supported by your browser.

Run npm run typecheck, npm run lint, npm test, and npm run build. The SQL migration covers initial role and assignment access only. It requires a dedicated Supabase project and remains independent of the local Motion Lab.

See DEVELOPMENT_CHECKLIST.md for remaining work.


Choose Squat, Biceps curl, or Push-up, then select the side facing the camera. Experimental angle thresholds count completed cycles and provide English movement cues. Free tracking remains available. Enable Voice coach to hear cues using an English voice installed on your device. Exercise mode checks framing before counting and uses the full MediaPipe pose model.

The Learning tab provides a front-and-back muscle map, muscle filters, exercise instructions, and direct links to supported live coaching modes.
Learning opens a rotatable full-body anatomy model. Select individual muscles or bones, peel them back with Hide selected, or use the Deep muscles and Skeleton layers. The 2D map remains available. Model: Charleeh/ecorche at 320805e06aee51e2e6f6b22533eb2a59d43f2d4d, based on BodyParts3D and Z-Anatomy, CC BY-SA 4.0. See the on-screen model attribution link.


Learning loads additional English exercise records from the public wger API for supported muscle groups. COACH lessons remain available independently.

## Account setup

Use Node.js 22.13 or newer. Apply supabase/migrations/202612080001_workout_accounts.sql to the COACH Supabase project. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (a Supabase publishable key also works) in the local environment and Vercel. Enable email authentication and set the Supabase Auth Site URL to the deployed /account page so the default magic link returns users to COACH. Configure SMTP for delivery to your intended users.

Set OPENAI_API_KEY as a server-side variable in Vercel. OPENAI_WORKOUT_MODEL optionally overrides gpt-4.1-mini. The account page accepts training preferences, produces a structured draft, and saves it only when the user clicks Save plan. It uses a daily per-account generation limit. Test email delivery, workout generation, and access isolation with two test accounts before production release.


