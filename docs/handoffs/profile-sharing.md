# Profile sharing

- The student profile toolbar has a share button immediately after Friends. It is an action outside the tablist and retains the selected tab.
- `ProfileShareDialog` reuses HubModal (focus management, Escape, close/backdrop) and Button. It shows the public link, copy feedback, optional browser/native share sheet and inline errors. Dialog state is scoped to the signed-in profile ID.
- `share-profile.ts` creates an absolute Expo link to `/profile/view/{encoded profileId}`; it never shares account IDs, editor routes, tabs or auth state. Existing public-profile permissions remain in force. Web uses the current site origin; native uses the configured Expo scheme.
- No API/schema/dependency changes. Recipients use the existing read-only viewer.

## Verification
- `node tests/profile-sharing.test.cjs`: 6 tests passed (URL identity/encoding, browser share, clipboard fallback, cancellation/failure, native share/dismissal).
- Regression run including profile edit layout, student profile state and community author links: 15 tests passed.
- `node tests/profile-sharing-browser-check.cjs`: passed against localhost:8081 with fixture accounts. Covers placement, 5 unchanged tabs, copy/share/cancel/error states, keyboard, dialog fit and no page overflow at 320/768/1024/1440, and opening the copied link in a separate anonymous session. No page errors. Artifacts: `dist/profile-sharing/` (ignored).
- ESLint changed files: no errors; existing `attempt` dependency warning in profile.tsx.
- `npx tsc --noEmit`: blocked by existing symbol/style errors in `src/app/(tabs)/opportunities.tsx`; no errors in the changed profile files.
- Browser tests mock API and OS sharing/clipboard. Real backend authorization, mobile OS share sheets and production-host routing were not exercised.

## Anonymous recipient fix
- Root cause: the viewer fetched `/profile/public/{id}` first, but that action inherits controller-level authorization. Anonymous recipients received 401 before reaching the already anonymous `/profile/portfolio/{id}` action. The original browser fixture incorrectly allowed both reads anonymously.
- Anonymous student-profile viewing now reads the public portfolio directly and derives identity/role from that response. Signed-in role lookup and restricted assessor viewing retain their existing paths. No backend authorization changes.
- The browser fixture now rejects unauthenticated identity lookups with 401. The full sharing browser check passes with this contract. `public-student-profile.test.cjs` covers anonymous success, signed-in viewing and public 404 errors; assessor viewer tests also pass.
- Existing backend HTTP test `InterestsSaveThroughOwnerEditorAndRejectUnauthorizedOrInvalidWrites` passes: anonymous public portfolio read succeeds and anonymous editor writes remain unauthorized.
- ESLint reports two pre-existing `set-state-in-effect` errors in the viewer; confirmed against the committed version. Production deployment was not changed; redeploy FE for the fix.
