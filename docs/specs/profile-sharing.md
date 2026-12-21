# Profile sharing

## Objective and acceptance
- Add a share icon and “Chia sẻ” button immediately after “Bạn bè” on the student's own profile toolbar. It opens a sharing dialog without changing tabs.
- The dialog displays an absolute `/profile/view/{profileId}` link, supports copying it, and opens the system share sheet when supported. A recipient sees the sharer's existing read-only profile.
- Preserve public-profile permissions, keyboard navigation, mobile horizontal scrolling, cancellation, and clear copy/error feedback. Never share the account ID, editor URL, session, or current tab query.

## Structure and conventions
Expo Router / React Native / TypeScript. Reuse the existing Button and HubModal, colors and SymbolView. Keep sharing logic in `src/utils/share-profile.ts`, dialog in `src/components/profile`, and the entry point in `src/app/(tabs)/profile.tsx`.
Example: `profileShareUrl(profileId)` builds the same public route used by profile links elsewhere.

## Plan and verification
1. Add focused Node tests for profile URLs, browser/native sharing, clipboard fallback, cancellation and failures. Verify RED with `node --test tests/profile-sharing.test.cjs`.
2. Implement sharing helper and dialog, wire the toolbar button to the signed-in profile ID. Verify tests and `npx tsc --noEmit`; lint changed files with `npx eslint src/utils/share-profile.ts src/components/profile/ProfileShareDialog.tsx "src/app/(tabs)/profile.tsx"`.
3. Verify in the browser using fixture accounts: position after Friends, open/close, copied URL, recipient profile, narrow/wide layouts and console errors. Command: `node tests/profile-sharing-browser-check.cjs` with Expo at localhost:8081.

## Boundaries
Always reuse the public profile viewer and established modal behavior. No dependencies, schema, API contracts, privacy changes, or secrets. Record verification and any runtime limitations in `docs/handoffs/profile-sharing.md`.
