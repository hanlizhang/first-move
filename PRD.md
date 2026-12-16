# First Move — MVP Product Requirements

## Web release — 2026-12-15

The public site lives at `/`. Keep the existing Web App at `/app` on the same origin with its guest workspace, optional sign-in, sync and PWA identity. The public site describes only supported cross-device features. The iPhone app is currently free to download. This supersedes the historical download price in the release notes below. Previous purchases and refund support remain covered.

## Approved iOS 1.0 release override — 2026-10-13

The App Store application is **USD $2.99 paid upfront, once**. App Store purchase/download authorization happens before installation. All included functionality is available after installation without an additional purchase. iOS 1.0 contains no In-App Purchases, subscriptions, First Move Pro tier, RevenueCat client, receipt validation, purchase/restore controls, or user-facing AI. Do not implement a $2.99 non-consumable IAP or receipt gate.

Keep First Moves, Today, Focus, Cat, the current points/inventory/rewards and Cat interactions, Guest Mode, optional Supabase account/cloud sync, Start fresh, account deletion, and Privacy/Terms/Support links. Keep the existing manual day planner and its review/save/Focus handoff. Remove live Plan my day, AI access/quota UI and refresh, toothbrush verification, and the AI-only photo modules/permissions. Make Smaller AI was not implemented on Mobile and is not included. Historical Morning records and rewards remain compatible; no replacement Morning check or reward is introduced.

This release overrides the older Free/Pro, AI, toothbrush, and subscription rollout requirements below **for Mobile only**. Web Sync v1 and Web/server features remain unchanged. Legacy server-side RevenueCat cleanup remains required by the existing account-deletion workflow; Mobile no longer identifies an account to RevenueCat. No deletion migration change is required. Hearts/Bond, companionship changes, and new features are excluded.

Identity stays `First Move: Start Small`, `app.firstmove.mobile`, `firstmove`, version `1.0.0`, iPhone-only, with the current icon and `https://firstmovestartsmall.com`. Build 2 is prepared locally. Legal sources were revised locally on 2026-10-14; privacy classifications were approved on 2026-10-16; publication remains pending. See the [current privacy/publication checklist](docs/release/app-store-privacy-checklist.md) and [historical implementation audit](docs/release/ios-1.0-paid-upfront-audit.md). App Store pricing is configured manually outside this repository.

## Approved Mobile sounds — 2026-11-29

Add optional, bundled cat sounds only within `/mobile`: one short meow when an existing full-screen celebration or milestone is presented, and a quiet looping purr while a Focus Countdown or Stopwatch is actively running. Both switches start off and persist per device, separately from guest/account workspaces. Purring offers a small volume choice. Compact reward toasts and ordinary alerts remain silent.

Respect iOS silent mode and mix with other audio. Stop on pause, stop, cancellation, countdown expiry, workspace unavailability, or leaving the foreground (including lock). Resume purring on foreground return only if the current session is still eligible; never replay old celebration sounds. Do not record, request microphone access, add background audio, or change Focus/reward logic, auth/sync contracts, RevenueCat, or Supabase. Audio failures cannot block normal App use.

The user approved an isolated GitHub branch/PR, verification of the existing App Store version/build, and a new native iOS production build uploaded to TestFlight. Confirm the version before updating it. Stop for required account login or authorization; do not submit App Review or publish. Pricing/free release, Hearts/Bond, AI, China infrastructure, and Web marketing deployment remain separate decisions. See [sound implementation and device acceptance](docs/MOBILE_AUDIO_V1.md).

## Product premise

First Move is a gentle cross-platform product for Web and native Mobile, built for a specific moment: the user is trapped in passive scrolling or inactivity and has difficulty switching into an intentional state, even when the current behavior is causing distress.

The app helps the user notice the moment, choose a direction, take one very small action, and reassess without shame. It is inspired by behavioral activation and intentional-use design, but it is not medical treatment. It does not diagnose a condition or claim to stimulate, repair, or otherwise change the prefrontal cortex.

## Goals

- Make help reachable while the user is stuck, with minimal reading and decision load.
- Turn vague intention into one concrete, very small First Move and a bounded session.
- Treat intentional rest and entertainment as valid choices rather than failures.
- Provide a useful local experience without an account, network, or AI.
- Reinforce effort gently through visible progress and virtual-cat rewards.

## Non-goals

No social features, advertising, consumable real-money purchases, system alarms, app/site blocking, medical treatment, diagnosis, crisis intervention, or claims about repairing or stimulating the brain. Daily Reflection is private journaling, not clinical assessment; there is no AI sentiment analysis or mental-health diagnosis. Mainland China is not part of the initial production launch.

## Core loop

1. Notice or declare being stuck.
2. Choose an intentional direction.
3. Receive or manually choose one very small First Move.
4. Complete a bounded assisted session or a normal Focus Countdown/Stopwatch session.
5. Choose whether to continue, rest, use entertainment intentionally, or finish.
6. Receive gentle progress feedback and cat rewards.
7. Reflect briefly on what helped.

Stopping, changing direction, or not completing a session never produces punishment. The app offers a smaller next step or a neutral exit.

## Entry points

### Morning Start

1. Capture or select a toothbrush photo and explicitly verify it.
2. On the first successful check that day, feed the cat, award points, and record the activity.
3. Choose an intentional direction and begin a First Move.

The toothbrush check is fixed and non-editable. Images are compressed locally, discarded after confirmation or cancellation, and never used for dental diagnosis. Mock verification is the default and sends nothing externally; when live vision is explicitly enabled by the deployer, a photo is sent to OpenAI only after the user clicks Verify photo. If camera/file access is unavailable, provide a clearly labeled manual fallback.

### I'm Stuck

- Keep an “I'm Stuck” action visible and available at any time, without requiring Morning Start or any previous setup.
- Let the user optionally identify the current state:
  - scrolling and unable to stop
  - in bed and unable to get up
  - knows what to do but cannot start
  - overwhelmed by a large task
  - needs intentional rest
  - unsure what is needed
- Do not require the user to explain or justify the state. “Unsure” must lead directly to useful choices.

## Intentional directions

Use exactly five directions across First Moves, tasks, habits, and AI proposals:

- Work & Study
- Daily Life
- Exercise & Movement
- Intentional Entertainment
- Rest

Each direction uses neutral language and can be changed before or after a session.

## First Move system

### Local templates

- Bundle a non-AI library of very small First Move templates indexed by stuck state, direction, and suitable duration.
- Examples include opening one document, putting both feet on the floor, placing one item away, stretching beside the bed, choosing one video intentionally, or setting up a rest space.
- Present one suggestion with controls to choose another, make a manual First Move, or shorten the duration.
- Keep templates editable in wording before starting and fully available offline.
- Avoid promises of outcomes; templates should describe observable actions that can begin immediately.

### Optional AI adaptation

- Let the user explicitly request “Make It Smaller” or adapt a First Move using only text they choose to submit.
- Return one concise, concrete proposal with a valid direction and bounded duration; never start or apply it automatically.
- Local templates and manual entry provide the complete fallback when AI is unavailable or declined.
- Live AI uses `gpt-5.6-luna` through a trusted server, short structured outputs, and no automatic retries. Availability depends on account quota and supported launch region.

## Bounded sessions and return choice

### Focus

- Normal Focus on both Web and Mobile supports standalone Countdown with 2, 5, 10, 25, or 50 minute presets, a validated custom duration, and standalone Stopwatch.
- Each normal Focus session accepts an optional activity title, one of the five directions, and an optional eligible Task or Habit link; no linked item is valid.
- Assisted Focus remains `I'm Stuck → pending First Move → Focus`.
- Assisted and standalone paths reuse the same `ActivitySession` semantics.
- Use timestamp-based timing so tab throttling and reload recovery do not corrupt remaining time.

### Focus link eligibility

- For new Focus sessions, only never-completed active Tasks are selectable; any Task with one or more completion-history dates is completed and is not selectable, including on later local dates. Deleted Tasks are not selectable.
- Active Habits that have not been checked for the current local date are selectable; Habits already checked today are not.
- Habits must also be scheduled for the current local date. Deleted, inactive, unscheduled-today, or checked-today Habits are not selectable.
- Historical `ActivitySession` relationships remain valid after a linked Task is completed or deleted, or a linked Habit is checked or deleted.

### Session lifecycle

- Completed and intentionally stopped Sessions persist automatically.
- A second `Save session` action is not required; `Edit details` is optional review.
- Cancellation removes the open Session and does not create a completed or stopped result.
- Completing or intentionally stopping the linked First Move clears only its active pending state while the Session retains the historical Intent relationship; cancelling the Session keeps the pending First Move ready.

### Cross-device running timer boundary

- Do not promise realtime cross-device timer takeover.
- A running timer is owned by the device that started it. Persisted Session state converges through normal sync.

- “I'm Stuck” remains the prominent assisted-start path. It creates one pending `ActivityIntent` shown as its own optional prefilled First Move card; Quick Countdown and Stopwatch remain independently available, and ordinary standalone Focus never creates a placeholder or fake intent.
- At completion or early stop, present neutral choices: continue, rest, intentional entertainment, or finish.
- Use an in-page visual completion state and optional sound/vibration where supported; do not promise system alarms.

### Intentional Entertainment

- The dedicated Intentional Entertainment flow supports only a bounded 5 or 10 minute session in the MVP.
- Normal standalone Focus keeps its 2/5/10/25/50-minute Countdown presets, validated custom duration, and Stopwatch when Intentional Entertainment is selected as the direction.
- Ask the user to name or choose the intended activity before starting.
- When time ends, offer the same neutral return choice: continue intentionally, choose another direction, rest, or finish.
- Using entertainment intentionally is a valid direction and is never labeled as failure, relapse, or lost progress.

## Supporting features

### Manual tasks and habits

- Create, edit, delete, reorder, categorize, and complete manual tasks.
- Tasks are one-shot items: `completedOn.length === 0` is active and `completedOn.length > 0` is completed. Once completed, a Task never becomes active merely because the local date changes.
- Keep completed Tasks and every existing `completedOn` date for history and historical Session/Intent relationships. Do not collapse or rewrite legacy Tasks that contain multiple completion dates.
- Permit only a same-local-date undo of a Task completion as a safe correction where persistence supports it. Do not expose ordinary cross-day reopen or repeat behavior.
- Create lightweight habits scheduled daily or on selected weekdays.
- Allow a task or habit to become the source of a smaller First Move without changing the original item.
- Award the configured Task reward once for its one-shot completion, without duplicating it after same-day undo/re-complete. Habit rewards remain once per eligible completion per local day.

### Today Task visibility

- Show never-completed active Tasks as today's unfinished items.
- A Task completed on the current local date may remain visible as completed for today's progress and same-day correction.
- A Task completed before the current local date must not appear as today's unfinished item. Habits retain their current schedule and local-date check-in behavior.

### Optional AI task organization

- Let the user explicitly submit a daily text brain dump for optional GPT-5.6 organization.
- Propose reviewable tasks with titles, one of the five directions, order, and optional session duration.
- Never apply proposals automatically. Manual task entry and organization remain complete alternatives.
- Exclude reflections, toothbrush images, history, habits, cat state, and unrelated local data from AI requests.
- Offer Plan my day after Morning Start and inside Today. Submit only an explicitly entered brain dump (maximum 2,000 characters), return one First Move plus up to three priority and three optional tasks, and require editable confirmation before saving.
- Confirming a reviewed plan makes its reviewed First Move the one current executable pending Intent, with the reviewed first step, direction, and duration. Any older pending Intent is superseded through the existing cancelled/tombstone sync lifecycle; completed/consumed Intent and Session relationships remain historical and Focus can immediately use the replacement.
- Keep mock planning as the safe default. Live planning uses one non-retried Responses API request only after the user clicks Organize with AI; local manual planning and ordinary task creation remain available at all times.
- Pro permits one AI daily-plan request per local day. A Free account may use one of its five lifetime introductory AI actions.

### Rewards and activity timeline

- Store a local points ledger with fixed, idempotent rewards for meaningful actions.
- Award completed sessions 0.1 point per actual tracked minute and intentionally stopped sessions 30% of that rate. Sessions under 60 seconds earn no points; round session rewards to one decimal place.
- Show a chronological Today timeline for Morning Start, First Moves, bounded sessions, tasks, habits, reflection, and relevant cat/store activity.
- Record readable labels, local timestamps, event types, and point changes where applicable.
- Give feedback for showing up and choosing intentionally, not for maintaining a perfect streak.

### Virtual cat

- Provide a forgiving Cat Store with a compact reward shelf for Food, Treats, Toys, Furniture, and Tricks, plus a small global kitten companion that gives transient, non-punitive feedback without changing rewards.
- Use a compact original local pixel kitten with coherent full-body sitting, two-frame walking, sleeping, eating, playing, and happy poses on one floor baseline. Wait five minutes before the first automatic idle action, then 5–10 randomized minutes between brief walk, sleep, or blink actions; reduced motion disables automatic changes and walking translation.
- Let users spend points, manage inventory, feed and play with the cat, trigger simple tricks, and select one owned furnishing to appear in the room. Free-form furniture placement remains deferred.
- Use a gradual Cat v1 purchase-unlock path: kitten milk on active day 1; yarn ball on day 3; teaser wand on day 7; toy mouse on day 14; wet kitten food and scratching post on day 21; kibble on day 35; soft/freeze-dried treats, high-five, and cat bed on day 50; window perch on day 70; cat tree on day 75; then paw shake, outdoor garden, and butterfly at the day-100 adventure milestone.
- The approved Cat v1 catalog keeps stable existing IDs and adds only `wet-kitten-food`, `freeze-dried-treat`, `toy-mouse`, `scratching-post`, and `cat-tree`. `cat-bed` and `window-cushion` retain their existing IDs and become active Furniture items; `window-cushion` is displayed as Window perch. Fish, shrimp, cat grass, a catnip toy, and additional cosmetic food variants are deferred.
- Future ungranted day-21 milestones award exactly ten `wet-kitten-food` servings once. Previously granted day-21 milestones and their historical `cat-food` inventory/events remain unchanged; there is no conversion, deletion, duplicate grant, or backfill. Day-50 and day-100 grants remain unchanged.
- Give milk, wet food, kibble, soft and freeze-dried treats, yarn, toy mouse, wand play, scratching, furniture rest/perching, high-five, paw shake, and butterfly/garden exploration distinct interaction expectations. Food remains consumable; toys, furniture, tricks, scenes, and milestone interactions are durable.
- Morning Start feeds the cat once per day without spending points.
- Missed days, cancelled sessions, and incomplete actions never harm the cat or remove points, inventory, milestones, or progress.
- Welcome returning users with gentle, non-judgmental messages.
- Count each local date once when it contains a completed task, habit check-in, session of at least one minute, Morning Check, or Daily Reflection. Track first use, last activity, journey day, total active days, and a gentle current streak without reducing lifetime progress after absences.
- Label the symbolic growth chapters New kitten before day 21, Beginning weaning from day 21, Playful kitten from day 28, Curious kitten from day 35, Cozy companion from day 50, and Adventure milestone from day 100. These narrative chapters are separate from individual store unlock days. Retain idempotent milestone records at 21, 50, and 100 active days; missing calendar days never reverse a chapter.
- Keep the existing core cat experience Free. Pro may add premium cat content without removing, degrading, or confiscating Free or previously earned core items.

#### Designed future Cat engagement — deferred

- **Coin presentation:** user-facing points may later be labeled `Coins` and use one shared cross-platform icon on Web and Mobile. This is presentation-only: stored points, `reward_ledger.points_tenths`, reward values, RPC contracts, and economy semantics remain unchanged.
- **Active Days:** keep the existing Active Day system unchanged as the sole Cat growth and milestone day counter. Future heart mechanics do not replace, duplicate, or redefine Active Days.
- **Today's Hearts:** every local date starts at `♡♡♡`. A qualifying direct Cat interaction earns `+1` heart, including feeding, playing, tricks, and other meaningful direct interactions, up to three earned hearts per local date. After the third heart, every Cat interaction remains fully available but earns no additional heart that day. Hearts are never lost, missed days have no penalty, and no streak is required.
- **Total Hearts / Bond:** every earned daily heart contributes to one cumulative lifetime total representing companionship or bond, displayed conceptually like `Together · 128 ♥`. Total Hearts never decrease. There is no separate Care Day counter and no numbered Bond Level system.
- **Little Finds:** quirky collectible gifts such as a leaf, feather, pom-pom, tiny plush mouse, pebble, ribbon, acorn, shell, mysterious sock, or paperclip remain deferred. They have no point value and cannot be sold. Later eligibility may use Active Day milestones, cumulative Total Hearts, or bounded daily-heart activity. Authenticated selection must later be deterministic, idempotent, and server-authoritative rather than retryable client randomness; Finds never punish absence or require daily login.
- **Celebrations:** deferred celebration UI may distinguish a compact Coin gain, a larger `Active Day +1` moment, a daily `Heart +1` moment, a full Cat milestone unlock, and a Little Find reveal. Simultaneous rewards use one ordered or combined celebration queue rather than stacked blocking full-screen modals.
- Today's Hearts, Total Hearts / Bond, Little Finds, and celebration persistence, selection, schema, and UI remain designed only. Cat v1B does not implement any Hearts, Little Finds, or celebration code or database schema.

### Daily Reflection

- Offer a short, optional reflection after a session or from Today:
  - one thing I did today
  - what felt difficult
  - one small next step
  - optional mood 1–5, energy 1–5, and free text
- Save at most one editable reflection per local day, with every field optional.
- Award 2 local points on the first save for a date; edits and deletion followed by recreation never award that date again.
- Keep reflections on-device in guest mode and under private per-user access controls when the user enables cloud sync. Keep them outside all AI requests. Never score, diagnose, infer sentiment, or produce mental-health conclusions.

## Navigation and experience

- Make “I'm Stuck” the most prominent action throughout the responsive app.
- Morning contains Morning Start and its toothbrush check.
- Today contains the stuck entry, tasks, scheduled habits, reflection, points, and activity timeline.
- Focus/session UI keeps Quick Countdown and Stopwatch available beside an optional pending First Move card, then provides the shared timer, saved result, optional details edit, and neutral return choice.
- Cat Store contains status, room, store, inventory, tricks, and milestones; the global companion links there from every other main view.
- Minimize required typing and show one decision at a time during the stuck flow.
- Use large touch targets, semantic controls, keyboard support, visible focus, reduced-motion support, sufficient contrast, and non-color status cues.

## Local data and privacy

- Use a versioned, validated local schema with migrations, safe defaults, local-day rollover, and an explicit reset path.
- Persist tasks, habits, templates/preferences, stuck-flow choices, session state, points, timeline, reflections, cat state, inventory, and milestones.
- Do not persist toothbrush images. Send one only for an explicit live verification action when live vision is configured; mock mode remains entirely local and makes no paid request.
- Explain the platform-specific local-storage boundary: clearing browser site data can remove unsynced Web progress, while Mobile local progress lives in app/device-local storage and can be removed when that storage is cleared. Consider export/import only after the core MVP works.
- Guest mode remains local and complete. Authenticated users may choose **Sync across devices** using email OTP and Supabase. On Web, first login offers Start fresh or Import local data and never automatically deletes local data. For iOS R1, Mobile offers explicit Start fresh for an empty account; it sends an empty payload, never imports Guest data, and leaves Import this device deferred.
- Cloud setup and the continuous-sync MVP are development-gated by `NEXT_PUBLIC_CLOUD_SETUP_ENABLED`. After verified hydration activates cloud mode, Supabase is canonical, localStorage is an immediate cache, failed writes remain in a small durable retry queue, and the UI says Synced only after a successful cloud operation.
- Cross-device sync is included in Free and Pro. Mini Journal is private user data protected by per-user access controls and excluded from AI requests and telemetry payloads.
- RevenueCat is authoritative for the `pro` entitlement, using the Supabase Auth UUID as RevenueCat App User ID. Clients cannot authorize paid AI calls.
- OpenAI keys and other secret credentials remain server-side. Toothbrush photos are never persisted.
- Permanent account deletion requires recent interactive authentication, explicit confirmation, a trusted server workflow, and a pending-deletion write gate. RevenueCat deletion must be accepted or already absent before Supabase Auth deletion; it does not cancel Apple billing. After the server durably accepts a deletion request, the client stops that account's work and clears only its local cache, queue, RevenueCat identity, and secure session without removing Guest or other-account data.

### Web Sync v1 implementation status

Web Sync v1 is implemented behind `NEXT_PUBLIC_CLOUD_SETUP_ENABLED`. Email magic-link authentication, immutable guest backup, Import this device, Start fresh, Use cloud progress, canonical startup/focus/manual hydration, authenticated continuous writes, soft deletion, a durable local retry queue, and server-authoritative economic commands are present. Its runtime migrations through `20260731180000_continuous_cloud_sync.sql` are recorded as remotely applied. Phase B2 setup/import/hydration and two-browser task creation, task update, and habit convergence are manually verified. Start fresh with a second empty account, offline edit/retry convergence, and a remote user-A/user-B isolation smoke test remain pending; automated coverage exists for these boundaries, including database RLS isolation.

Account deletion uses the server-controlled `account_deletion_requests` outbox, recent-auth/exact-confirmation initiation, database write gates for all 23 owner-scoped tables plus the service-role AI reservation path, a trusted worker, authenticated Mobile Settings UI, and a protected target-free retry worker. Initiation verifies the current Supabase bearer, derives only its UUID, requires a timestamped `magiclink`, `otp`, or `email/signup` AMR event no more than five minutes old, ignores token refresh/`iat`, and requires the exact confirmation `DELETE MY ACCOUNT`. One per-user advisory lock serializes initiation with guarded writes. A RevenueCat v1 DELETE response of 200 (accepted/queued) or 404 (already absent) satisfies that provider step; neither subscriber GET nor repeated DELETE polling is used to prove asynchronous physical completion. A read-only Storage ownership preflight precedes supported Supabase admin Auth deletion. Accepted Mobile requests stop sync and clear only the deleted UUID's local workspace/cache/queue/Morning state, RevenueCat identity, and secure session; Guest and other accounts remain. Startup and every sync dispatch live-validate Auth before RevenueCat identification or queued writes. The complete production flow has passed disposable-account acceptance.

The v1 runtime sends complete validated schema-v8 workspace snapshots through an idempotent authenticated RPC. Supabase is authoritative after activation, while localStorage remains the immediate UI cache and durable small retry queue. This is deliberately smaller than the designed normalized IndexedDB outbox/change-cursor architecture, realtime, and long-offline conflict recovery, which remain deferred.

This is a frozen Web Sync v1 MVP checkpoint with documented pending smoke tests, not a claim of production-perfect or fully QA-complete synchronization. The remaining Web manual checks do not block the current Mobile v1 implementation.

Mobile now reuses that frozen contract for initialized accounts and explicitly initializes an empty account with the existing `initialize_cloud_workspace_v2` Start fresh semantics. Web and Mobile restore the same Supabase Auth UUID; Mobile sends only `{}` for Start fresh, validates the returned canonical schema-v8 workspace, and then activates that UUID's existing sync runtime. Guest Mode stays local-only and is never read, uploaded, merged, or erased by Start fresh; Import this device remains deferred. Authenticated Task/Habit/ActivityIntent/ActivitySession mutations enter an ordered durable AsyncStorage queue before dispatch, pending writes flush before reads, and validated canonical responses remain authoritative. Running timers remain device-owned rather than realtime-synchronized. No SQL, RPC, RLS, Auth, reward-authority, or frozen Web Sync v1 behavior changed; manual Mobile↔Web/offline/restart/account-switch acceptance remains a release gate.

## Historical Free and Pro design — superseded for iOS 1.0

The previous, now superseded iOS proposal used two single-seat auto-renewable products: `app.firstmove.mobile.pro.monthly` at $4.99 in the US storefront and `app.firstmove.mobile.pro.annual` at $39.99 in the US storefront. Both map to the existing RevenueCat `pro` entitlement. App Store storefront localization remains authoritative for the price displayed at purchase time.

| Capability | Free | Pro |
| --- | --- | --- |
| Core non-AI productivity | Included | Included |
| Manual daily planning and local First Move templates | Included | Included |
| Tasks, habits, timers, Mini Journal, core cat, and cross-device sync | Included | Included |
| Introductory AI | Authenticated Free: 5 lifetime actions per account. Guest: no paid-provider AI; manual/local/mock fallback only. | Unused introductory credits remain if Pro later lapses |
| AI daily plan | Uses an introductory action | 1 per local day |
| AI toothbrush verification | Uses an introductory action | Up to 3 per local day |
| AI Make this smaller | Uses an introductory action | Up to 5 per local day |
| Advanced history | Not included | Included |
| Premium cat content | Not included | Included |

One AI action means one paid provider request dispatched by the server. Manual/local/mock fallbacks and requests rejected before provider dispatch do not consume quota. Guest has no paid-provider AI access. Authenticated Free receives exactly five lifetime actions shared across AI features. Pro limits remain 9 paid calls per local day across the documented feature quotas. AI Access R1 enforces authenticated Free/Pro quotas for the existing daily-plan and toothbrush routes; the Make this smaller 5/day contract is enforced by the shared reservation operation while its current UI remains deterministic/local.

Before paid OpenAI dispatch, AI Access R1 validates a Supabase bearer session, derives its UUID, verifies RevenueCat `pro` through the server REST API, derives the local date from the authoritative profile timezone and server time, and atomically reserves one idempotent usage event. Client counters, user IDs, dates, and entitlement claims are not trusted. Production supported-region allowlisting and server abuse/rate limits remain later TASK-11 work.

Web Settings reads presentation-safe Free/Pro and remaining-quota status from a separate authenticated server path that never reserves usage or authorizes dispatch. Web Plan my day and toothbrush AI UI are implemented; Mobile Test Store purchase/restore is implemented, but Web Billing and Mobile AI UI are not. AI quota migration `20260915120000_ai_access_r1.sql` is remotely applied; production deployment/configuration is not complete.

## Regional AI strategy

The first public iOS storefront markets are the United States, Canada, Switzerland, Australia, New Zealand, and Singapore. The United Kingdom and Japan are deferred beyond iOS 1.0. OpenAI-backed features are offered only where the trusted server's separately approved provider allowlist permits them; every market retains manual/local fallbacks, and Mainland China is excluded initially. A common trusted-server provider interface supports OpenAI (`gpt-5.6-luna`) for approved markets, manual/local behavior, and a possible future region-specific provider after legal, privacy, residency, safety, and quality review.

## Success criteria

- From any screen, a user can declare being stuck and begin a local-template or manual First Move without AI or Morning Start.
- Each listed stuck state reaches a valid direction, very small action, and bounded session with low decision load.
- After a session, the user can continue, rest, choose intentional entertainment, or finish without punitive language or lost rewards.
- The dedicated Intentional Entertainment flow runs for 5 or 10 minutes and ends in a neutral return choice; normal standalone Focus retains its ordinary duration rules when its direction is Intentional Entertainment.
- Morning Start verifies a toothbrush image locally, feeds the cat, and awards its daily reward exactly once.
- Tasks, habits, points, timeline, cat progress, reflection, and active-day milestones survive reload and local-day rollover.
- AI failure never blocks local templates, manual First Moves, manual tasks, or timing.
- The experience clearly states its behavioral inspiration and medical limitations.

## MVP decisions

- Guest mode is a complete local profile. Optional email-OTP accounts add Free cross-device sync.
- “I'm Stuck” works independently and is the primary product path; Morning Start is a complementary entry.
- Five fixed directions organize local templates, tasks, habits, and AI output.
- Assisted First Moves choose and display an intended duration from fixed 2, 5, 10, or 25 minute bounds. Normal Focus on Web and Mobile supports 2/5/10/25/50-minute Countdown presets, validated custom duration, and Stopwatch even when its direction is Intentional Entertainment; only the dedicated Intentional Entertainment flow is limited to 5/10 minutes.
- Effort receives gentle feedback, while missed days and failed or cancelled sessions receive no punishment.
- AI is optional and user-initiated; local templates and manual controls are always available.
- RevenueCat is authoritative for Pro; Supabase Auth UUID is its App User ID.
- Authenticated Free users receive 5 lifetime introductory AI actions. Guest has no live paid-provider AI access and retains manual/local/mock fallbacks. AI Access R1 enforces the authenticated quotas server-side; Pro product limits remain 1 plan, 3 toothbrush verifications, and 5 Make this smaller requests per local day.
- OpenAI-backed features launch only in supported international markets, use `gpt-5.6-luna` with short structured outputs and no automatic retries, and keep credentials server-side.
