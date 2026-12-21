# Chat member profile navigation

Avatar and name in the group member list open that person's existing profile viewer using `person.profileId`. Include the current user's profile; exclude departed members as before. Keep role/removal actions separate from the profile target.

Plan: add focused navigation tests, wrap the member identity in an accessible Pressable, then verify modal and routed settings navigation. Modal mode closes before pushing the profile; routed settings retain back navigation. Reuse the direct-chat profile route and source convention. No API, permissions, dependencies or unrelated UI changes.

Files: `src/components/messaging/ChatDetailsModal.tsx`, `ChatSettingsScreen.tsx`, focused Node tests and browser verification. Routed settings hide while unfocused so their modal cannot cover the pushed profile, then restore on back navigation. Follow existing TypeScript/React Native styles. Verify with `node tests/chat-member-profile.test.cjs`, ESLint for the changed components and `node tests/chat-member-profile-browser-check.cjs` at localhost:8081.
