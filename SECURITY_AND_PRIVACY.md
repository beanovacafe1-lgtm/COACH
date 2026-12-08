# Security and privacy

The browser is the processing boundary for the initial motion lab. It reads local files through object URLs and opens the camera on request. No media is recorded or uploaded. Future storage must use private objects, explicit purpose-specific consent, and deletion of derived artifacts. Provision roles from trusted administrative workflows and test cross-account access before deployment.


## Two-account training data isolation checklist

Use two separate signed-in accounts and a signed-out browser on a staging Supabase project. Keep both authentication tokens private.

- [ ] As account A, create a training profile and verify it is visible to A on reload.
- [ ] As account B, query A's profile by its user ID and confirm no row is returned. Attempt to update it and confirm no row changes.
- [ ] As B, attempt to insert a profile with A's user ID and confirm the database rejects it.
- [ ] As A, attempt to change a profile's owner and confirm the column grant prevents it.
- [ ] Query the training tables while signed out and confirm no data is exposed.
- [ ] As account A, activate a plan, create a session, and log a set. As B, verify that neither resource appears and that update/delete attempts do not change A's data.
- [ ] As B, attempt to insert a set pointing at A's session or start a session linked to A's plan. Verify the owner-scoped foreign keys reject both.
- [ ] Activate two plans concurrently as A and verify exactly one remains active. Confirm B's active plan is unaffected.
- [ ] Save a camera summary as A and verify B cannot read, insert a row using A's user ID, delete it, or attach a camera set to A's session.
- [ ] Log a weight and reps, then save a camera score for the same set. Confirm the score and summary are saved together and the original weight and reps remain intact.
- [ ] Verify that camera requests contain no video, images, pose traces, or landmark arrays. The saved result contains counts, score and pattern/check identifiers.
- [ ] Generate a weekly review as A and confirm B cannot select A's review or create one using A's user ID.
- [ ] Call the review quota RPC twice with one account on the same UTC date. The second call must be denied. Verify the other account has an independent quota.
- [ ] Opt in to detected weak points as A and verify B cannot change the preference. Verify that the suggestion list is computed from records rather than stored.

Video frames, captured audio and landmarks stay in the browser. Saved form results include the exercise key, view and analysis level, rep and hold counts, numeric form score, and keyed issue counts. Workout logging stores the manually entered weight, reps and durations, optional workout notes, and a pain flag. Profile fields are user-provided preferences, including optional injury text.

The planner receives approved catalog entries, structured preferences and aggregated recent performance. Injury text is used by server-side filtering and is excluded from the AI request. The weekly review sends only the goal and aggregate statistics. Supabase and OpenAI credentials remain in their designated environments.

