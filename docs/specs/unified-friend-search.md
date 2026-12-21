# Unified friend search

## Acceptance
One search field at the top of Friends supports name/nickname discovery and UniNet profile links. Empty input restores the selected Friends/Invitations list. Text searches all eligible students, displays same-name matches with nickname and relationship, supports accents/case and prioritizes exact nicknames. Enter or Search opens a pasted valid profile link; malformed/foreign links show inline errors and never navigate externally. Existing friend controls and pagination remain.

## Plan and boundaries
1. Test and implement a pure input parser in `src/utils/friend-search.ts`: permit the production UniNet origin, current app origin and configured `uninet://profile/view/{guid}` scheme; extract only a valid profile ID. Bound text to the existing API limit of 100 characters; accept optional @nickname.
2. Reuse the Vietnamese search pattern already used for project discovery as a shared Application helper. Apply it before database count/pagination to friendship name/nickname filtering, with exact nickname ranking. Preserve active-student visibility, self exclusion and friendship scope/permissions.
3. Update FriendsPanel with one responsive search field, submit action, public-profile navigation and clear loading/empty/error states. Keep abort/generation protection and existing FriendActions; show connection status plus nickname in discovery.
4. Verify pure parser tests, database search regression tests, browser fixtures at localhost:8081 (text/link/clear/navigation/mobile/desktop). Update handoff.

Stack: existing Expo Router/React Native/TypeScript and EF Core, PostgreSQL + SQLite tests. Commands: `node tests/friend-search.test.cjs`; `dotnet test UniNet.Tests/UniNet.Tests.csproj --no-restore -m:1 --disable-build-servers --filter FullyQualifiedName~FriendshipTests`; `node tests/friend-search-browser-check.cjs`; lint changed FE files and run `npx tsc --noEmit`.

No new dependencies, schema, auth, remote deployment, commits or unrelated edits. Preserve the uncommitted group-member “(bạn)” change.
