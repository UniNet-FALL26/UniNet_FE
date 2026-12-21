# Chat member profile navigation

- Group member avatar/name are a single accessible button in ChatDetailsModal, targeting `person.profileId` with the existing `/profile/view/[id]?source=community` convention. The current user is included; departed members remain excluded.
- Role/removal buttons remain sibling controls. Opening a profile closes locally presented chat details before navigation. Routed chat settings remain in history and hide while unfocused, preventing their desktop modal from covering the new profile; back restores the list.
- No API, authorization or dependency changes.

Verification: 3 focused Node tests pass (`node tests/chat-member-profile.test.cjs`). Browser fixture (`node tests/chat-member-profile-browser-check.cjs`) passes avatar/name/Enter navigation for self/other members, local modal dismissal, routed back navigation, desktop/mobile views, no member mutations and no page errors.

ESLint: ChatSettingsScreen passes; ChatDetailsModal retains two pre-existing errors (purity and set-state-in-effect) and one existing hook-dependency warning, confirmed against HEAD. Tests use fixture API responses; live backend data was not exercised. Changes are not deployed.
