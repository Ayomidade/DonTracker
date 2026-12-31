# DonReach Fix and Completion Plan

This plan turns the project review into a sequenced set of fixes. It complements [`PLAN.md`](./PLAN.md), which remains the product and feature source of truth. Release preparation is tracked separately in [`release-checklist.md`](./release-checklist.md).

## Goals

- Keep sharing, SOS, and background tracking state consistent across circles and app lifecycle events.
- Make notification controls reflect actual delivery behavior.
- Finish the highest-value incomplete user flows without expanding the MVP into chat or trip history.
- Verify privacy-sensitive behavior on real devices before release.

## Phase 1: Correct background tracking and sharing state

### 1.1 Handle background permission explicitly

- Check foreground and background permission status before starting background updates.
- Request background permission only after the user enables background sharing, with a clear explanation at that point.
- If permission is denied or unavailable, keep foreground sharing usable and tell the user that background updates require permission.
- Handle platform/API errors from starting the task without reporting sharing as fully active on the device.

**Done when:** foreground sharing works without background permission; background sharing starts only after permission is granted; denial produces a useful message and does not leave UI and server state misleadingly different.

### 1.2 Reconcile tracking across all circles and active SOS

- Replace direct start/stop decisions tied to one circle with one reconciliation function.
- The function should query current circle sharing and active SOS state, then keep the background task active if any circle is actively sharing or an SOS is active.
- Call reconciliation after share, pause, expiry, SOS creation/resolution, login/session restoration, and circle membership changes.
- Keep timed expiry handling consistent with server state and clear stale UI state after an expiry event.

**Done when:** pausing or expiring one circle does not stop tracking needed by another; resolving SOS stops tracking only when no circle still shares; server and app agree after expiry and restart.

### 1.3 Tighten location handling and account cleanup

- Confirm that paused location submissions cannot trigger place alerts or emit a location to a circle except for the user’s active SOS circle.
- Decide and document whether the latest private location is retained while sharing is paused; implement the selected retention rule.
- Define cascade behavior when deleting a circle or account, including places and circle alerts, while preserving records that must remain for other members.
- Ensure removal and deletion clear relevant active socket memberships and tracking state.

**Done when:** tests and a two-device check show no location or place-alert leak while paused; account/circle deletion leaves no unintended orphan records or access.

## Phase 2: Make notification preferences effective

### 2.1 Store preferences on the server

- Add user-level preferences for place and join notifications, with explicit defaults.
- Add authenticated API support to read and update them.
- Hydrate the settings screen from server state instead of treating local SecureStore values as authoritative.

### 2.2 Enforce preferences in delivery paths

- Apply preferences to join and place push notifications on the server.
- Define and preserve SOS delivery as an urgent category that cannot be muted in-app, per the product plan.
- Keep OS-level notification permission status distinct from in-app category preferences and explain when system permission blocks delivery.

**Done when:** preference changes persist across devices and sign-in; disabled categories produce no push; SOS still reaches eligible circle members; settings accurately display device permission state.

## Phase 3: Complete essential product flows

### 3.1 Circle map and member details

- Show all circle members and their sharing/last-seen state, including members with sharing paused or no known location.
- Add member detail actions for phone call when a number exists and directions when a current location exists.
- Add a useful offline and stale-location state without implying that an old location is live.

**Done when:** a member can distinguish active, paused, stale, and unavailable locations and access the planned call/directions actions where possible.

### 3.2 Saved places

- Replace the bare coordinate-only add/edit interaction with a usable map pin flow and clear radius/arrival/departure controls.
- Add confirmation for deletion and clear search/map failure states.
- Ensure place changes are restricted to authorized circle admins and the UI reflects that restriction.

**Done when:** an admin can create, move, edit, and delete a place; a member can see applicable places; validation and failure states are understandable.

### 3.3 Profile photo and profile completeness

- Use HTTPS avatar URLs for the MVP. Defer direct upload until the image-hosting account and configuration exist.
- Validate avatar URLs and do not persist temporary/local device paths.
- Ensure profile and member views show a stable fallback when no image is available.

**Done when:** users can set/change/remove an avatar URL, and other members see the updated photo or a stable fallback.

### 3.4 Onboarding and release-facing screens

- Confirm onboarding is shown once and can be skipped, and that location explanation appears at the permission point.
- Complete empty, loading, error, offline, and permission-denied states required by the product plan.
- Keep SOS copy explicit that it does not contact emergency services.

**Done when:** first-run and returning-user flows are coherent and each primary data screen has the required states.

## Phase 4: Security, operational, and data checks

- Add a rate limit to invite-code renewal and review limits on all sensitive endpoints.
- Review push-token validation, invalid-token cleanup, and notification failure handling.
- Review circle deletion and account deletion as data lifecycle operations, including active sockets and background tasks.
- Review CORS and Socket.IO origin policy for the intended deployment environment.
- Confirm logs do not include access tokens, OTPs, or precise location payloads unnecessarily.

**Done when:** endpoint and data-lifecycle behavior is documented, abuse controls cover auth/code/invite operations, and production origin configuration is explicit.

## Phase 5: Verification and release readiness

Run verification only after the fixes above land:

1. Server integration coverage for sharing permission, multi-circle tracking decisions, timed expiry, notification preferences, SOS override, and deletion cleanup.
2. Mobile typecheck/lint and Android export/build checks using the repository’s Expo guidance.
3. Two-device Android checks for invite/join, live updates, pause/resume, timed expiry, place arrival/departure, push preferences, SOS and resolution.
4. Real-device permission checks for foreground-only, background-granted, background-denied, revoked permission, offline, and battery saver behavior.
5. Screen-size and accessibility checks for safe areas, touch targets, keyboard visibility, and status clarity.
6. Complete [`release-checklist.md`](./release-checklist.md), including privacy policy review/publication, data-safety declarations, credentials, and production configuration.

**Done when:** all critical scenarios pass on supported Android devices, release documentation is complete, and remaining platform limitations are recorded before store submission.

## Suggested execution order

1. Phase 1.1 and 1.2: tracking and permission correctness.
2. Phase 1.3 and Phase 4: privacy/data lifecycle and endpoint hardening.
3. Phase 2: notification preferences end to end.
4. Phase 3: member, places, profile, and onboarding completion.
5. Phase 5: verification and release readiness.

For each item, update this plan’s status only after its done condition is demonstrated. Do not treat a passing API test alone as proof of background-location behavior; that requires a development build and device checks.

## Execution status

- **Phase 1 implementation:** Changes are in place. Mobile TypeScript check, ESLint, server JavaScript syntax check, and `git diff --check` pass.
- **Phase 1 verification:** Blocked. The integration suite cannot start MongoDB Memory Server in this restricted environment (`listen EPERM` on `127.0.0.1`; earlier host attempts also found MongoDB 8.3 `SIGILL` without AVX and MongoDB 4.4 `SIGBUS`). The two-device background permission and expiry checks also remain unrun.
- **Phase 2 implementation:** Server-backed place/join preferences, delivery filtering, SOS override, and device permission status are implemented. Mobile TypeScript check, ESLint (0 errors, 13 existing warnings), server JavaScript syntax check, and `git diff --check` pass. Integration behavior remains unverified until the test process can bind localhost.
- **Phase 2 verification:** Blocked by the same server integration environment limitation. The new test covers persistence and place/join filtering plus SOS delivery, but the suite failed during MongoDB Memory Server startup before tests ran.
- **Phase 3 implementation:** Circle members now show live, paused, waiting, and stale states, with call/directions where data exists. Saved-place controls support admin-only edit/create/delete, arrival/departure toggles, confirmation, map pin placement, and coordinate fallback when maps are unavailable. Avatar URLs are HTTPS-only and profile/member views have an initial fallback. Onboarding already persists its once-only state and remains skippable; the location explanation precedes the permission request.
- **Phase 3 verification:** Mobile typecheck, ESLint (0 errors; 13 warnings), server JavaScript syntax check, and `git diff --check` pass. No device UI checks were run. Expo CLI docs search could not run because npm registry DNS returned `EAI_AGAIN`.
- **Phase 4 implementation:** Added route-specific limits for circle creation, invite renewal/join, membership changes, account deletion, push token changes, and SOS creation. Push tokens are strictly validated, push batches are capped at 100, temporary service failures retry with backoff, and `DeviceNotRegistered` tokens are removed from tickets and delayed receipts. CORS and Socket.IO use exact configured origins; proxy trust is explicit. Leaving/removing a member resolves their active SOS and clears their circle presence; the mobile client refreshes tracking after removal.
- **Phase 4 verification:** Server JavaScript syntax check and `git diff --check` pass. Expo push network responses, receipt polling, rate-limit behavior, and deletion events remain unverified by integration tests because the server test process cannot bind localhost in this environment.
- **Phase 5 verification:** Mobile TypeScript check, ESLint (0 errors; 13 warnings), server JavaScript syntax check, and `git diff --check` pass. With localhost permission enabled, the integration suite starts but MongoDB Memory Server 8.3 exits with `SIGILL` on this CPU without AVX, so all 12 tests are skipped. Android export reached “Starting Metro Bundler” but produced no bundle after more than a minute and was stopped. No `adb`/emulator is available, so two-device, permission, screen-size, accessibility, and real-device background checks remain unrun. Expo CLI setup/docs search remains unavailable because npm registry DNS returned `EAI_AGAIN`.
- **Release status:** Phase 5 is incomplete. The MongoDB tests need a compatible host; Android export and device checks need a working Expo/Android environment. The release checklist still requires project credentials, privacy publication, store declarations, and production configuration.
