# Unified friend search

- FriendsPanel has one field for names, optional @nicknames and shared profile links. Text queries use the existing `/friendships/people` endpoint; empty input restores the selected Friends/Invitations list. Search remains debounced with cancellation, pagination and existing request-generation guards.
- Results show nickname, mutual friends and relationship status; reuse FriendActions and route existing friends to messaging. Enter/Search on a valid pasted link opens the internal profile viewer. Invalid links stay inline and never open external sites.
- `friend-search.ts` accepts the production UniNet origin, current app origin and `uninet://profile/view/{guid}`. Names/nicknames are capped at the existing 100-character API limit; link entry allows 2048 characters. No new tab, dependency or API contract.
- BE: FriendshipService now matches names/nicknames without Vietnamese accents/case and ranks exact nicknames before existing friend/name ordering. Count and pagination remain in SQL. Existing student visibility and mutation permissions remain.
- Shared `UniNet.Application/Common/VietnameseSearch.cs` replaces the project-only pattern helper. Explicit upper/lower character classes avoid conflicting embedded regex options when Npgsql adds its own PostgreSQL flags. Project discovery uses the same helper.

## Verification
- FE parser and friendship-service unit checks: 6 passed.
- Browser fixture: name/nickname discovery, same-name results, relationships, sending a request, correct messaging target, clear/tab restoration, retry, invalid links, Enter/button profile navigation; layouts checked at 320/768/1440 with no page errors. Screenshots: `dist/friend-search/`.
- BE checks: 35 passed, including friendship/project search regression checks on SQLite and `VietnameseSearchPostgresTests` against an isolated temporary PostgreSQL 18 instance. The temporary server was stopped afterward. PostgreSQL coverage uses `UNINET_TEST_POSTGRES` and exercises real regex matching with Npgsql-style flags.
- TypeScript reports only the existing `opportunities.tsx` errors. FriendsPanel retains its existing `set-state-in-effect` lint error, confirmed against HEAD; the new parser has no lint findings.
- Browser API/OS data is mocked. Production deployment is unchanged. Deploy both FE and BE to activate the complete feature; no schema migration is required.
