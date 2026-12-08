# Database schema

`user_roles` stores provisioned roles. `coach_client_relationships` records assignments. Both use Auth user IDs and enable row-level security. Provisioning is administrative. Future analysis and training rows will have explicit athlete ownership and relationship-based coach access.


## Training tracking migration

The 202612090001_training_tracking.sql migration adds:

| Table | Training records |
| --- | --- |
| coach_profiles | Goal, experience, schedule, equipment, injuries, self-reported priorities, and an opt-in for detected suggestions |
| coach_workout_plans | Version 1 or 2 and at most one active plan per user |
| coach_workout_sessions | Plan/day association, start and end times, and optional notes |
| coach_session_sets | Load, actual reps or hold duration, optional camera score, and a pain flag |
| coach_exercise_prefs | Per-user guide preferences keyed by catalog exercise |
| coach_form_sessions | Numeric camera summaries with pattern-qualified mistake counts |
| coach_weekly_reviews | One review per user and local week |
| coach_review_usage | Internal daily quota accounting |

Owner-scoped foreign keys enforce that a session can reference only the user's own plan and that sets and form summaries can reference only the user's own sessions. Active-plan switching and linking a camera result to a set are transactional. RLS uses the authenticated user's ID. The review quota function reads the caller's auth ID and has an explicit grant to authenticated callers.

Progress uses the current active plan's weekdays and creation date when estimating historical adherence. Muscle volume uses weight × reps, with full credit for primary muscles and half credit for secondary muscles. Derived weak points and badges are recomputed instead of saved.

