# AGENTS.md

## Cursor Cloud specific instructions

### What this repo is
Single **Next.js 15 (App Router) + React 19 + TypeScript** web app ("暖暖 55+", a Traditional-Chinese
diet-tracking app for seniors). There is no separate backend service in this repo — the "backend" is
**Supabase** (Postgres + Auth + Storage) plus external AI providers (Google Gemini — mostly via the lk888 aggregator)
and Stripe. Capacitor/Android is only a packaging target and is not needed for web development.

### Standard commands (see `package.json` scripts and `.github/workflows/ci.yml`)
- Dev server: `npm run dev` → http://localhost:3000
- Tests: `npm test` (Vitest, `src/**/*.test.ts`)
- Type check: `npx tsc --noEmit` — **this is the "lint"**; there is no ESLint config/script. CI runs
  type check + tests + build.
- Build: `npm run build`. `next build` needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  and `NEXT_PUBLIC_APP_URL` present (CI passes dummy values); a build with no env can fail.

### Environment / secrets
- Copy `.env.example` → `.env.local` (gitignored). The dev server reads env **only at startup**, so
  **restart `npm run dev` after editing `.env.local`**.
- Full product features need real credentials (add them as Cursor Secrets if you have them):
  `GEMINI_API_KEY` (photo food analysis), `STRIPE_SECRET_KEY` (subscriptions),
  `LK888_API_KEY` (邁笙 lk888 aggregator: 出遊回憶影片 `minimax-h3`, and — when set — every Gemini call
  goes through its Gemini-compatible endpoint: food/prescription photos `gem-3.8-flash`, AI 建議
  `gem-3.5-flash-lite`; `GEMINI_PROVIDER=google` forces Google direct with `GEMINI_API_KEY`), and a real
  Supabase project. Provider/model selection lives in `resolveGeminiConfig` (`src/lib/ai/gemini.ts`). There is **no mock/offline fallback** for the AI routes — the camera
  ("拍照辨識") and voice flows return errors without valid keys.
- **API rate limit** (`src/middleware.ts`): covers `/api/*` by IP. Cron + Stripe webhook are skipped.
  Production should set `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN`; without them a
  process-local memory fallback is used (fine for `npm run dev`, not reliable across Vercel instances).
  Set `RATE_LIMIT_DISABLED=1` only for local tests that must bypass limits.
- **Photos go straight to Supabase, not through Vercel** (needs `supabase/add-user-uploads.sql`; saves Fast
  Origin Transfer): the browser uploads each photo once to the private bucket `user-uploads/{uid}/{uuid}.jpg`
  (`stagePhoto` / `photoPayload` / `stagePhotos` in `src/lib/direct-upload.ts`, cached per photo so follow-up
  questions and script→create reuse it). APIs (analyze-food, analyze-prescription, photo-ask, travel-video,
  travel-video/script, montage, montage/script) accept `photoPath(s)` and read with the service role
  (`readUserImage`, owner-prefix + magic-byte checks) or copy inside Supabase (`copyUserUpload`, montage). They still
  accept the old base64 fields: if the direct upload fails (SQL not run, network) the client falls back
  automatically. Clients may only INSERT into their own folder, at most 300 per day (`user_uploads_today()` in the
  policy, since direct uploads skip the API rate limiter); no client read/delete. The client re-uploads a cached
  photo after 6 h so it never sends a path the cleanup already removed. Cron
  `/api/cron/cleanup-uploads` (daily) deletes staged files older than a day via the `stale_user_uploads()` RPC.
  Meal/prescription photos kept in the diary still go browser→`meal-photos` as before (also not via Vercel).
  **Recordings too** (voice comments, 「我的聲音」): `audioPayload(blob)` uploads to the same bucket
  (`{uid}/{uuid}.webm|m4a|ogg…`, MediaRecorder `;codecs=` stripped by `audioUploadType`), APIs take `audioPath` and
  `takeUserAudio` downloads **and deletes it immediately** (the raw voice-clone sample is never kept).
- **Web Push + alert thresholds**: VAPID keys (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`);
  SQL `add-push-subscriptions.sql` + `add-alert-thresholds.sql`. Family enables push under 提醒通知;
  elder thresholds under 健康狀況. Cron `check-anomalies` emails and pushes.
- **每天早上天氣＋健康提醒** (needs `CWA_API_KEY` + VAPID + `supabase/add-daily-weather.sql`): the setting lives
  in `notification_settings.daily_weather = { on, county }` (no new settings column). The home card
  (`DailyWeatherCard`) asks for the county once — only when `GET /api/daily-weather` says it's available and the
  browser can receive push; choosing a county enables push on that device; 「不用了」 stores `on:false`.
  提醒通知 → 每天早上 toggles it / changes the county (county kept when off). Cron `/api/cron/daily-weather`
  (`0 23 * * *` = 07:00 Taipei; **Hobby crons fire somewhere within that hour**) fetches all counties in one CWA
  request (`countiesForecast`), and for each subscribed user claims `profiles.daily_weather_sent_on = today`
  before pushing, so reruns never double-send. Text: `buildDailyWeatherPush` (today's period + tonight's low) with
  one weather-based health tip (`weatherHealthTip`; `chronic_conditions` holds the 慢性病 page's English ids —
  `hypertension` + cold → 量血壓, `diabetes`/`prediabetes` + hot → 白開水, `kidney` + hot → never "多喝水"
  (fluid limits), …; Chinese words are matched too).
  Local test: `CWA_API_BASE` pointed at a fake F-C0032-001 server.
  **空氣品質** (optional `MOENV_API_KEY`, free from data.moenv.gov.tw): the same cron fetches 環境部 `aqx_p_432` (all
  stations, one request, `countiesAir`; a bad key answers 200 with plain text → treated as no data). `parseAqx` averages
  each county's stations (台→臺) and keeps the worst one. AQI ≤ 100 changes nothing; above that `airQualityTip` adds a
  mask / stay-indoors line (+「藥隨身帶」 for 氣喘／肺／心臟 words in `chronic_conditions`), the title gets
  「，空氣不太好」／「，空氣不好😷」 and the weather health tip is dropped (it may say 出去走走). No key or a failed fetch →
  the push is exactly the old weather-only one. Local test: `MOENV_API_BASE` (+ `CWA_API_BASE`) at a fake server.

- **LINE 登入** (needs `supabase/add-line-login.sql` + `LINE_LOGIN_CHANNEL_ID` / `LINE_LOGIN_CHANNEL_SECRET`; without
  them the button and the 我的 row are hidden): Supabase has no LINE provider and LINE's web-login ID token is HS256
  with the channel secret (no JWKS), so we run the flow ourselves. `/api/auth/line/start?mode=login|link` stores
  state + nonce in an httpOnly cookie (path `/api/auth/line`, 10 min) and always runs on `NEXT_PUBLIC_APP_URL` (the
  only callback registered at LINE). `/api/auth/line/callback` checks state, exchanges the code, verifies the ID token
  with LINE's `/oauth2/v2.1/verify` (+ aud/nonce), then: **login** = account linked in `line_accounts` → sign in;
  otherwise create a user (LINE's email if granted and unused; if that email already has an account → `email_exists`,
  never auto-merge; no email → `line-<sub>@line-login.invalid`). A `createUser` collision first waits for a
  concurrent login to finish linking (GoTrue then often says only "Database error creating new user"); a collision on
  the placeholder address re-links that account (`adoptPlaceholderUser` — it can only belong to this LINE id).
  Sign-in = admin `generateLink(magiclink)` → `verifyOtp(token_hash)` on the server client, which writes the session
  cookies (no email is sent). Each new link invalidates the previous one, so simultaneous logins of one account retry
  with jitter. **link** = must be
  logged in; one LINE ↔ one account (`taken` / `already_linked`). Errors come back as `?line_error=<code>`
  (`LINE_ERRORS`, shown by the login screen or as a toast); success of linking as `?line=linked`. LINE-only accounts
  can't unlink and `sendEmail` skips their placeholder address. `LINE_LOGIN_REQUEST_EMAIL=1` only after LINE approves
  the email permission. Local test: `LINE_ACCESS_BASE` / `LINE_API_BASE` point at a fake LINE server.
  **Diagnosis (2026-12-09: 「有人用 LINE 登不進來」)**: production `line_accounts` had only the admin's link — no account
  had ever been created through LINE login. Vercel Hobby keeps logs 1 h, so every step now writes `app_events`
  (`recordLineEvent`): `line_login_start` {mode, browser, auto_login}, `line_login_ok` {mode, browser, new_account},
  `line_login_failed` {code, reason, mode, browser} (`browserKind` = os:app, e.g. `ios:line_inapp`, `android:webview`;
  no LINE id or email). `other_browser` + `no_cookie` = LINE returned to a different browser than the one that started
  (LINE's auto login hands the callback to the default browser; an iPhone home-screen app has its own cookies). So
  `lineAutoLoginLeavesBrowser` (home-screen app, iPhone Chrome／FB／IG, Android WebView, the Android app) makes the
  button call `start?auto=0` → `disable_auto_login=true`: LINE asks for the LINE email + password in the same browser.
  iPhone Safari and LINE's own browser keep auto login. `expired` + `state_mismatch` = same browser, pressed twice.
  Many starts with no ok/failed afterwards = people stuck on LINE's side — check the channel is **Published** in the LINE
  Developers console (a channel in Developing only lets its admins/testers log in).
- **Google 登入 in in-app browsers** (`src/lib/in-app-browser.ts`): Google refuses OAuth inside LINE／Facebook／Instagram
  browsers and the Android app's WebView (`403 disallowed_useragent`), and elders mostly open links from LINE. The login
  screen: in LINE the Google button reloads the page with LINE's official `?openExternalBrowser=1` (opens Safari／Chrome)
  plus a hint to press Google again there; in FB／IG／WebView the button is hidden with a note to use Safari／Chrome.
  Telemetry: `google_login_start`, `google_login_external`, `google_login_failed` {reason, browser}. Production had 37
  Google identities on 2026-12-09, so the provider itself works.
- **Google 登入走 nuan55.com** (2026-12-09; elders asked why Google's consent screen said 「登入「ydnv…supabase.co」」): with
  `GOOGLE_LOGIN_CLIENT_ID` / `GOOGLE_LOGIN_CLIENT_SECRET` set (the **same** OAuth client as Supabase's Google provider, so
  the `aud` is accepted), `GET /api/auth/google` says `direct: true` and the button goes to `/api/auth/google/start`
  (state + raw nonce in an httpOnly cookie, path `/api/auth/google`, 10 min; Google gets the **SHA-256 hex** of the nonce)
  → Google → `/api/auth/google/callback` (must be listed in the client's 已授權的重新導向 URI) exchanges the code and calls
  `signInWithIdToken({ provider: "google", token, access_token, nonce })` on the server client (Supabase checks the
  signature, aud, nonce and at_hash; same Google `sub` = same account, session cookies written). Errors →
  `?auth_error=google_cancelled|expired|failed` (`GOOGLE_ERRORS`). Without the env vars the old client-side
  `signInWithOAuth` + `/auth/callback` is used. `app_events`: `google_direct_start|ok|failed` (`recordLoginEvent`,
  shared with LINE). Local test: `GOOGLE_TOKEN_URL` / `GOOGLE_AUTH_URL` at a fake server (only up to the token exchange —
  `signInWithIdToken` needs a real Google token).

- **每日平安打卡** (needs `supabase/add-daily-checkin.sql` + VAPID + `CRON_SECRET`): the elder presses 「👋 我今天很好」 on
  the home card (`DailyCheckinCard`, asked once like the weather card; 「不用了」 stores `on:false`, 提醒通知 → 每日平安打卡
  turns it back on / changes the time). Setting = `notification_settings.daily_checkin = { on, deadline }`, deadline
  9／12／15／18 (Taipei). One row per Taipei day in `daily_checkins` (server-only; a second press keeps the first time).
  Cron `/api/cron/daily-checkin?step=remind|alert&slot=N`: 8 entries in `vercel.json` — `remind` at the deadline hour
  pushes the elder, `alert` **two** hours later pushes every accepted family member (Hobby crons fire anywhere in their
  hour, so a 1-hour gap could be a minute). Each step claims `profiles.checkin_reminded_on` / `checkin_alerted_on`
  before pushing, then re-reads today's check-in and skips if it now exists (a later check-in sees the claim and
  sends the 「報平安了」 push); profiles are paged (no fixed cap) and a failed check-in read aborts the run (500) rather
  than alerting everyone. A missing deadline counts as 12. If family were already alerted, the check-in pushes them
  「報平安了」 from `after()`. 家人狀況 shows a 報平安 row (not gated by permissions — the elder opted in), and a late
  check-in turns the elder's status to 「需要關心」 (`alert`). Local test: web-push only speaks https, so the fake push service
  needs a self-signed cert + `NODE_TLS_REJECT_UNAUTHORIZED=0` in the scratch `.env.local`.
  **暫停幾天** (2026-12, no SQL; from market research — false alarms are what people complain about in check-in
  products): `daily_checkin.pause_until` = last paused Taipei day. `POST /api/checkin/pause { until | null }`
  (`setCheckinPause`, today … today + `CHECKIN_PAUSE_MAX_DAYS` 30; 409 when check-in is off) edits only that key on the
  server and pushes every accepted family member when the pause starts/changes or is ended early
  (`notifyFamilyPause` — family rely on the alert, so they must know it is off). `notification_settings` is written by
  the user, so **always go through `checkinPausedUntil(setting, now)`**: an expired date, or one further away than the
  maximum (someone PATCHing 2099), is "not paused". While paused the cron skips the person in both steps
  (`splitCheckinSlot`, tested — applied to the profile list **and again to the row returned by the claim update**, so a
  pause saved while the run is in progress still wins), `checkinState` is `paused` (never `late`), 家人狀況 shows 「暫停到 12/5（六）…恢復」.
  UI = `CheckinPauseSheet` (portal on `document.body`; 3／7／14 天 rows or a date; "N 天" are days without pressing, so
  it starts tomorrow when today is already checked in — `pauseUntilDay`). Entry points: 「要出門？暫停幾天」 next to the
  home 「今天報過平安了」 line (there is no room next to the big button — measured 34 px to spare at 320×640 + large
  font for both the done line and the paused line) and 提醒通知 → 每日平安打卡. `saveDailyCheckin` keeps `pause_until`
  when only the time changes. Not verified end to end: the family push and the 家人狀況 row (the test account has no
  linked family).

- **Cost guards**: 首頁 AI 建議 (`/api/ai/suggest`) has a server cache — the last successful `ai_usage` row stores
  `metadata.cache_key` + `suggestion`; the key (`suggestionCacheKey`) is the Taipei day + today's meals + profile, so
  reopening the app or another device never re-calls the model; only a new/deleted meal or a profile change does (two
  requests that miss the cache at the same instant may both call it — ~0.004 算力, not worth a lock table), and
  「換一個建議」 sends `?fresh=1`. Generating is capped per Taipei day with `reserveDailySlot` and the plan limit `suggest_daily`
  (後台「方案與次數」, default 20 for every tier, admins unlimited; cache hits don't count); over the cap the route returns
  the day's latest suggestion with `limited: true` (no AI call) and the sheet greys out 「換個建議」 with a note. The route uses Taipei time (`taipeiClock`, `taipeiDayStartIso`) — Vercel runs in UTC.
  Cron `daily-care` (`0 0 * * *` = 08:00 Taipei, after daily-weather's 07:00 hour) pushes instead of emailing when the
  user has a push subscription, skips users whose weather push actually went out today (`daily_weather_sent_on` =
  today; daily-weather clears its claim when no push was delivered), and only emails the rest, at most `DAILY_CARE_EMAIL_MAX` (default
  60) per run, most recently active first — Resend's free plan stops at 100 emails/day (OTP, alerts and weekly
  reports share it). **lk888 channel strategy**: a key on 「综合最优」 fails over to pricier groups for every
  model (minimax-h3 0.095 → 0.792 /s; gem-3.8-flash up to ~43×). Use 「自定义」 and pick groups for **every** model
  the app calls (gem-3.8-flash, gem-3.5-flash-lite, doubao-seed-tts-3.0, speech-2.8, suno-v4.5, minimax-h3) — a model with
  no groups returns 403. minimax-h3 must use a group that supports 首尾帧 (`mode=shouweizhen`); MC-H3特价 does not.
  Check with the free `GET /v1/skills/models/{model}/pricing` (`key_channel_strategy`, `in_key_whitelist`).
  **Some channels (AM-cli for gem-3.8-flash) return the model's thinking as an extra `thought: true` part** —
  `response.text()` glues it in front of the answer and JSON parsing fails (every photo failed on 2026-10-27).
  Always read model output with `modelText(result.response)` from `src/lib/ai/gemini.ts`, never `.text()`.
  **Vision fallback** (2026-11-12: both groups ticked for gem-3.8-flash went 「临时下线」 → 403 on every photo for a
  day): `getGeminiModel` retries a failed lk888 **vision** call once with `LK888_VISION_FALLBACK_MODEL` (default
  `gem-3.5-flash-lite`, which reads photos fine — tested ~2 s, valid JSON; `none` disables) on 403/408/429/5xx/network
  errors (`shouldFallBack`; not 400/401), and sets `config.model` to the model that answered — so callers must record
  usage from the `config` returned by `getGeminiModel`, not a separate `resolveGeminiConfig()`. **Text fallback**
  (2026-12-17: gem-3.5-flash-lite answered 429 `upstream_saturated` → 問暖暖 and the home AI suggestion failed): text
  tasks retry the same way with `LK888_TEXT_FALLBACK_MODEL` (default `gem-3.8-flash`, a different channel group; pricier,
  only used on failure; `none` disables) — `lk888FallbackModel`. Still tick a second group for both models in the lk888
  console; the fallback is only a safety net.

- **Database privileges** (`supabase/fix-privilege-escalation.sql`, needs `add-stripe-customer.sql` first): the anon
  key is public, so anything enforced only in an API route can be bypassed with PostgREST + the user's own JWT.
  A `before insert or update` trigger on `profiles` keeps `is_admin` / `subscription_*` / `stripe_customer_id` unless
  `auth.role() = 'service_role'` (admin pages and the Stripe webhook use the service role). New tables must enable RLS;
  never add a broad `select` policy on a public bucket (it allows listing every file).
- **家人邀請碼** (`src/lib/family-invite.ts`): the elder makes an 8-digit code (`1234-5678`, `crypto.randomInt`,
  24 h) in 家人共享; the family member types it in 家人狀況 → `POST /api/family/accept` (service role, conditional
  update `status='pending' and family_user_id is null`, so a code works once). Older 6-digit codes are still accepted.
  Users may only insert pending links with no member (RLS). Accepting pushes the elder.
- **用藥** (`src/lib/medication-utils.ts`): doses are tracked per reminder time per Taipei day in
  `medications[].taken_times = { day, times }` (old rows with only `last_taken_at` count as all taken that day).
  「已吃」 and 拍藥袋 go through `POST /api/profile/medications` (`take` / `add`), which edits the latest list on the
  server instead of PATCHing a possibly stale copy. The medication zod schema lives in `src/lib/medication-schema.ts`
  (fields missing there are silently dropped). Family 「今天已服用」 is computed with `isTakenToday`, never `taken_today`.
- **Session refresh happens in the browser, early** (`src/lib/auth-refresh.ts`, effect in `use-auth.tsx`): every minute
  and on focus/visibility the app refreshes the Supabase session once it has <10 min left. Otherwise a server route
  that sees a token in its last 90 s rotates the refresh token itself; the new cookie only arrives with that response,
  so a slow AI/video request (or an aborted one) leaves the phone holding the old token, its own refresh >10 s later
  hits 「Already Used」 and Supabase revokes the whole session → the elder is logged out (reported 2026-10-29).
- **`notification_settings` is merged per key** (`mergeNotificationSettings`, `PATCH /api/profile`): each key sent
  replaces that key, keys not sent are kept. Send only the keys you change — the 提醒通知 screen used to send the
  whole object it loaded on open, which wiped a 報平安 setting saved elsewhere (production, 2026-12-18).
- **Push on a shared phone**: `/api/push/subscribe` upserts with the service role so the device's endpoint moves to
  whoever is logged in; the app re-posts the existing subscription on login (`syncWebPushSubscription`) and
  `signOut` deletes it first (`releaseWebPushSubscription`). Endpoints must be public https URLs.
- **Weekly report to family** only includes what the elder shares: `diary` → meal days/count, exercise and the
  diary lines; `calories` → average kcal; `alerts` → the BP/glucose line (`family_summary_by_kind`).

### Running a real backend locally (no cloud Supabase needed)
The app requires a live Supabase API to do anything past the login screen (auth is forced). A local
stack works well for auth + meal/diary CRUD:
1. Requires **Docker** and the **Supabase CLI** (neither is preinstalled; not part of the update
   script). With Docker running, `supabase start` boots Postgres/Auth/PostgREST/Storage/Mailpit.
2. This repo is **not** a linked Supabase project (no `supabase/config.toml`); the `supabase/` folder is
   just raw SQL. Run `supabase init` (e.g. in a scratch dir) then apply the SQL to the local DB:
   `schema.sql` first, then `fix-trigger.sql`, `setup-storage.sql`, and the `add-*.sql` / `bump-*.sql`
   files.
3. **Non-obvious gotcha:** hosted Supabase auto-grants table privileges to the `anon`/`authenticated`
   roles, but a local DB seeded via `psql` as `postgres` does **not**. After applying the schema you
   must `GRANT ... ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role` (+ default
   privileges), otherwise every API insert fails with `permission denied for table ...`.
4. Point `.env.local` at the local stack (`NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321`, and the
   ANON / SERVICE_ROLE keys printed by `supabase start`) and restart the dev server.
5. **Login:** the UI uses email 6-digit OTP (`verifyOtp` type `email`). The default local `magic_link`
   email template only contains a link — customize it to include `{{ .Token }}` (via
   `[auth.email.template.magic_link]` in `config.toml`) to expose the code, then read it from the local
   Mailpit inbox at http://127.0.0.1:54324. Create a pre-confirmed test user with the Auth admin API
   (`POST /auth/v1/admin/users` with `email_confirm: true`) using the service-role key.

### 出遊回憶影片（travel video）
- Home 「出遊回憶影片」→ subpage `travel-video`（basic+）. Photo → `POST /api/ai/travel-video` → lk888
  `POST /v1/media/generate`（`minimax-h3`, `mode=shouweizhen`, 10s, 768P）. Async: the screen polls
  `GET /api/ai/travel-video` every 10s, which queries `/v1/skills/task-status` and, on success, copies
  the mp4 into the public `travel-videos` bucket. Videos commonly take 5–60 min; >2h = failed (not counted).
- lk888 success is `body.code === 200` (not 0); `data.task_id` is a number. Failed tasks are auto-refunded.
- 2026-12-19: lk888 removed gem-3.1-tts (404). Presets now use doubao-seed-tts-3.0 with separate
  instructions and plain text. Keep the official channel enabled. The DB service label gemini_tts is the legacy
  preset category, check model for actual usage. A preset montage rejected with 403/404 renders with subtitles
  and the selected music, requiring a working subtitle font. Cloned voices never switch to a preset.
- Preset TTS retries rejected creation (403/404/429) once with doubao-tts-2.0 unless LK888_TTS_FALLBACK_MODEL=none.
  Never switch cloned voices. Admin telemetry checks pricing availability on page load. Montage retries use the
  original owner's photos and a conditional updated_at match. Keep retry generations separate, preserve playback
  during revoice, and respect the per-record limits (3 failed-work retries, 2 revoice attempts).
- Optional 口白＋字幕: the screen previews narration via `POST /api/ai/travel-video/narration` (lk888
  `doubao-seed-tts-3.0`, preset voices via DOUBAO_VOICES, WAV stored at `travel-videos/{user}/narrations/{id}.wav`);
  `/api/ai/travel-video/script` lets AI write the line from the photo. The video length follows the
  narration (`videoSecondsForNarration`, 4–15 s). When H3 finishes, `syncTravelVideo` runs ffmpeg
  (`ffmpeg-static`, traced into the functions via `outputFileTracingIncludes` in `next.config.ts`) to mix the
  narration over H3's ambient audio and burn Traditional Chinese subtitles (Noto Sans TC subset fetched
  from Google Fonts at runtime). Needs `supabase/add-travel-video-narration.sql`.
- **The Linux ffmpeg-static build used on Vercel (johnvansickle 7.0.2) has no `drawtext`** — subtitles are
  rendered from an ASS file with the `ass` filter (libass), with a private `fonts.conf` via
  `FONTCONFIG_FILE` (Amazon Linux 2023 has no `/etc/fonts`). Don't reintroduce drawtext; verify Linux
  behaviour by running that binary in `docker --platform linux/amd64 amazonlinux:2023` (`FFMPEG_BIN`).
- H3 is unreliable at speaking a given line or drawing subtitles itself (tested), and may cut to an
  invented shot when the prompt gets complex — every prompt now demands a single continuous shot.
- Done/failed → Web Push to the elder (`/?open=travel-video` deep link). Background delivery needs
  `LK888_WEBHOOK_SECRET` + public https `NEXT_PUBLIC_APP_URL`: tasks are created with
  `notify_url=/api/webhooks/lk888/<secret>`; the webhook is unsigned, so it only triggers a re-query of
  `/v1/skills/task-status` by task_id. Without it, completion is only detected while the screen polls.
- **多張照片遊記（montage, `kind='montage'`）** is rendered entirely on our server — no video platform:
  `POST /api/ai/travel-video/montage` stores 3–5 photos + one line each (AI can write them via
  `/montage/script`, one multi-image Gemini call) and `syncMontage` (`travel-montage-server.ts`) advances it
  on every list poll: ① all lines TTS'd in parallel → ② one Ken Burns clip per photo (`montage-compose.ts`:
  blurred fill + `zoompan` + fades + ASS subtitle, video only) → ③ clips concatenated with `-c copy` +
  narrations `adelay`ed/`amix`ed → `video.mp4`. Progress lives in `travel_videos.montage` (jsonb); a
  `lease_until` lease (conditional update) stops overlapping polls from double-processing. Each step is
  budgeted to fit the 60 s function. Whoever actually did work (held the lease) and left it unfinished
  calls `POST /api/cron/montage-step` (Bearer `CRON_SECRET`, answers 202 and works in `after()`), so the
  montage finishes and pushes even after the elder leaves the page; without `CRON_SECRET` it only advances
  while the screen polls. **Cloud is much slower than a Mac** (a 9 s 720p clip ≈ 20–25 s on a Vercel vCPU,
  2026-10-05), so steps routinely run out of time between clips. Rules learned the hard way: (1) on
  `ComposeBudgetError` only **release the lease** (`releaseLease`) — never write the step's starting state back,
  it erases the clips saved during that step (that bug left two production MVs at 0 clips until timeout);
  (2) a step only starts the next clip if the time left ≥ the last clip's time + 3 s (`clipBudgetNeededMs`), and
  ffmpeg killed at the step deadline counts as "out of time", not a failure; (3) Vercel answers a self-call
  chain with **508 Loop Detected** after ~4 hops, so `montage-step` runs `maxDuration = 300` (Hobby + Fluid
  max) with a 240 s budget and a matching lease (`leaseMsFor`) — an MV finishes in 2–3 hops. Needs
  `supabase/add-travel-video-montage.sql`. **The first clip of a video never fades in** (`opening: i === 0` →
  `buildClipArgs`): phone galleries use frame 0 as the cover, and a black cover made elders think the download was
  broken (2026-12-27). Separate monthly quota (`montage_monthly` in 方案與次數), costs only TTS
  (~0.01 算力 per line). The Linux ffmpeg has every filter used (verified in Docker amazonlinux).
- **口音與「我的聲音」** (needs `supabase/add-narration-voices.sql`): the four AI voices take an accent
  (`NARRATION_ACCENTS`: 台灣口音 default / 台灣國語 / 客家腔 / 廣東腔 / 四川腔 / 山東腔) — still Mandarin, just
  accented, via the doubao-seed-tts-3.0 instructions (`buildTtsStyle`); the default prompt is the original tested one, the
  others demand "exact words only" (the model otherwise adds 齁／捏／啊 and the burned subtitle stops matching).
  Tested 2026-09-30: an AI judge couldn't reliably tell these accents apart — they need human ears.
  `voice="mine"` (Pro, `voice_clone` feature) uses the elder's own cloned voice: `/api/ai/voice-clone` takes an
  in-app recording (MediaRecorder webm/mp4 → ffmpeg → WAV, ≥12 s, not silent, consent checkbox), calls lk888
  `POST /v1/skills/voices/clone` (0.1 算力; returns a demo mp3 on a ~2-day signed URL, which we copy into
  Storage as WAV) and stores `voice_clones` (one active per user, 2 recordings / 30 days; the raw recording
  is not kept; there is no provider delete API, so "delete" = soft delete). Synthesis uses `speech-2.8`
  (`quality: "hd"`; turbo is unavailable) and may return mp3 → `toWav`. **The first synthesis with a new
  voice costs a one-time 18.8 算力 activation** and an unused voice expires after 7 days — `claimFirstUse`
  (`activating_until`) makes sure only one request does that first synthesis, and montages TTS only the first
  line on first use.
- **分享頁 `/v/<video id>`** (`src/app/v/[id]/page.tsx`): 「分享給家人」 now shares this page instead of the raw
  mp4 URL, so LINE shows the photo + title (`openGraph` from `videoShareMeta`; no elder name — links get
  forwarded; `robots: noindex`). Anyone with the link can watch (same exposure as the old public mp4 link);
  only the owner / family who can see videos (logged in) get reactions & comments, everyone else gets an
  「打開暖暖」 button (`/?open=caregiver`). Deleted or unfinished videos show a "deleted" message.
- **說話變文字** (`DictationButton` / `useDictation`): 「🗣️ 用說的」 on 問暖暖, comments, narration, montage lines,
  stories, scam check, clinic… Two modes: **native** = the browser's `SpeechRecognition`/`webkitSpeechRecognition`
  (`zh-TW`, one sentence per tap, free; Chrome sends audio to Google, Safari to Apple); **record** = where that API
  is missing (the Capacitor Android WebView, Firefox) the hook records one sentence with MediaRecorder (an
  AnalyserNode stops it 1.4 s after the voice ends, 7 s with no voice, 30 s max) → `audioPayload` →
  `POST /api/ai/transcribe` → ffmpeg mp3 → lk888 Gemini (`TRANSCRIBE_PROMPT`, ~0.0007 算力, ~1.3 s; measured 2026-10-13).
  **The iPhone App always uses record mode** (`pickDictationMode`): WKWebView exposes `webkitSpeechRecognition`, but the app has no
  `NSSpeechRecognitionUsageDescription`, so it errors as soon as it starts — App Review hit this on an iPad on 2026-12-31 (2.1(a))
  and, because nothing was ever sent, never saw the AI consent screen (5.1.1(i)／5.1.2(i)). The iOS simulator's speech recognition is
  a mock that answers 「Test」, so it can't reproduce this; getUserMedia + MediaRecorder were checked in the simulator's WKWebView.
  Record mode asks for AI consent **before the microphone opens** (`DictationButton`), 跟暖暖聊聊 does the same, and 問暖暖／拍照問暖暖／
  拍餐點 ask as soon as they open — don't move the prompt back to "only when the request is sent". Errors are logged as `dictation_error {where, mode, code}`.
  Feature `dictation` + daily limit `dictation_daily` in 方案與次數; silence / "no voice" answers aren't counted.
  The Android app needs `RECORD_AUDIO` + `MODIFY_AUDIO_SETTINGS` in `AndroidManifest.xml` (Capacitor's
  `BridgeWebChromeClient` asks for the runtime permission when the page calls getUserMedia) — that also makes
  voice chat, voice comments and 「我的聲音」 work in the app. Newer Chrome exposes the unprefixed
  `SpeechRecognition`, so mocks in tests must replace both names.
- **遊記 MV** (`kind='mv'`, Pro only, 6/month via `mv_monthly` in 方案與次數; needs `supabase/add-travel-video-mv.sql`): from a
  finished 遊記, `POST /api/ai/travel-video/[id]/mv/lyrics` has Gemini write title + lyrics (國語 or 台語 — the 台語
  prompt needs the 華語→台語 word list or the model just echoes the Mandarin trip lines), the elder edits, then
  `POST …/mv` copies the montage photos, inserts the row (one pending MV per user via the kind index) and starts
  lk888 **Suno v4.5** (`lk888-music.ts`, custom lyrics in `params.lyrics`, ~0.54 算力 per call, two versions,
  ~1–3 min). `travel-mv-server.ts` reuses the montage lease/continuation machinery (`montage-step` dispatches
  on kind): song → both mp3s converted to stereo m4a (bucket has no audio/mpeg) → ~9 s Ken Burns segments
  cycling the photos for the song length (≤180 s; first segment shows 《歌名》 — the subtitle font has no emoji)
  → concat + song with fades. Only background steps wait for Suno (`waitForSong`); list polls check once. Suno
  returns no lyric timestamps, so lyrics are shown under the video instead of as subtitles. Tested 2026-10-03:
  a 台語 MV took ~2 min end to end locally and a listening check rated it Taiwanese Hokkien.
  Entry points: the 「🎵 做 MV」 tab on the travel-video screen (lists finished 遊記; with none it sends the
  elder to the 遊記 tab) and the button under each finished 遊記.
- **MV 換另一個版本** (free, not counted): Suno's second song (`mv.alt_song_path`) becomes a separate MV —
  `POST …/[mvId]/mv/alt` copies the photos + second song into a new row with `mv.variant_of` (the original
  stays) and starts at the clips stage, so no lk888 call. Once per MV (any non-failed variant blocks it, **even a
  deleted one** — otherwise delete + redo is unlimited free ffmpeg work; the list GET hides the button with the
  same rule), variants can't be varied again, `usage-tracker` skips rows with `variant_of`. Older
  MVs lack `alt_song_seconds`, so the route measures the second song with ffmpeg (traced for that route).
- **遊記配樂**: `montage.music` picks a track from `MONTAGE_MUSIC` (`public/music/<id>.m4a`, also used for the
  in-app preview). Tracks were generated once (2026-09-30) with Suno v4.5 via lk888 (instrumental), then cut to
  90 s, normalized to -28 LUFS with two-pass `loudnorm`, 4 s fade-out, AAC 96k — keep new tracks at that level.
  `buildMuxArgs` loops the track, fades it in/out and ducks it under the narration (`sidechaincompress`); the
  mono narration is copied to both channels with `pan` (not `aformat`, which is −3 dB). The final mux reads the
  file from `process.cwd()/public/music`, so every route that can advance a montage lists `./public/music/*.m4a`
  in `outputFileTracingIncludes`; a missing file only logs a warning and the video is made without music.
  Single-photo (H3) videos have their own ambient audio and get no music.
- **家人按讚、留言** (needs `supabase/add-travel-video-comments.sql`): accepted family members see the
  elder's finished videos in 家人狀況 (`GET /api/family/videos`, `FamilyVideos`) unless the elder turned off
  `family_links.permissions.videos` (missing key = visible). Reactions (❤️👍😂🥹👏, toggle) and ≤100-char
  comments live in `travel_video_comments` (server-only RLS; `POST/DELETE /api/ai/travel-video/[id]/comments`).
  Family activity pushes to the elder (`/?open=travel-video`); an elder's comment pushes to the family who
  interacted with that video; a finished video pushes to all family who can see it (`notifyFamilyNewVideo`,
  called from `notifyOwner`). `video-comments-server.ts` must not import `travel-video-server.ts` (cycle).
  **念給我聽**: text comments have 🔊 (one) and 「全部念給我聽」 using the browser's speechSynthesis
  (`speakGuideParagraphs`, free). **語音留言** (needs `supabase/add-video-voice-comments.sql`): owner and family
  can record ≤60 s (`useVoiceRecorder`); `POST …/comments {audio}` converts webm/mp4 → WAV (length/silence
  check) → AAC m4a (`wavToM4a`, plays on iOS too) stored at `{owner}/{video}/comments/{id}.m4a`; counts toward
  the 30-per-author limit; deleting the comment or the video removes the file. The comments route needs ffmpeg
  in `outputFileTracingIncludes`.
- **家人看過了** (needs `supabase/add-travel-video-views.sql`; display only, no push): when a family member who
  can see the video presses play (家人狀況 or the share page while logged in), `markVideoViewed` →
  `POST /api/ai/travel-video/[id]/view` upserts `travel_video_views` (one row per viewer, `last_viewed_at`;
  the owner's own plays aren't recorded). `loadCommentsViews` attaches `viewers` **only to the owner's own
  videos**, so the elder sees 「👀 王小美（女兒）看過了」 under the reactions and family never see who else
  watched. Unlinked family are dropped (not in `authorDirectory`). Missing table → treated as no views.
- **年度回憶影片** (`kind='yearly'`, needs `supabase/add-travel-video-yearly.sql`; feature `travel_yearly`, limit
  `yearly_per_year` counted from the Taipei Jan 1 — defaults free 1 / basic 3 / pro 5; **no AI platform call, ffmpeg only**):
  the 「📅 年度回憶」 tab (deep link `/?open=travel-video&mode=yearly`) → `GET /api/ai/travel-video/yearly?year=`
  lists this or last year's photos (`collectYearlySources`: succeeded montage photos, single-video `photo_path`,
  life-story photos via signed URLs; MV/yearly rows are copies so they're skipped). Defaults to last year in Jan–Feb
  (made for 過年) and, with >16 photos, `defaultYearlyPicks` spreads 16 across the year. `POST` only accepts the
  server's own `key`s (never client paths), copies the photos to `{user}/{video}/photo-N.jpg` (story photos are
  downloaded + uploaded — different bucket) and `syncYearly` (`travel-yearly-server.ts`) reuses the montage lease /
  `montage-step` relay: title clip 《2026 我的一年》 + one 5 s Ken Burns clip per photo with a caption
  (「3 月・阿里山」, editable, ≤14 chars, **emoji stripped** — the subtitle font has none) → concat + a looped library
  track (`buildYearlyMuxArgs`; silent track if the file is missing). ≤16 photos keeps it under the 90 s track.
- Needs `supabase/add-travel-videos.sql` (table, bucket, `ai_usage` service `minimax_video`,
  `subscription_plans.ai_video_quota`). Quota counts non-failed rows incl. soft-deleted ones.
  "One pending video per user" is enforced by the partial unique index
  `travel_videos_one_pending_per_user` (insert → 23505 → 409), so concurrent POSTs can't double-charge.

### 存到手機相簿（`SaveToPhoneButton`, `src/lib/save-media.ts`）
- On every finished video (own list, 家人狀況, share page `/v/<id>`) and in the 團體相簿 photo viewer. Three modes
  (`saveMode()`): **native** = Capacitor Android → the app's own `GallerySaver` plugin
  (`android/app/src/main/java/com/nuannuan/app/GallerySaverPlugin.java`, registered in `MainActivity` before
  `super.onCreate`) downloads the URL and writes it into the gallery under Movies/暖暖 or Pictures/暖暖 (MediaStore on
  Android 10+, no permission; Android 7–9 asks for `WRITE_EXTERNAL_STORAGE`, declared with `maxSdkVersion=28`);
  **share** = browsers where `navigator.canShare({files})` (iPhone Safari, Android Chrome): the first tap fetches the
  file, the button turns into 「📲 存到相簿」 and the **second tap** opens the share sheet (Safari only allows
  `navigator.share` inside a user gesture — fetching first and sharing in the same tap gets blocked);
  **download** = everything else (blob + `<a download>` with a readable name from `videoSaveName` / `mediaFilename`).
  Supabase public/signed storage URLs allow CORS, so `fetch` works from the app origin. The plugin has not been
  compiled on the dev Mac (no JDK/Android SDK) — build it in Android Studio before shipping the app.
- **祝福影片** (`kind='greeting'`, needs `supabase/add-greeting-video.sql`; feature `greeting_video`, limit
  `greeting_monthly` free 3／basic 10／pro 30): the 「🎁 祝福影片」 tab of the travel-video screen (home card, deep link
  `/?open=travel-video&mode=greeting`, `GreetingComposer`). Occasion (`GREETING_OCCASIONS`: title template, default lines,
  default music), 給誰／你是誰, 1–10 photos uploaded straight to `user-uploads` with one line each.
  `POST /api/ai/travel-video/greeting` reads each staged photo with `readUserImage` (owner + magic bytes — the
  travel-videos bucket is public, so never `copyUserUpload` arbitrary files into it), stores it as
  `{user}/{video}/photo-N.jpg` and inserts via `insertCompilationRow`. Segments = 《title》 + one per photo + 「愛你的 ○○」
  closing on the last photo (`greetingSegments`). Everything else (clips, mux, lease, `montage-step` relay, delete,
  family push) is the yearly pipeline — use `isCompilationKind()` (`COMPILATION_KINDS` = yearly／tour／greeting) instead
  of listing kinds.

### 祝福卡片（`subpage "greeting-card"`, no SQL, no AI, nothing uploaded）
- 首頁 → 家人朋友 → 比較少用的 → 祝福卡片 (deep link `/?open=greeting-card`, feature `greeting_card`, free); also 「💌 做祝福卡片」
  next to 「🎁 做祝福影片」 on 家人生日 for birthdays within 7 days (`saveGreetingSeed(name)` pre-fills 給誰, read in the state
  initialiser and cleared in an effect, same as `GreetingComposer`). Make-and-send only: cards are not saved or listed.
- The still-image cousin of 祝福影片: `CARD_OCCASIONS` (`src/lib/greeting-card.ts`) reuses `GREETING_OCCASIONS`' default lines and adds
  早安／早日康復; each occasion has a fixed colour theme. The elder picks an occasion, keeps or edits the big wish (≤ 16 chars, a space =
  new line, 「🔄 換一句」 cycles the defaults, `DictationButton where="greeting_card"`), 給誰／你是誰 (`GREETING_NAME_MAX`) and
  optionally one photo (`compressImage`, kept in the browser as a data URL — never uploaded).
- Drawn on a canvas in the browser like the travel-map picture: `cardSpec` (pure layout, tested: text never overlaps the photo or the
  「愛你的 ○○」 line) → `drawCard` (hard-coded colours so large-font/high-contrast don't change the image) → `renderCard` (waits for
  `document.fonts.ready`, 1080×1350 PNG). The screen re-renders 250 ms after every change and only enables the buttons when the image
  matches the current inputs — iPhone only opens the share sheet inside the tap. 「📤 傳給家人」 = `shareFile` (download fallback);
  「💾 存成圖片」 = the share sheet again on phones (download would land in Files, not Photos), `downloadFile` elsewhere.
  Telemetry: `greeting_card_share`, `greeting_card_save`.

### 兌換碼（捐款活動等；needs `supabase/add-promo-codes.sql` — applied to production 2026-12-01; no AI）
- Owner's plan (2026-12): "donate to a partner non-profit → one month of Pro". The app never touches the money or sees
  donation data: the admin creates a campaign at `/admin/promo` (name, 專業版／標準版, days, how many codes ≤ 2000, optional
  last redeem day in Taipei, note) and downloads a CSV (code `1234-5678` as an Excel text formula, a redeem link
  `${NEXT_PUBLIC_APP_URL}/?redeem=<code>`, redeemed yes/no) for the organisation, which hands one code per donation.
  Stop = 「停用」 (unused codes can't be redeemed, redeemed periods stay).
- Redeem: 我的 → 「輸入兌換碼」 (`RedeemSheet`) or the link — `page.tsx` moves `?redeem=` to sessionStorage
  (`savePendingRedeem`, survives login) and opens the sheet with the code filled in; nothing is redeemed until the user
  presses 兌換. The pending code is only read (`peekPendingRedeem`) and is cleared when the sheet closes or the redeem
  succeeds (`clearPendingRedeem`) — clearing it on read lost it when the page re-mounted (seen in dev). `POST /api/promo/redeem` → SQL function `promo_redeem(user, code)` (service_role only): locks the code row,
  one code once, **one redemption per campaign per person**, expired / disabled campaigns refused, ≥ 5 wrong codes in an
  hour → `locked`. Messages in `redeemErrorMessage`.
- The period lives in `user_promo_tiers` (one row per user: tier, until; consecutive campaigns add days after the
  current end), **not in `profiles`** — users can write their own profile row through PostgREST, this table is
  server-only. `planAccessFor` (every server tier check goes through it) adds `loadPromoTier` and takes the higher of the
  paid tier and an unexpired promo tier (`higherTier`); `/api/plan-settings` returns that tier plus `promoUntil`, and
  `page.tsx` uses it for `tier`, so the client gates, the 我的 label (「專業版（兌換到 2026/12/31）」) and the server agree.
  Expiry needs no cron — an expired row simply stops counting. `profiles.subscription_tier` is untouched, so Stripe and
  admin-set tiers keep working as before (note: `profiles.subscription_expires_at` is still not enforced anywhere).
- Rules + tests: `src/lib/promo-codes.ts`. Codes: 8 digits, first digit not 0, `crypto.randomInt`, collisions retried.
- Legal note for the owner, not code: the organisation must collect the money through its own channel and issue the
  receipts; if the app itself solicits donations publicly, 公益勸募條例 may require a permit.

### iPhone App（`ios/`, Capacitor 8, 2026-12）
- A shell like Android: `capacitor.config.ts` → `server.url` = https://nuan55.com (`CAP_SERVER_URL=http://localhost:3011 npx cap sync ios`
  for local tests), `webDir: mobile-shell` (only `offline.html`, the `server.errorPath`). `ios/App/App/capacitor.config.json` and
  `public/` are generated (gitignored) — **run `npx cap sync ios` before opening Xcode**. Swift Package Manager, no CocoaPods.
  iPhone only (`TARGETED_DEVICE_FAMILY = 1`), portrait only, usage strings for camera / mic / photo library in `Info.plist`,
  `ITSAppUsesNonExemptEncryption = NO`. Steps for the owner: `docs/iPhone-App上架步驟.md`.
- **iOS 27 kills an app built with the iOS 27 SDK that has no UIScene life cycle** (crash in
  `_UIApplicationEvaluateRuntimeIssueForNoSceneLifecycleAdoption`): `Info.plist` has `UIApplicationSceneManifest` (storyboard `Main`)
  and `SceneDelegate.swift` forwards URL opens / user activities to `ApplicationDelegateProxy`. Keep both after `npx cap update`.
- **App Store rules handled in the web code** — the app appends `NuanNuanApp-iOS` to the User-Agent (`ios.appendUserAgent`):
  `src/lib/ios-app-ua.ts` (pure, server-safe: `isIosAppUserAgent`) and `src/lib/native-app.ts` (client: `isIosApp()`,
  `useIsIosApp()` = `useSyncExternalStore` with server snapshot false, `scrubUpgradeText`). **Server routes must import
  `ios-app-ua.ts`, never `native-app.ts`** (it imports a React hook → module build error in route handlers). In the app:
  no `/pricing` link, upgrade button or "升級後…" text (3.1.1 — `LockedFeatureCard` shows `IOS_PLAN_LIMIT_MESSAGE`, home upgrade
  cards are hidden, `requireFeature` only toasts, `ApiError` messages go through `scrubUpgradeText`), no 兌換碼 (also 3.1.1),
  no Google login (Google blocks embedded web views; LINE + Apple are native, see below). `/api/stripe/checkout` and
  `/api/promo/redeem` answer 403 to the app's User-Agent. New upgrade prompts must check `isIosApp()` too.
- **刪除帳號** (5.1.1(v), every platform): 我的 → bottom 「刪除帳號」 → `DeleteAccountSheet` (type 「刪除」) →
  `POST /api/account/delete`: admins refused (403); ① cancel Stripe subscriptions (profile `stripe_customer_id` + customers
  found by email; failure → 502, nothing deleted) ② remove the user's files (`USER_PREFIX_BUCKETS` listed recursively under
  `{uid}/`, plus `study_tour_photos` paths and the user's voice comments on **other people's** videos, which live under the
  video owner's prefix — `travel_video_comments.audio_path` by `author_id`; best effort) ③ `auth.admin.deleteUser` — every table references `auth.users` with
  `on delete cascade`／`set null`. Before ③ (and in the admin user delete) `revokeAppleForUser` asks Apple to revoke the stored
  refresh token (Apple requires it for Sign in with Apple; failure only logs). Run end to end on production 2026-12-15 with a throwaway free account (before the Apple revoke step existed): the auth user,
  profile, meals, storage files and `ai_usage` rows were all gone afterwards.
- **審查員登入**: `APP_REVIEW_EMAIL` + `APP_REVIEW_CODE` (6–8 digits). The login screen tries the normal OTP first; if that
  fails it posts to `/api/auth/review-login`, which (only on an exact match, timing-safe) creates the confirmed user if needed and
  signs in like LINE login (`generateLink` → `verifyOtp(token_hash)`). Not configured → always 404. Brute-force guard (security
  review on PR 118): a wrong email returns 404 without counting; with the right email every attempt counts against one **global**
  `review` rate-limit bucket (10/hour, not per IP); and it only signs in to a user it created itself
  (`app_metadata.app_review = true`, `isReviewAccount`) — pointing `APP_REVIEW_EMAIL` at a real member/admin can't take it over.
- **Apple 推播（APNs）** (needs `supabase/add-native-push-tokens.sql` — applied to production 2026-12-14 — and `APNS_KEY_ID`,
  `APNS_TEAM_ID`, `APNS_PRIVATE_KEY` (.p8 contents; `\n` escapes are fine), optional `APNS_BUNDLE_ID`): WKWebView has no Web Push,
  so the app uses `@capacitor/push-notifications`. **Screens must use the generic functions in `src/lib/push/client.ts`**
  (`isPushSupported`, `pushUnavailable`, `canOfferPush`, `pushServerReady`, `enablePush`, `hasPushSubscription`, `disablePush`,
  `syncPushSubscription`, `releasePushSubscription`) — never `Notification.permission` (undefined in the app) or the `*WebPush`
  ones; they pick `native.ts` when `isNativePushAvailable()` (iOS + plugin present; older app builds without it stay web-only).
  The token goes to `POST /api/push/native` (service role upsert by token, like web push on a shared phone; `DELETE` on sign-out /
  turning off), table `native_push_tokens` (server-only RLS). `sendPushToUser` sends to both channels; crons check
  `isPushConfigured()` and `usersWithPush()` (both tables) instead of `push_subscriptions` alone. `src/lib/push/apns.ts` talks
  HTTP/2 to Apple with an ES256 JWT (node `http2` + `crypto`, cached 40 min): a token without a known environment is tried on
  production first, `BadDeviceToken` → sandbox (Xcode-installed builds), the one that works is stored; 410 / unknown on both →
  row deleted. Payload `{aps:{alert}, url}`; tapping calls `listenForNotificationTaps` (page.tsx) → `location.assign(url)` for
  same-site paths only. `AppDelegate.swift` forwards the device token to Capacitor; `App.entitlements` has `aps-environment`.
  Simulator test: `xcrun simctl push <udid> com.nuan55.app file.apns` (tested 2026-12-14: permission prompt, 160-hex simulator
  token, banner, tap → `data.url`). Real delivery through Apple is not tested yet (needs the developer account's key).
  `capacitor.config.ts` has `android.includePlugins: []` so this plugin (needs Firebase on Android) never lands in the Android
  project — add names there if Android ever gets an npm plugin.
- **LINE 登入 + 透過 Apple 登入 in the iPhone app** (decided 2026-12-15 so the 17 LINE-only accounts can use the app; 4.8 needs
  Apple next to LINE). Native plugin `ios/App/App/NativeAuthPlugin.swift` (jsName `NativeAuth`, registered in
  `MainViewController`; JS side `src/lib/native-auth.ts`) only fetches an ID token; the WebView then POSTs it, so the server's
  session cookies land in the WebView (no Safari hop, no hand-off code). Both start with `GET …/native`, which sets a 10-minute
  httpOnly nonce cookie (`nuan_line_native` / `nuan_apple_native`) that the token must carry; the POST clears it.
  **LINE**: official LINE SDK (`line-sdk-ios-swift`, a remote SPM package added to `App.xcodeproj` itself — `CapApp-SPM/Package.swift`
  is regenerated by `cap sync`). LINE installed → LINE app → back via `line3rdp.<bundle id>://` (Info.plist URL type +
  `LSApplicationQueriesSchemes lineauth2`; `SceneDelegate.openURL` hands it to `LoginManager` first); otherwise the SDK shows LINE's
  web login in-app. `POST /api/auth/line/native {idToken, mode}` → the same `verifyLineIdToken` / `createLineUser` /
  `linkLineAccount` rules as the web callback. The LINE channel must list iOS bundle ID `com.nuan55.app` (owner step).
  **Apple**: AuthenticationServices; entitlement `com.apple.developer.applesignin`. `POST /api/auth/apple/native` verifies the
  identity token ourselves (`apple-login-server.ts`: Apple JWKS RS256, iss, aud ∈ `APPLE_LOGIN_CLIENT_IDS` (default
  `com.nuan55.app`), exp, nonce) — **not** Supabase's Apple provider, whose `signInWithIdToken` auto-links accounts with the same
  email; we keep LINE's rule (real email already registered → `email_exists`, sign in by email and link in 我的). Relay
  (`@privaterelay.appleid.com`) or missing email (`apple-<sub>@apple-login.invalid`, counted by `isPlaceholderEmail`) can only be
  this Apple ID's own half-created account → re-linked. Table `apple_accounts` (server-only RLS; `supabase/add-apple-login.sql`,
  applied to production 2026-12-15). The authorization code is exchanged for a refresh token when a key is set
  (`APPLE_TEAM_ID`/`APPLE_SIGNIN_KEY_ID`/`APPLE_SIGNIN_PRIVATE_KEY`, falling back to the `APNS_*` values — one .p8 can do both)
  so delete / unlink can revoke it. **Never revoke on login** (`touchAppleAccount` only replaces the stored token): Apple's `/auth/revoke` ends the user's whole
  authorization for the app — it emailed the user 「已撤銷你的『使用 Apple 登入』帳號」 on every second login and killed the new token too (2027-01-01). Shared sign-in core: `signInUserId` (`external-login-server.ts`). 我的 → 登入方式
  (`LoginMethodsSection`) links/unlinks both in the app; the web shows the Apple row only when already linked. No web Apple
  button yet (needs a Services ID). Login screen: LINE in the app only when Apple is shown too (`showLine = lineEnabled && (!iosApp
  || showApple)`); older app builds without the plugin keep Email only. Route tests mock Supabase
  (`src/app/api/auth/*/native/route.test.ts`). Not tested on a device: the LINE app round trip (needs the bundle ID registered at
  LINE) and Apple sign-in (needs a signed build / Apple ID).
- **iPhone 存到「照片」**: `ios/App/App/GallerySaverPlugin.swift` (same JS name/API as the Android plugin; add-only photo permission,
  downloads the URL, `PHAssetCreationRequest`; no 「暖暖」 album — that would need full library access) registered in
  `MainViewController.capacitorDidLoad` (Main.storyboard's class). `saveMode()` returns `native` on iOS only when
  `Capacitor.isPluginAvailable("GallerySaver")`, so older app builds keep the share-sheet path. Tested in the simulator.
- **連接 Apple 健康（HealthKit, iPhone app only; needs `supabase/add-apple-health.sql` — applied to production 2026-12-15）**:
  `ios/App/App/AppleHealthPlugin.swift` (`AppleHealth`, read-only: entitlement `com.apple.developer.healthkit`,
  `NSHealthShareUsageDescription`; we never write, but App Store Connect rejects an upload without `NSHealthUpdateUsageDescription` once the HealthKit entitlement is there (2026-12-19), so it exists and says 「只讀取，不會寫入」). Blood pressure (correlation), glucose
  (mg/dL; `HKMetadataKeyBloodGlucoseMealTime` 1/2 → before_meal/after_meal), weight use **`HKAnchoredObjectQuery`** with a 30-day
  floor — anchors (base64 `NSKeyedArchiver`) are kept by the web side in `localStorage nuannuan_apple_health:<uid>` and only
  advanced **after the server accepted the batch**, so late writes from a BP-cuff app are picked up. A reading deleted in 暖暖
  (`DELETE /api/health-metrics/[id]`) also stores its `source_id` in `health_import_skips` (server-only), and the import skips those —
  so it doesn't come back after reconnecting, a new phone or lost anchors (「取消連接＋也刪掉」 does not add skips). ≤1000 per type per read, `more` → up to 5 rounds. Steps = `HKStatisticsCollectionQuery` daily sums (30 days the
  first time, then 7; HealthKit de-duplicates iPhone + Watch); resting heart rate = daily `discreteAverage`; sleep = the asleep
  samples (category raw values 1/3/4/5 — not in-bed/awake) from one day before the window. The phone turns them into one row per
  phone-local day (`buildAppleDays`; `sleepMinutesByDay` merges overlapping iPhone + Watch + stage spans so a minute counts once and
  files each night under the wake-up day, end + 6 h) → `daily_steps` (`steps`, `resting_hr`, `sleep_minutes`, each nullable; one
  row per user/day, all three overwritten together; server-only RLS). Only minutes per night are stored, never bed/wake times.
  Client: `src/lib/apple-health-client.ts` — `AppleHealthCard` at the top of 血壓血糖 (`HealthMetricsScreen`), shown only when
  `Capacitor.isPluginAvailable("AppleHealth")`; `useAppleHealthAutoSync` in `page.tsx` syncs on launch and on `visibilitychange`
  (≥10 min apart) for accounts connected **on this device** (state is per device × user, so a shared phone never imports someone
  else's Health data). HealthKit never says whether read access was denied (queries just return nothing) → the card says 「沒有讀到
  資料」 + the Settings path. `POST /api/health-metrics/apple` (`normalizeAppleImport`, same ranges as manual entry) writes
  `health_metrics` with `source='apple_health'`, `source_id` = HealthKit UUID, `upsert(onConflict user_id,source_id,
  ignoreDuplicates)` → the unique index makes re-sends no-ops (manual rows have null `source_id`, never conflict); a reading the elder
  also typed in by hand (same type + value, ±15 min, `isManualDuplicate`) is skipped. `DELETE` (「取消連接」 + 「也刪掉」) removes only
  imported rows + steps. Rows show 「來自 Apple 健康」. Trends, family trends, weekly report and clinic summaries read them like manual
  ones; **check-anomalies ignores imported readings measured >48 h ago** (`alertableReading`; manual rows unchanged) so the first
  30-day import can't flood family with alerts — those queries use `select("*")` so they still work where the SQL hasn't run.
  Steps show on 運動記錄 (`StepsCard`, `GET /api/health-metrics/apple`); 血壓血糖 shows `AppleDailyCard` (last 7 days of steps /
  sleep / resting HR, only when sleep or HR exists). Family can't see steps, sleep or HR yet. Never send HealthKit data to an AI model (5.1.3; privacy
  policy `#apple-health` promises it). A continuous glucose monitor writing to Health could add hundreds of readings a day — not
  filtered yet.
  **App Review 2.5.1 (rejected 2026-12-22: 「does not clearly identify the HealthKit functionality」)**: the card was only at the top
  of 血壓血糖, so it now has its own menu entry `apple_health` (健康平安, label 「Apple 健康」, action only when `useHasAppleHealth()`;
  left out of the 問暖暖 prompt because the web has no such entry), a 我的 → 使用設定 row, and the card says in words that 暖暖 uses
  Apple 健康（HealthKit）, read-only, never sent to AI. Keep all three when changing these screens.
  Checked in the iOS 26 simulator (2026-12-15): a read before authorization, or with every type switched off, returns empty and
  still hands back anchors — reading with those anchors after access is (re)granted **still returns the existing samples**, so no
  special anchor handling is needed. iOS also asks how much history to share (「過去 30 天」 or 「所有」); 30 days matches our floor.
  The Settings path on iOS 26 is 設定 → App → 健康 → 資料權限與裝置 → 暖暖 (older iOS: 設定 → 健康 → 資料取用權限與裝置).
- **主畫面小工具＋Siri（裝置權杖, needs `supabase/add-device-tokens.sql` — applied to production 2026-12-15）**: widget extension
  `NuanWidgetExtension` (`ios/App/NuanWidget/`, bundle `com.nuan55.app.widget`, **iOS 17+** for interactive `Button(intent:)`;
  the app stays iOS 15 and weak-links AppIntents via `OTHER_LDFLAGS -weak_framework AppIntents`) and App Intents in
  `ios/App/Shared/` (compiled into both targets). Widget = 今天報平安了沒 (👋 button), up to 2 untaken doses with 「已吃」, and a
  today/tomorrow 回診. Lock-screen sizes (`accessory*`) show **counts only, never medicine names**. Refresh: every 30 min, at
  Taipei midnight, and `WidgetCenter.reloadAllTimelines()` when the app goes to the background or after 已吃／報平安 in the app
  (`refreshWidgets` in `api-client.ts`); on a network error the last summary from the App Group cache is shown.
  **Siri / 捷徑**: `NuanShortcuts.swift` (AppShortcutsProvider). Every phrase must contain `\(.applicationName)`, so 「我吃藥了」 is
  「跟暖暖說我吃藥了」／「暖暖我吃藥了」, 「跟暖暖報平安」; Chinese phrases in `App/zh-Hant.lproj/AppShortcuts.strings`. 「我吃藥了」 without a
  medicine marks **every dose that is due now** (time ≤ now, Taipei) and otherwise answers 「現在還不到吃藥的時間，下一次是…」 —
  it never marks a future dose.
  **Auth = a device token, never the Supabase session** (the refresh token stays in the WebView): `POST /api/device-tokens`
  (logged in) returns `nd1_…` once; the server stores only its sha256 (`device_tokens`, server-only RLS). The plugin
  `DeviceLinkPlugin.swift` (`DeviceLink`; JS `src/lib/device-link.ts`) writes it to the **Keychain** (group
  `$(AppIdentifierPrefix)com.nuan55.app.shared`, `AfterFirstUnlockThisDeviceOnly`) and never hands it back to JS. Device routes
  (`Authorization: Bearer`, `authenticateDevice`) can only: `GET /api/device/summary` (`buildDeviceSummary`), `POST
  /api/device/checkin` (same `recordCheckin` + 「報平安了」 push as the app), `POST /api/device/medications/take` (same
  `applyMedicationAction` as `/api/profile/medications`), `DELETE /api/device` (self-revoke). Expires after **90 days unused**
  (`last_used_at` touched at most hourly), ≤10 active per user (oldest revoked). `useDeviceLink` (page.tsx) links on login /
  foreground; an account switch unlinks the old user's token first; sign-out revokes it (raced with push release, 3 s). A 401
  makes the widget clear the Keychain and show 「打開暖暖 App 登入就能用」. 我的 → 「已連結的裝置」 lists tokens (`GET /api/device-tokens`)
  and cancels one (`DELETE /api/device-tokens/[id]`); cancelling **this** phone sets `localStorage nuannuan_device_link_off:<uid>`
  so it isn't re-linked automatically, and a 「按這裡讓它們能用」 row turns it back on. Privacy policy `#widget`.
  Apple Developer setup the owner does by hand (App Group `group.com.nuan55.app`, widget App ID, Keychain Sharing): `docs/iPhone-App上架步驟.md` §2-2.
  **Simulator test (2026-12-15, iOS 27 simulator, fake API server via a temporary `NuanAPIBase`)**: gallery shows 「暖暖今天」;
  medium + small widgets render live data; 已吃 and 👋 update the server and the widget at once; the 我吃藥了 / 報平安 shortcuts run
  from the 捷徑 app (second 我吃藥了 → 「還不到吃藥的時間」); a server-side revoke and sign-out both turn the widget into the 「打開暖暖
  App」 state and clear the Keychain. **Not testable without a device / signed build**: spoken Siri, real provisioning of the App
  Group + Keychain group, and iOS's widget refresh budget (the 30-min timeline is a request, not a promise).
- **Apple Watch＋通知上的按鈕＋本機吃藥提醒（no SQL; uses the device tokens above）**:
  **Notification buttons**: categories `NUAN_CHECKIN` (action 「👋 報平安」) and `NUAN_MED` (「✅ 已吃」), registered on iPhone and
  watch (`ios/App/Shared/NuanNotifications.swift`, `NuanNotify`). Both run in the background with the device token
  (`NuanAPI.checkin` / `NuanAPI.take`) and post a 「✅ …」 result notification (`nuan.result.*`). The server only adds
  `aps.category` (`PushPayload.category` → `buildApnsPayload`); today only the check-in reminder sets it
  (`checkinReminderPush()` → `CHECKIN_PUSH_CATEGORY`). Web Push ignores it. Capacitor's bridge owns the
  `UNUserNotificationCenter` delegate, so `NuanNotificationDelegate.swift` wraps `bridge.notificationRouter`: our categories /
  `nuan.med.*` / `nuan.result.*` are handled natively, everything else is forwarded (so push taps still reach
  `@capacitor/push-notifications`). It is installed early in `AppDelegate` (an action can launch the app in the background before
  the web view exists; responses before the router is known are queued) and again in `MainViewController`.
  **吃藥提醒 = local notifications planned by the iPhone, no server push** (decided 2026-12-15): `planMedicationReminders`
  (`src/lib/medication-reminders.ts`, pure + tested) turns `profile.medications` into ≤60 reminders over 7 Taipei days (iOS keeps 64
  pending; the rest is for others), skipping `reminder_enabled: false`, past times and today's doses already taken
  (`isDoseTaken`). Ids `nuan.med.<day>.<HH:MM>.<medicineKey>`; `medicineKey` = FNV-1a hex of `name|added_at`, computed the same way
  in `MedicationReminders.key` (Swift) — keep them identical (test vector `"a|"` → `4f2508f0`). `useNativeMedicationReminders`
  (page.tsx) calls `NuanReminders.schedule` (`NuanRemindersPlugin.swift`: removes our pending requests, adds the new ones;
  needs notification permission, otherwise schedules nothing) whenever the list or `taken_times` change and when the app comes back
  to the foreground; sign-out calls `clear`. A dose taken from a notification, the widget, Siri or the watch is written to
  `TakenLocally` (App Group, today only) and its reminder removed, so a stale web profile can't bring it back before the next
  reload. 「已吃」 on a reminder checks the reminder is for today and for the linked user. Reminders show the medicine name
  (like the home widget). **iPhone notifications appear on the watch automatically while the iPhone is locked**, with the same
  buttons — the watch app registers the same categories and handles the actions itself.
  **watchOS app** `NuanWatch` (`ios/App/NuanWatch/`, single-target watch app, bundle `com.nuan55.app.watchkitapp`, watchOS 10+,
  embedded in App via 「Embed Watch Content」) + complications `NuanWatchWidgetExtension` (`ios/App/NuanWatchWidget/`, bundle
  `…watchkitapp.widget`, accessoryCircular/Rectangular/Inline/Corner — counts only, never medicine names; tapping opens the app).
  The app: big 「👋 我今天很好」 / 「報過平安了」, today's untaken doses with 「✅ 已吃」, today/tomorrow 回診, haptic on success; not
  linked → 「請在 iPhone 打開暖暖 App」. It calls the same `/api/device/*` routes as the widget with **its own token**
  (`kind: "watch"`), handed over by the iPhone: `syncWatchLink` (device-link.ts, after the iPhone link) → `DeviceLink.watchStatus`
  (paired + app installed) → `POST /api/device-tokens {kind:"watch", label:"Apple Watch"}` → `linkWatch` → `WatchLink.swift`
  (`WCSession.updateApplicationContext({link:{token, tokenId, userId}, at})` — delivered even if the watch app is closed) → the
  watch stores it in its own Keychain (`PhoneLink` in `NuanWatchApp.swift`). Unlink (`{unlink, at}`; sign-out, account switch,
  「我的 → 已連結的裝置」 cancel) → the watch self-revokes with `DELETE /api/device` and clears; the iPhone also revokes by id, so
  either side alone is enough. A 401 on the watch clears it and tells the iPhone (`{unlinked}`), which re-issues on the next app
  foreground. 已吃 on the watch tells the iPhone (`{took}` → `TakenLocally` + remove that reminder + reload widgets). Cancelling the
  watch row sets `nuannuan_watch_link_off:<uid>`; the 「Apple Watch — 按這裡讓手錶能用」 row turns it back on.
  Owner's Apple Developer steps: `docs/iPhone-App上架步驟.md` §2-3. Privacy policy `#widget` covers the watch and reminders.
- **手錶健康事件通知家人（iPhone reads, never the watch; needs `supabase/add-watch-health-events.sql`, applied to production
  2026-12-15）**: Apple Watch writes falls (`numberOfTimesFallen`), `highHeartRateEvent`, `lowHeartRateEvent` and
  `irregularHeartRhythmEvent` into the iPhone's Health app. `HealthEvents.swift` (iPhone app only) keeps one `HKObserverQuery` per
  type + `enableBackgroundDelivery(.immediate)` (entitlement `com.apple.developer.healthkit.background-delivery`; observers are
  re-attached in `AppDelegate` because delivery can launch the app in the background), reads new samples with
  `HKAnchoredObjectQuery` (anchors in the app's UserDefaults, first run looks back 7 days) and posts them with **the iPhone's device
  token** to `POST /api/device/health-events` (watch tokens get 403). Anchors move only after a 2xx; a run whose Keychain link belongs
  to another user sends nothing. The server (`watch-health-events.ts` pure + tested, `…-server.ts`) normalises (4 kinds, UUID,
  ≤30 days old, ≤50 per call), stores `watch_health_events` (unique `user_id, source_uuid`, server-only RLS, deleted after 90 days
  by `cleanup-uploads`) and, for new rows **≤24 h old**, claims `notified_at` then pushes one neutral message
  (`watchEventPush`: 「王美玉的手錶記錄到心跳比較快」／「…今天下午 2:05，沒在活動時心跳超過每分鐘 120 下，可以打個電話關心一下。」,
  times in Taipei, no diagnosis, falls add 「這不是緊急求救；真的緊急請打 119」, deep link `/?open=caregiver`) to family with
  `permissions.watch === true` **and** `permissions.alerts !== false` (`familySeesWatchEvents` / `watchEventTargets`; missing `watch` =
  off). 家人狀況 shows 「⌚ 手錶最近的紀錄」 (`FamilyWatchEvents`, `GET /api/family/watch-events`, last 14 days incl. old ones that
  were only recorded; same permission rule; missing table → empty). Opt-in per family member,
  default off: the 家人共享 card has 「手錶記到跌倒、心跳異常時通知」, and `WatchEventsConsent` (inside the Apple Health card) asks once
  after connecting Apple Health. The web side only tells the phone to start/stop (`watch-events-client.ts`: `alignWatchEvents` on
  login/foreground/permission change; the HealthKit sheet for the 4 types appears only when the elder turns it on in the app — automatic
  alignment only enables phones already asked). Sign-out and 「取消連接 Apple 健康」 call `disableWatchEvents`.
  **Limits**: Health data is encrypted while the iPhone is locked, so events go out after the next unlock (can be tens of minutes); iOS
  only delivers in the background when 「背景 App 重新整理」 is on; Apple's own fall detection is what calls 119. The simulator can write
  a fall but not heart events (Apple-only types) — tested 2026-12-15 with a temporary write method: the observer posted within 30 ms,
  re-reading sent nothing twice, a missing/other-user link sent nothing and resent after relinking, `disable` stopped it.

### 後台（/admin）手機版
- Admin pages keep their desktop styles inline; below 768px `src/app/admin/admin.css` overrides them via
  `adm-*` classes (with `!important`, since inline styles win otherwise): `adm-header`, `adm-grid-2`
  (2-col form → 1 col, `span 2` children reset), `adm-stats` (→ 2 per row), `adm-split`, `adm-card` /
  `adm-card-row` / `adm-card-thumb` / `adm-card-actions`, `adm-row-wrap` + `adm-row-tools`, and every
  `<table>` is wrapped in `.adm-table-scroll` (scrolls sideways). The layout swaps the sidebar for a
  sticky top bar + ☰ drawer. New admin pages should reuse these classes.

### 介面：首頁就是生活羅盤（2026-11-30 改版）
- Why (owner asked elders: 「找不到功能、不好上手」; production `app_events` agreed — 20 of 29 non-admin users opened the
  app and did nothing else): the home used to open on the calorie ring and the features sat behind a 4th tab.
- Bottom nav = 首頁／飲食／📷 拍餐點／問暖暖／我的 (`Tab = "home" | "diet" | "profile"`). 「問暖暖」 is a button, not a tab
  (opens the ask subpage; if `ask` is switched off the slot becomes 「全部功能」). The old 日記 and 功能 tabs are gone.
- **Home** (`home-screen.tsx`): greeting → 報平安 in its short form (`DailyCheckinCard only="active" compact`: one
  button, or one line once done) → 「今天想做什麼？」 `LifeCompass` (five categories + 問暖暖 in the middle) → today's
  other urgent things, only when present (today/tomorrow appointment, birthday within 3 days, 家人狀況 if caring, 今天還沒
  吃的藥 — first 2, rest behind 「還有 N 個」) → 「🔎 找不到？打字或用說的」 (`searchMenu`, rows inline; nothing found →
  問暖暖) → 「📋 看全部功能」 → one-time offer cards (報平安 offer = `only="offer"`, 天氣), 暖暖提醒, 在地好康, upgrade cards.
  **Nothing else may go above the compass** (review finding on PR 103: check-in + 家人狀況 + medicines stacked above it
  pushed the whole compass off a 320×640 large-font screen). Measured there: 108 px to spare without the check-in
  button, 3 px with the button and its 「過了…」 line — so even the compass hint (「👆 按一個看看」) sits below it.
- **Compass buttons must look pressable** (owner, 2026-11-30: white tiles with a thin border on a diagram with spokes
  read as labels — elders didn't know they could press them). Each one is a raised key like the app's orange buttons:
  tinted fill + 3 px border + a darker bottom edge, sinking 4 px on press (`.compass-btn` in `globals.css`, which also
  owns the positioning `translate` so `:active` can change it; colours via `mixHex` in `life-compass.tsx`, not
  `color-mix` — old Android WebViews). No spokes from the centre, the ring is a faint dotted line. The 5 px edge is part
  of the first-screen budget (2 px to spare in the worst case above).
- **Tapping a category opens a whole page** (`category-screen.tsx`, state `category` in `page.tsx`; the bottom nav stays
  and 首頁 closes it): big 「回首頁」, one `FeatureRow` per line, a category's `less` items under 「比較少用的」, 「沒有想找的？
  問暖暖」 at the bottom. `category="all"` = 全部功能 in the same categories. Opening a feature puts its subpage on top, so
  going back returns to the category page. `HomeScreen` stays mounted (`hidden`) while a category is open — its cards
  don't refetch and the scroll position is kept.
- **飲食 tab** (`diet-screen.tsx`) = the old home's calorie ring, 暖暖的建議, 今天三餐, 記錄運動／每週報告, with a
  今天｜這週日記 switch (the old 日記 tab, `HistoryScreen`). Saving a meal lands here.
- **One taxonomy only**: `src/lib/feature-menu.ts` — `MENU_ITEMS` (label/emoji/desc/`keywords`), `MENU_CATEGORIES` =
  `COMPASS_CENTER` (問暖暖／跟暖暖聊聊／拍照問暖暖) + `COMPASS_DIRECTIONS` (the book's SMART RADAR five directions, colours
  from `BLUEPRINT_DIMENSIONS`, plain labels S 家人朋友／M 回憶故事／A 出門運動／R 健康平安／T 學新東西, ≤ 4 characters so they
  fit a compass button). `items` ≤ 5 per category, extras go in `less`. The SMART letters are no longer shown in the app
  (book only). `MENU_GROUPS`, 首頁「常用」 (`pickFavorites`, per-device usage) and `FeaturesScreen` were removed: 常用 kept
  moving and the two taxonomies put the same feature in different places.
- `page.tsx` builds `menuActions` (`MenuActions`, one function per id; **undefined = hidden**, e.g. switched off in
  /admin/plans; tier-gated items stay visible and `requireFeature` shows the upgrade prompt).
- Compass geometry: `compassLayout(n)` (units = % of the compass width; tested): every button the same size with its
  centre **on** the ring, nothing sticks out, equal gap above and below. Categories with no available item are dropped
  and the rest are spaced evenly. Text shrinks with the compass (`fit()` uses `100vw`, not container-query units, for
  old Android WebViews); 4 × the label ratio must stay below the button width.
- **問暖暖 knows where things are**: `buildAskSystemPrompt` rule 8 lists the categories from the registry (so answers say
  「在首頁點『健康平安』，再點『血壓血糖』」) and rule 9 stops it from offering to record data in chat (it used to say 「告訴我，
  我幫你記下來」). Under the latest answer `AskScreen` shows up to 2 「打開「○○」」 buttons for features named in the question
  (`menuMentions`: the question must contain a feature's label/keyword; not in book-practice threads).
- **Click tracking** (`trackEvent` → `app_events`): `home_category {key}`, `menu_open {id, from: search|category|all|ask|nav,
  category?}`, `nav_tab {tab}`. Compare before/after with these — nothing recorded which feature was opened before.
  They are shown in 後台 → 使用與錯誤 → 「首頁點擊」 (`summarizeClicks` in `src/lib/admin-clicks.ts`, pure + tested; names come
  from the menu registry): people who opened the app / pressed a category / opened a feature / did nothing else (only
  `app_open`), clicks per category and feature, features nobody opened, where features were opened from, bottom tabs.
  **Admins are left out** (`profiles.is_admin`) and the section never counts anything before `CLICK_TRACKING_START`
  (the compass went live 2026-11-30 10:00 Taipei — earlier days have no click events, so everyone would look idle).
  `/api/admin/telemetry` reads `app_events` in pages of 1000 (Supabase's default cap per request — a bigger `.limit()` doesn't raise it).
- **Adding a feature**: add a `MenuId` + `MENU_ITEMS` entry (+ `keywords` people might say), put it in exactly one
  category (a test checks), add its action in `menuActions`. Don't add another `NavCard` to the home screen and don't
  add feature rows to 我的 (它只放資料和設定).

- **Screens load on demand** (2026-12-01; home first load 476 kB → 228 kB gzip): `page.tsx` statically imports only
  首頁／飲食／類別頁／我的／登入. Every other screen and sheet is `lazyScreen(() => import(…))`
  (`src/components/lazy-screen.tsx`, loader in `src/lib/lazy-loader.ts`): 「打開中…」 while the chunk loads; on failure
  「這一頁沒有打開」 + 再試一次, and after a second failure 重新整理 (after a deploy the old chunk files are gone — only a
  reload helps). 3 s after the home appears the screens are fetched one by one in the background (`LAZY_SCREENS`, most used
  first; skipped when the phone has Save-Data on), so a tap normally doesn't wait. **Add new screens to `page.tsx` with
  `lazyScreen` and to `LAZY_SCREENS`, never as a static import.** `chapter-opening.ts` (the whole book, ~90 kB gzip) must
  not be imported by `page.tsx` or anything the home imports statically — `loadChapterHint` imports it only for
  `?from=chapterXXXX` links (types are fine). Check with `npm run build` (the `/` row) after touching home imports.
  Local `next build` fails in the main checkout because of the untracked 「… 2.tsx」 Finder copies — build in a worktree.

### 在地好康（`subpage "deals"`, `supabase/add-partner-campaigns.sql`; no AI）
- Partner campaigns are managed at `/admin/partner-campaigns`. Feature `partner_offers` (default 免費版 since 2026-12-15; production `app_settings` already had it at free from 2026-12-11). Since 2026-12-15
  they have their own page (`DealsScreen`): 首頁 → 出門運動 → 在地好康 (menu id `deals`; 研學護照 moved to that category's
  `less` to keep `items` ≤ 5), search keywords 好康／優惠／折扣…, deep link `/?open=deals`.
- The home screen only shows **one entry card** (「在地好康・今天推薦：○○・看全部 N 則」 → opens the page, `menu_open
  {id: deals, from: home}`); it never lists deals itself, so more deals don't push anything down. The highlight rotates
  daily among the first `HOME_HIGHLIGHT_POOL` (3) deals (`dailyHighlight`, Taipei day) — `src/lib/partner-deals.ts`, tested.
- `GET /api/partner-campaigns` returns up to `PARTNER_DEALS_MAX` (100) live campaigns, those whose `tags` match the user's
  `chronic_conditions` first (`sortDeals`), otherwise admin priority then newest. Impressions: the home card records one
  for the highlighted deal; the page records each card once per visit when it scrolls into view (`PartnerCampaignCard
  onSeen`, IntersectionObserver). Clicks are recorded on the page and open `cta_url` in a new tab.
- Market-research ideas not built yet: county filter (deals have no county column yet), categories, a detail page before
  the external link, saving/sharing a deal, a weekly digest push.

### 55+ LINE 官方帳號（加好友連結, no SQL）
- The account is called 「55+」 (owner, 2026-12-15) — UI text says 「加入 55+ 的 LINE 好友」, never 「暖暖好友」. `LINE_OFFICIAL_URL` (`src/lib/line-official.ts`, https://lin.ee/NLWQ4lNn) — unrelated to LINE 登入. `LineOfficialCard`
  (green 「＋ 加好友」 `<a target=_blank>`, `trackEvent("line_official_click", {from})`) sits at the bottom of 我的 (above 登出)
  and at the bottom of 在地好康; /faq 「找我們」 has a text link. Shown in the iPhone App too (it is not a login or payment).
  Home also has one, `dismissible`, near the bottom (after the 在地好康 entry card, never above the compass): it hides for
  good on that device after 「＋ 加好友」 or 「不用了」 (`localStorage nuannuan_line_official_done`; it renders nothing until
  that is read, so no flash); events `line_official_click {from: home}` / `line_official_dismiss`.

### 首頁新年賀卡（2027, no SQL, temporary）
- `NewYearCard` (rules in `src/lib/new-year-card.ts`, tested): the 55plus.ai greeting image (`public/greetings/newyear-2027.jpg`) + text + 「知道了」
  (`localStorage nuannuan_newyear_2027_done`). Shown on the **web only** until 2027-01-07 Taipei; hidden in the iPhone App (owner, 2026-12-31:
  App Review is in progress and the card's brand is 55plus.ai, not the app name). Sits below the compass, urgent items and search.
  Events `new_year_card_shown` / `new_year_card_dismiss`. Safe to delete the component, lib, image and this note after 1/7.

### 常見問題（`/faq`, no SQL, no AI）
- Public page (no login — people stuck at login can read it; family can pass the link around), written for elders and
  family. Content lives in `src/lib/faq.ts` (`FAQ_SECTIONS`; blocks `p` / `steps` / `table`); tables with more than two
  columns render as one small card per row (a 5-column table needs sideways scrolling at 320 px). Entry points: 我的 →
  使用設定 → 常見問題 (help, next to 重新看教學 — not a feature row) and 「一直收不到？看常見問題」 under the OTP box
  (`/faq#otp`). Item ids are URL anchors — don't rename them.
- **iPhone App version**: the page reads the User-Agent (`isIosAppUserAgent`) and shows `faqFor(true)`: the 方案與付款
  section is dropped and items with an `ios` variant use it (`ios: null` hides an item), so the App never mentions
  prices, tiers, payment, 兌換碼 or LINE／Google login. `faq.test.ts` fails if any of those words appear in the App
  version — keep it passing when editing answers.
- Numbers (quotas, prices) are copied from the `plan-settings.ts` defaults and `subscription_plans`; change both when
  they change. 「找我們」 uses `SUPPORT_EMAIL` (same address as /privacy and /terms). The source document is 「暖暖 55+ 常見問題」 (2026-12-08).

### 第一次打開的帶路（`FirstTour`, no SQL, no AI）
- Replaces the old diet-focused slide show (`onboarding-screen.tsx`, removed — it also mentioned 專業版, not allowed in the iOS
  app). On the home screen a spotlight walks through the **real** buttons: 歡迎 → 報平安 → 羅盤 → 中間的問暖暖 → 📷 拍餐點 →
  🔎 找不到 → 結束. Targets are `data-tour="checkin|compass|ask|camera|search"`; a target that isn't on screen (no check-in
  card, `ask` switched off) is skipped, and 拍餐點 is skipped when the user's tier can't use `ai_photo` (never point an elder
  at an upgrade prompt). Steps, texts and placement are in `src/lib/first-tour.ts` (pure, tested).
- Shows **once per account per device** (`localStorage nuannuan_tour_done_<uid>`, written when it closes) ~0.9 s after the
  home screen is idle (no category/subpage/modal/sheet/toast open). 「我的 → 重新看教學」 replays it on the home tab.
  Closing it scrolls the compass into view (the last line says 「現在按一個大按鈕試試看」).
- **Must fit 320×640 with large font**: the compass is ~240 px tall there, so targets are scrolled to the top
  (`[data-tour] { scroll-margin-top }`, instant scroll — no smooth scroll or CSS transition, they freeze in background
  tabs) and the card goes below (`placeCard`; the bottom-nav camera gets it above). That is why targeted steps keep the
  title ≤ 8 and the body ≤ 12 characters (a test checks) and only the first/last card has the mascot. Measured there:
  no step's card overlaps its spotlight.
- 念給我聽 = speechSynthesis, spoken from the button click (browsers need a gesture); 🔇 is remembered in
  `nuannuan_tour_voice`. Esc or 「跳過」 closes it. Events: `tour_start {from: auto|profile}`, `tour_step {step}`,
  `tour_skip {step}`, `tour_done`.

### 家人每日語音留言（`subpage "voice-notes"`, needs `supabase/add-family-voice-notes.sql` + VAPID; no AI）
- Why: production showed most elders open the app and do nothing; a short voice from a daughter/son is a reason to
  open it every day. Feature `family_voice` (free), limit `family_voice_daily` (3 per family member **per elder** per
  Taipei day, the **recording family member's** tier) in 方案與次數.
- **Family** (家人狀況 → each elder card → 「💌 每天錄一句話給○○」, `FamilyVoiceRecorder`): record ≤60 s
  (`useVoiceRecorder`), listen once, 送出 → `audioPayload` → `POST /api/family/voice-notes/[elderId]` (accepted
  `family_links` only, any permissions — it's a message, not the elder's data; not a family member → 404). The server
  converts to m4a (`prepareClip`: ≥1 s, RMS silence check, like voice comments), stores it in the **private** bucket
  `family-voice` at `{elder}/{id}.m4a` and pushes the elder 「💌 小美錄了一句話給你」 (`/?open=voice-notes`; the name is
  the elder's own `family_name` for that person). The daily limit is checked before converting and enforced again
  after insert (`addVoiceNote`: insert, list today's rows oldest first, keep only the first N — concurrent sends can't
  exceed it). The card lists the last 3 notes of the last 7 days: 「還沒聽」／「媽媽今天 9:30 聽過了」, the elder's ❤️ and
  their recorded reply.
- **Elder**: home `FamilyVoiceHomeCard` sits **first under the compass** (never above it) and only appears when a note
  from the last 3 days is unheard (`homeVoiceNotes`). One big ▶️ (`VoicePlayButton`); the first play posts
  `{action:"heard"}` (claims `heard_at` with a conditional update → one 「👂 媽媽聽了你的語音留言」 push to the author).
  After listening the card stays and offers 「❤️ 回一個愛心」 and 「🎙️ 錄一句話回去」 (no name in the button: 「小美（女兒）」 wrapped them to 3 lines at 320 px + large font) (one each per note, both
  conditional updates). A voice reply uploads first to a fresh `{elder}/{id}-reply-<rand>.m4a`, then claims
  `reply_audio_path is null`; the loser deletes its own file (a crash in between leaves at most an unused file, never a
  note that can't be answered). Replies push the author with the same tag as the heard push, so the phone shows one
  notification per note; new-note pushes are tagged per note. Pushes to the author are only sent while the link is still
  accepted. 「家人的話」 (`VoiceNotesScreen`, menu 家人朋友 → 家人的話, deep link `/?open=voice-notes`) lists 30 days,
  with delete.
- Audio URLs are 1-hour signed URLs; notes and files older than 30 days are deleted by the daily `cleanup-uploads`
  cron (`cleanupOldVoiceNotes`, 5 s budget). Both routes trace ffmpeg in `next.config.ts`. Without the SQL the GETs
  answer 503 and both cards stay hidden.
- A note counts as heard on the audio element's `playing` event (sound actually started), not `play` — `play` fires
  before loading, so an expired URL would send a false 「聽了」.
- The home card refetches whenever `voiceRefreshKey` changes (login finished, back from a subpage/category/tab — the
  home stays mounted), when the app becomes visible again, and once when its signed URL fails to load (expired after
  an hour). Its first fetch can run before the session cookie exists (401) — without the key it would never show.
- Account deletion: `family-voice` is a `USER_PREFIX_BUCKETS` bucket (the elder's folder); a deleted family member's
  notes are removed file by file from `family_voice_notes.author_id` before the cascade drops the rows.

### 緊急聯絡卡（`subpage "emergency-card"`, no SQL, no AI）
- 首頁 → 健康平安 → 緊急聯絡卡 (deep link `/?open=emergency-card`, feature `emergency_card`, free); also 「我的緊急聯絡卡」 in the
  home 「求助」 sheet (`SosButton onOpenCard`). A red card for rescuers: name/age, 血型 (+ Rh 陰性), 過敏, 慢性病 and 目前用藥
  (read from `chronic_conditions` / `medications` — edited in 慢性病用藥, not here), 注意 (free text), up to 3 聯絡人, each with
  a `tel:` button, plus 119. 「🖨️ 印成小卡」 prints only `.emergency-print` at 9 cm wide with a dashed cut line
  (`body.printing-emergency`). The card is private: no share link; only family the elder allowed to 「幫我設定」 can see/edit it (家人幫忙設定).
- **Stored in the existing `profiles.emergency_contact` jsonb** (the column the SOS button already used):
  `{ name, phone, contacts: [{name, phone}], blood_type, rh_negative, allergies, note }`. `name`／`phone` always mirror the
  first contact (may be `""` when only medical info is filled). All rules are in `src/lib/emergency-card.ts`
  (`normalizeEmergencyInfo` reads old `{name, phone}` rows too; `toStoredEmergency`; limits in `EMERGENCY_LIMITS`; phones
  keep only digits `+ - #` and `telHref` needs ≥ 3 digits).
- `PATCH /api/profile` runs `mergeEmergencyPatch(existing, incoming)`: a payload **without `contacts`** is the old client
  shape (a stale tab, the old SOS sheet) → only the first contact is replaced, blood type / allergies / other contacts
  are kept; unknown keys are dropped. The SOS sheet saves with `withPrimaryContact` for the same reason — never PATCH
  a bare `{ name, phone }` from new code.
- The screen waits for `profile` before mounting the form (an empty form saved over real data otherwise). Rows wrap
  under their label when the value column is < 150 px (320 px + large font), phone numbers never break mid-number.

### 家人幫忙設定（family setup, no SQL, no AI）
- Why: most elders open the app and do nothing (see 首頁 notes); setting up 用藥／回診／緊急聯絡卡／報平安 was the elder's job.
  Now an accepted family member can do it from 家人狀況 → 「🛠️ 幫○○設定…」 (`FamilySetupScreen`).
- **Consent** = `family_links.permissions.setup === true` (`canFamilySetup`; a missing key = off, so existing links stay
  off until the elder agrees). The invite form ticks 「幫我設定」 by default (inviting is the consent moment); 家人共享 has
  a per-family toggle. A family member without it sees 「傳通知請○○同意」 → `POST /api/family/setup/[elderId]/request`
  pushes the elder `/?open=family-share&setup=<family user id>`, which opens 家人共享 with a 「讓○○幫我設定」 card on top
  (throttled 6 h per pair per instance — only to avoid nagging).
- Server: every `/api/family/setup/[elderId]/…` route goes through `loadSetupAccess` (`family-setup-server.ts`: logged
  in → accepted link `owner_id = elder, family_user_id = me` → `setup`; not family → 404, no consent → 403
  `needPermission`), then writes with the service role. `GET/PATCH /api/family/setup/[elderId]` reads/writes only
  `chronic_conditions`, `medications`, `alert_thresholds`, `emergency_contact` (`mergeEmergencyPatch`) and
  `notification_settings.daily_checkin` (`nextCheckinSetting`, keeps a pause) — never the whole profile. PATCH is an
  optimistic loop on `profiles.updated_at` like `/api/profile/medications`, and `mergeFamilyMedications` keeps the
  server's dose tracking (`taken_times`…; the elder presses 已吃, family can't) and only existing `photo_url`s.
  Appointments: `/api/family/setup/[elderId]/appointments[/id]` use the same `createAppointment` / `updateAppointment`
  / `deleteAppointment` as the elder's own routes (`clinic-appointments-server.ts`). Every change pushes the elder
  (`familySetupPush`, tag `family-setup-<elder>`; who = the name the elder gave that family member).
- Client: the elder's own screens are reused with a `ProfileBackend` (`selfBackend` / `familySetupBackend(elderId)` in
  `api-client.ts`): `ChronicDiseaseScreen` (`backend` + `elder`: the elder's plan decides medication reminders, no
  upgrade text, 已吃 is read-only, never `setProfileDirectly`), `EmergencyCardScreen` and `ClinicAppointments`
  (`backend` + `elderName`; no push subscription on the family's device). Clicks: `family_setup_open {part}`,
  `family_setup_checkin`, `family_setup_request {sent}`.

### 家人生日提醒（`subpage "birthdays"`, needs `supabase/add-family-birthdays.sql` + VAPID + `CRON_SECRET`; no AI）
- 首頁 → 家人朋友 → 家人生日 (deep link `/?open=birthdays`, feature `birthday_reminder`, free). The elder records name, 是你的誰
  (chips or free text), 國曆 or **農曆** month/day, optional 民國 birth year (stored as `birth_year` AD → 「46 歲生日」) and
  whether to remind. ≤ 50 per user (`family_birthdays`, server-only RLS; `GET/POST /api/birthdays`,
  `PUT/DELETE /api/birthdays/[id]`). Rules + texts are in `src/lib/birthdays.ts` (pure, tested); the server sends each row with
  `next = { date, days, age }` (`nextBirthday`), so screens never do calendar maths. Without the SQL the GET answers 503 and
  the screen says 「還在準備中」; the home card just stays hidden.
- **Lunar dates come from a table, not `Intl`** (`src/lib/lunar-calendar.ts`, 2024–2100): ICU's `chinese` calendar is off
  by a day in months whose new moon falls near midnight — Node 24 puts 春節 2027 on 2/7 and 2030 on 2/2 (really 2/6, 2/3),
  which would shift every 正月 birthday. The table was generated once (2026-11) with `lunar-javascript` 1.7.8 and compared
  day by day with ICU (only those months differ); the package is **not** a dependency. Rules: a leap month never counts
  (閏六月初一 is nobody's birthday), 三十 in a 29-day month is kept on 廿九, 國曆 2/29 is kept on 2/28 in common years.
  Past 2100 `next` is null and the row sorts last.
- Cron `/api/cron/birthday-reminders` (`0 23 * * *` = the 07:00 Taipei hour): for today (`day`) and today + 3
  (`ahead`, `BIRTHDAY_AHEAD_DAYS`) it asks `birthdayKeysFor(date)` which calendar/month/day values to look up (a test
  checks it agrees with `nextBirthday` for every day of two years), claims `reminded_day_on` / `reminded_ahead_on` = today
  (conditional update, so reruns don't double-send; date claims need no yearly reset) and pushes only the person who
  recorded it (`birthdayPush`, `/?open=birthdays`). Editing the date or turning 提醒 back on clears both claims.
- Home shows `UpcomingBirthdayCard` for birthdays within 3 days (`homeBirthdays`; one extra `GET /api/birthdays` per home
  load, like the appointment card). The screen offers 「打開通知」 when this device has no push subscription, and
  「🎁 做祝福影片」 on birthdays within 7 days → `saveGreetingSeed(name)` (sessionStorage) pre-fills 給誰 in
  `GreetingComposer` (read in the state initialiser, cleared in an effect — React dev mode runs initialisers twice).

### 旅遊地圖（`subpage "travel-map"`, needs `supabase/add-travel-map.sql` for manual marks — applied to production 2026-12-01; no AI）
- 首頁 → 回憶故事 → 旅遊地圖 (deep link `/?open=travel-map`, feature `travel_map`, free). The owner chose "去過的縣市足跡"
  over real map pins (no map service, no cost): Taiwan's 22 counties as a **tile grid** (`MAP_TILES` in
  `src/lib/travel-map.ts`, 4 columns: column 0 = 離島, 1–3 west→east, rows north→south; real outlines make 嘉義市／新竹市／
  基隆 too small to tap). Visited ones are orange; the header says 「走過 N／22 個縣市」 with a progress bar and
  `travelMapCheer`. Tapping a county shows why it is lit (which videos / tours) and 「✅ 我去過這裡」／「我沒去過」.
- Visited = manual marks ∪ auto-detected, **marks win** (`mergeVisits`): `travel_map_marks` (server-only RLS, one row per
  user + county, `visited` true = I went, false = switch off a wrong auto-detection). Auto-detection is computed on
  every load, never stored (`travel-map-server.ts`): finished, non-deleted `travel_videos` — `place`, `narration_text` and
  every spoken string inside `montage`／`yearly`／`mv` (`spokenStrings` skips paths/URLs) → `countiesInText`; and study
  tours the user checked in to (`weather_county`, else `guessCounty(meeting_point, title)`).
- `countiesInText` (`src/lib/weather.ts`) returns **all** counties mentioned and blanks each match before the next
  alias, so 「新北投」 is 臺北市 only. `COUNTY_ALIASES` also lists well-known spots (日月潭、阿里山、礁溪、綠島…); don't add
  ambiguous words (「池上」便當、「十分」好玩、「安平」、「大溪」) — they light the wrong county. The same list feeds
  `guessCounty` for study-tour weather.
- `GET /api/travel-map` → `{ visits (22, TAIWAN_COUNTIES order), canMark }`; `POST { county, visited }`. Without the SQL
  the GET still works with `canMark: false` (buttons replaced by a note) and POST answers 503. The SQL `county` check
  lists the 22 names — keep it equal to `TAIWAN_COUNTIES`. Auto-detection reads **all** of the user's videos and checked-in tours in pages (it is recomputed, so a
  cap would make an old county go dark after the next video). Share = plain text via `navigator.share` (no link, 「台」
  spelling). Tile text uses `min(var(--fs-base), 4.6vw)` so three characters fit a 62 px tile at 320 px + large font.
- **分享成一張圖** (`src/lib/travel-map-image.ts`, no server, no SQL): the bottom of the screen previews a 1080×1350 PNG
  drawn on a canvas in the phone — title 「○○的台灣足跡」 (profile `display_name`, ≤ 8 characters; none → 「我的」),
  「N／22 個縣市」, progress bar, the same tile grid (lit tiles get 「✓ 」) and 「暖暖 55+・旅遊地圖　YYYY 年 M 月」. Colours
  are hard-coded (the picture looks the same with large font / high contrast on). `mapImageSpec` is pure and tested;
  `renderMapImage` waits for `document.fonts.ready` (≤ 1.5 s) so Noto Sans TC is used. **The file is rendered as soon as
  the data arrives and again after every mark**, not on tap: iPhone only opens the share sheet inside the tap itself.
  Button = 「把這張圖傳給家人」 (`shareFile`, when `saveMode()` isn't `download` and `navigator.canShare({files})`) or
  「把地圖存成圖片」 (`downloadFile`); 「只傳文字」 stays as the second button and is the only one if the canvas fails.
  Not tested on real phones or in the Capacitor Android app (its `GallerySaver` plugin takes a URL, not a blob, so the
  app falls back to share-sheet-if-available, else download).

- **🌏 世界地圖（圖釘）** (needs `supabase/add-travel-pins.sql` — applied to production 2026-12-01; owner asked for "Google-Maps-style pins, worldwide" and chose
  the free open map over Google): the travel map screen now has two tabs, 🌏 世界｜台灣縣市 (world first; when
  `GET /api/travel-map/pins` answers 503 = SQL not run, the tabs are hidden and only 台灣縣市 shows).
  - Map: **MapLibre GL 4.7.1** (BSD) + **OpenFreeMap** tiles (`https://tiles.openfreemap.org/styles/liberty`, OpenStreetMap
    data, no key, no account, commercial use allowed per their FAQ). `src/components/world-pin-map.tsx` imports
    `maplibre-gl` dynamically (it is big; it stays out of the home bundle); rotation/pitch are disabled; big ＋／－／🌏(fit all)
    buttons; orange = saved, blue = the search result being looked at. No WebGL → `onFail` → list only. Pins are placed
    as soon as the map object exists (`ready`), not on `load` — `load` waits for every tile and took > 10 s on a slow
    connection; the 「地圖打開中」 overlay goes on `load` or after 8 s.
  - Adding a place: type a name (or dictate) → 「找」 → pick one result → optional one-line note → 「加上這個地方」.
    `GET /api/travel-map/search?q=` → `searchPlaces` asks **Nominatim** (OSM's free geocoder). Its usage policy: ≤ 1
    request/second, a real User-Agent, **no search-as-you-type** — so the server queues calls (≥ 1.1 s apart per
    instance), caches the same query 6 h, and the screen only searches on the button. Only the typed text is sent.
    `GEOCODER_BASE` points local tests at a fake server. If usage grows past what Nominatim tolerates, swap the geocoder
    in `askGeocoder` (results go through `parseGeocodeResults`, which also picks the Traditional half of OSM's 「简;繁」
    names with `pickVariant`).
  - `travel_map_pins` (server-only RLS): name ≤ 40, lat/lng (checked ranges), country, note ≤ 60; ≤ `PINS_MAX` 300 per user.
    `POST /api/travel-map/pins`, `DELETE /api/travel-map/pins/[id]` (own rows only). Rules in `src/lib/travel-pins.ts` (tested).
  - Not built yet: the shareable picture for the world tab (only text share), auto-pinning from travel videos, photos
    per pin.

### 今天天氣（`subpage "weather"`, needs `CWA_API_KEY`; no SQL, no AI）
- 首頁 → 出門運動 → 今天天氣 (deep link `/?open=weather`, feature `weather`, free). `GET /api/weather?county=` →
  `buildTodayWeather` (`src/lib/today-weather.ts`, pure + tested): the current 12-hour period big on top, the later
  periods (`periodLabel`: 今天白天／今天晚上／半夜到清晨／明天白天), 「適不適合出門」 (`outingVerdict`: 空氣 > 雨 > 熱 > 冷 →
  good／care／stay; it talks about **the next daytime period**, so opened at night it says 「明天…」, and the live AQI is
  only counted when that period is the current one), 穿什麼 (`clothingAdvice`), the same weather health tip as the
  morning push (`weatherHealthTip`, kidney → never 「多喝水」 via `weatherAdviceFor`) and an AQI card when
  `MOENV_API_KEY` is set (plain labels `AIR_PLAIN_LABEL`, not 「對敏感族群不健康」). 「🔊 念給我聽」 = speechSynthesis.
- County: the screen remembers it per device (`localStorage nuannuan_weather_county`); with none the server falls back
  to the county saved for the morning push; with neither it answers `{ weather: null }` and the screen shows the
  22-county picker. Data is the same cached source as the push (30 min per county per instance), so it costs nothing.
- **The entry is hidden until the server has `CWA_API_KEY`**: `/api/plan-settings` returns `services.weather`
  (`isWeatherConfigured()`), `page.tsx` keeps it in `weatherReady` and leaves `menuActions.weather` undefined
  otherwise. Production got its `CWA_API_KEY` on 2026-11-24 (Vercel project `55-health`, Production only, sensitive — Preview
  deployments have none, so the entry stays hidden there); before that `GET /api/daily-weather` answered
  `available: false` and nobody had ever been asked for a county, i.e. the morning weather push had never run either.
  `MOENV_API_KEY` is still not set (no air card, no air line in the push). Env changes need a redeploy. The screen also offers 「🔔 每天早上 7 點告訴我」 (`saveDailyWeather`) when the push isn't on yet.
- Small screen + large font: every text chunk in the forecast rows is `nowrap` inside a wrapping flex row, and the big
  temperature uses `min(var(--fs-2xl), 10.5vw)` — checked at 320 px with `data-fs="lg"`.

### 數位名片（`subpage "business-card"`, needs `supabase/add-business-cards.sql`）
- 首頁 → 家人朋友 → 數位名片 (deep link `/?open=business-card`, feature `business_card`, free, no AI). One card per user in
  `business_cards` (server-only RLS): 名字／稱呼／一句介紹（≤100, dictation）／興趣（「、」separated → chips）, a photo in the
  **public** bucket `business-cards` (`{user}/{uuid}.jpg`, random path, the old file is deleted on replace; no select
  policy; uploaded with `cacheControl: 3600` so a removed photo leaves the CDN within an hour — the CDN keeps deleted
  files until it expires), phone／LINE ID or line.me link／email, and ≤3 精選作品 (`works` = `[{kind: video|story, id}]`).
  All rules are in `normalizeCardInput` (`src/lib/business-card.ts`); the server also keeps only works the user owns
  that still exist (`ownedWorkRefs`), and re-checks them every time the card is shown. Audio-only stories (empty
  body) are never offered or shown; the editor's list = the latest 30 of each kind **plus** whatever is already on the
  card (`loadWorkChoices(…, selected)`), so an older pick can still be removed.
- **Privacy**: contacts are hidden by default (`show_*`, and an empty field can never be shown); no address or age
  fields. The card has no link until the elder presses 「開始分享」 (`is_public`); 「停止分享」 hides it, 「換新連結」
  replaces `slug` (12 chars, no 0/o/1/l) so old links/QRs stop working. Picking a story that was not 「給家人看」 shows a
  warning — its full text goes on the card.
- Share page `/c/<slug>` (`src/app/c/[slug]/page.tsx`, `noindex`, `openGraph` = 「王美玉（美玉阿姨）的名片」 + intro +
  photo) renders `BusinessCardView` — the in-app preview uses the same component and `toPublicCard`, so the elder sees
  exactly what others see. Video works link to `/v/<id>`; stories expand inline. 「存到手機通訊錄」 =
  `/c/<slug>/vcard` (`buildVCard`, public contacts only). The app shows the QR (`qrcode`, URL from
  `NEXT_PUBLIC_APP_URL`), 「用 LINE 傳給朋友」 (`navigator.share`) and 「印紙本」 (`body.printing-card`).
- **名片樣子** (needs `supabase/add-business-card-design.sql`: `theme` + `layout` text columns): 改名片 → ⑥ 名片樣子
  (or 「🎨 換樣子」 on the card screen) picks 直式／橫式 (`CARD_LAYOUTS`; 橫式 = photo left, text right, like a printed
  card) and a color (`CARD_THEMES`: 暖橘 default = the original look, the four book-part colors from `book-palette.ts`,
  喜氣紅, 素雅灰; a test keeps every `deep` ≥ 4.5:1 on white and on `paper`). Unknown values fall back to the default
  (`cardTheme` / `cardLayout`). `BusinessCardFace` is the top card (also the live preview in the editor); the share
  page background is the theme's `paper`. Without the SQL, `withDesign` in `business-card-server.ts` sees the missing
  column (42703 / PGRST204), retries without `theme, layout` and skips them for 5 minutes — cards keep working in the
  default look and a chosen look just isn't saved.
- **2026-12 強化（依市場調查；no SQL）**: in Taiwan "taking a card" mostly means adding LINE, and the card is handed over
  face to face. ① 「📱 當面給對方掃」 opens a full-screen white QR (name + QR `min(100%, 50vh, 420px)`, Screen Wake Lock while
  open; outer scroller + inner `margin:auto` so 320×640 + large font starts from the top instead of clipping the name).
  ② LINE: the field takes the personal **add-friend link** (LINE → 主頁 → 加入好友 → 行動條碼 → 複製連結); `pickLineLink` keeps
  only the line.me／lin.ee URL when a whole invitation sentence is pasted (client `onValue` and server, before the 80-char
  limit); a bare ID still works but shows a warning when shared (the owner must enable 「允許利用 ID 加入好友」, and
  `line.me/ti/p/~ID` is not an officially documented format). On the card 「加我 LINE」 is the first contact button.
  ③ 「存到手機通訊錄」 has a line saying what to press next, and the vCard NOTE ends with 「（從暖暖數位名片存的）」.
  ④ The share page always shows a 165 anti-scam line. **Not done on purpose**: vCard `PHOTO` embedding (iOS／Android import
  is reported flaky — needs real-device tests first), Wallet passes, NFC, view statistics.
- **名片夾** (needs `supabase/add-business-card-saves.sql`; applied to production 2026-12-01): the share page has
  「📥 收進我的名片夾」 → `/?open=business-card&save=<slug>` (`cardSaveLink`). `page.tsx` moves the slug to sessionStorage
  (`savePendingCardSave`, survives the login screen and the LINE-login redirect, like the stamp token), strips it from
  the URL and opens the card screen once logged in; `BusinessCardScreen` takes it (`takePendingCardSave`, once), calls
  `POST /api/business-card/saved {slug}` and opens that card with the 「📍 在哪裡認識的？」 field. The screen has a
  我的名片｜名片夾 switch (hidden while editing or with one card open; hidden entirely when the GET answers 503 = SQL not
  run). `business_card_saves` (server-only RLS, one row per saver + card owner, ≤ `SAVED_CARDS_MAX` 200) stores **no card
  content** — only the slug at save time, the name shown then (`saved_name`) and the saver's own note (`met_note` ≤ 60).
  List and detail read the owner's current card and show it only when `savedCardAvailable`: still public **and the slug
  is unchanged** — so 「停止分享」 and 「換新連結」 also cut off people who had saved the card (they keep the name + their
  note; saving the new link again updates the same row and keeps the note). Own card → 400 `own`; unknown / private
  slug → 404. Rules in `src/lib/card-holder.ts` (tested), queries in `card-holder-server.ts`, UI in
  `src/components/card-holder.tsx`. Not built yet: 「也把我的名片給對方」 (needs a notification to the owner — think about
  spam first) and linking a saved card to 家人生日.
- Without the SQL: `GET /api/business-card` answers 503 (screen says 「還在準備中」) and `/c/<slug>` says the card isn't
  public. The local `supabase` CLI binary is killed by macOS on the dev Mac (exit 137), so the SQL was checked in a
  plain `postgres:16-alpine` container with stub `auth.users` / `storage.buckets`.

### 動動腦（腦力小遊戲, `subpage "brain"`, needs `supabase/add-brain-games.sql`）
- 首頁 → 學新東西 → 每日一題 (deep link `/?open=brain`, feature `brain_game`, free, no AI). Questions are generated in
  `src/lib/brain-games.ts` from a seed: **每日一題 is the same for everyone that Taipei day** (`dailyQuestion(day)`,
  seed `brain:<day>`), the kind rotates daily (`dailyKind`: 算錢／記數字／找不同／成語填空／數字規律); practice questions use
  a random seed and are never recorded. All answers are big multiple-choice buttons; 記數字 shows the number for
  `MEMORY_SECONDS` first; 🔊 reads the prompt with speechSynthesis. Generators are checked for 300 seeds per kind in tests
  (unique options, valid answer index) — keep that test passing when adding idioms or kinds.
- `brain_game_plays` = one row per user per Taipei day (`POST /api/brain` upserts with ignoreDuplicates, kind taken from
  the server's day, so only the first answer counts). `loadBrainStats` → streak (`brainStreak`, today optional) and
  totals; achievements `brain_first`／`brain_streak_7`／`brain_30` (category `brain`). Without the SQL the GET answers 503
  and the screen still plays, just without recording.

### 後台「每月成本」（`/admin/costs`, needs `supabase/add-cost-tracking.sql`）
- AI cost per month and per feature from `ai_usage` (`src/lib/admin-costs.ts`): rows with `metadata.platform_cost`
  (lk888 video／TTS／Suno／voice: the real 算力 the platform charged) count as **actual**; token-only rows (Gemini via
  lk888) are **estimated** with lk888's own per-model prices — `GET /v1/skills/models/{model}/pricing` (算力 per 1M
  tokens, median of the key's usable 按token channels, cached 6 h; `FALLBACK_TOKEN_RATES` if unreachable). Google-direct
  rows (`metadata.provider = google`, no lk888 price) use `cost_usd` × (USD→NT$ ÷ 算力價格); fixed-price calls without
  tokens are in `FIXED_CALL_POINTS` (voice clone 0.1). Failed and `reserved` rows cost 0. Endpoint → 中文功能名 in `FEATURE_LABELS` (add new AI endpoints there).
- **Real monthly spend**: `GET /v1/skills/balance` → `{ balance, api_key_quota.used }` (read-only, free). Cron
  `/api/cron/lk888-snapshot` (15:00 UTC = Taipei 23:xx) and every page load upsert one row per Taipei day into
  `lk888_usage_snapshots`, so **a row = the last value seen that Taipei day (end of day)**. `lk888MonthUsed` = last
  in-month row (or live now) − the previous month's last row; null if any value in that window decreases (key rotated). The page uses that for the AI total when it covers the whole month, otherwise the itemized sum, and
  shows both as 對帳. `daysLeft` = balance ÷ last-7-day average.
- Settings in `app_settings` key `costs` (`normalizeCostSettings`): 1 算力 = NT$ (default 4.8 = NT$96／20 點), USD→NT$,
  金流手續費 %, fixed monthly costs (default Vercel Hobby 0 + Supabase Free 0 — production is on both free plans as of
  2026-11; change to 20 / 25 USD in the page after upgrading). Revenue = basic/pro profiles (not admins) **with a
  `stripe_customer_id`** × `subscription_plans.price_monthly_twd` — an estimate; admin-granted tiers (no Stripe id) are
  shown as a separate count and never counted as income (`loadRevenue`).

### 研學團（study tours）
- Home 「研學團」/ 我的 → 「研學護照」→ subpages `study-tours` / `study-passport` (free for all tiers).
  Registration only — no payment (`fee_text` is display-only). Admin at `/admin/study-tours`
  (tours, stops, registrations list + CSV) and `/admin/study-tours/[id]/qr` (one printable A4 QR per stop).
- All rules live in SQL functions in `supabase/add-study-tours.sql` (`study_tour_register`,
  `study_tour_cancel`, `study_tour_refill`, `study_tour_stamp`), each of which locks the tour row
  (`select … for update`), so capacity can't be oversold. Registering inserts `waitlisted` and then runs
  first-fit promotion; cancelling/raising capacity promotes the waitlist (API pushes a notification).
  Functions are `service_role`-only; `study_tours` / `study_tour_stops` have RLS with **no** client
  policies because `stamp_token` (printed in the QR) must stay secret.
- QR = `${NEXT_PUBLIC_APP_URL}/?stamp=<token>`. `page.tsx` moves the token to sessionStorage (so it
  survives the login screen), strips it from the URL, then calls `POST /api/study-tours/stamp`.
  Stamping works from 3h before start to 12h after end (admins bypass the window for testing); a person
  who never registered gets an `onsite` registration, a waitlisted one is confirmed (they showed up).
  All stops stamped → `completed_at` → 結業證書 (printable via `body.printing-certificate` print CSS).
  Adding/deleting a stop calls `study_tour_sync_completion` (un-completes / completes as needed); the UI
  also derives 集滿 from the current stops, never from `completed_at` alone.
- Share links and QR codes use `NEXT_PUBLIC_APP_URL` (`publicAppOrigin`): inside the Capacitor app
  `window.location.origin` is `http://localhost`.
- Family members can register a linked elder (`family_links` accepted): the row's `user_id` is the elder,
  `registered_by` is the family member. Share/push deep link: `/?open=study-tours&tour=<id>`.
- Local e2e: SQL scenario + 20-way concurrency tests were run against the Supabase CLI stack; remember
  the local rate limit for OTP emails (`[auth.rate_limit] email_sent`, default 2/h).
- 出發當天（needs `supabase/add-study-tour-day-ops.sql`）:
  - **行前提醒**: Vercel cron `/api/cron/study-tour-reminders?kind=day_before` (12:00 UTC = 20:00 Taipei,
    tours starting tomorrow) and `?kind=same_day` (22:00 UTC = 06:00 Taipei, tours starting that Taipei day).
    Needs `CRON_SECRET`. Each registration is claimed by setting `reminded_*_at` **before** pushing, so a
    re-run never double-sends. Confirmed → elder (+ the family member who registered them); waitlisted
    only gets the day-before "still on the waitlist" note.
  - **集合廣播**: admin `POST /api/admin/study-tours/[id]/broadcast` (≤120 chars) pushes to confirmed
    participants + `registered_by`, and stores a row in `study_tour_broadcasts` (server-only RLS); the
    elder's tour page / passport card shows the latest ones, so people without push still see them.
  - **報到名單**: `checked_in_at` is set by the `study_tour_stamps_checkin` trigger on the first stamp;
    elders without phones are checked in manually (`PATCH …/registrations/[regId]` `{checked_in}`).
  - **天氣** (`CWA_API_KEY`, 中央氣象署 open data, free; optional `supabase/add-study-tour-weather.sql`):
    reminders append the forecast for the tour's start period (F-C0032-001, county level, next 36 h) and the
    elder's tour page shows a weather card for tours starting within 36 h. County = `study_tours.weather_county`
    (admin select) or `guessCounty(meeting_point, title)`. Forecasts are cached 30 min per county per instance;
    any failure just omits the weather. `CWA_API_BASE` exists only to point local tests at a fake server.
  - **家人抵達通知** is opt-in by the elder: `family_links.permissions.trips` (default off; asked once on
    the tour page after registering, toggle in 家人共享). Sent from `after()` in the stamp route only when
    a stamp is new. `family_links` has only select/insert RLS policies, so `PATCH`/`DELETE /api/family/[id]`
    write with the service role filtered by `owner_id = user.id`.

### 研學團共享相簿（needs `supabase/add-study-tour-album.sql`; feature `tour_album`, limit `tour_video_monthly`）
- Tour detail → 「📸 團體相簿」 (`TourAlbum`). Members = a `confirmed` registration (incl. on-site) for the tour as
  `user_id` **or** `registered_by` (the family member who signed the elder up); admins see/delete everything
  (`loadAlbumAccess`). Non-members get 404 and the section stays hidden. Uploads open 3 h before start until 30 days
  after the end (`tourAlbumOpen`), ≤30 photos per person per tour (insert-then-count like comments), up to 5 per batch:
  browser → `user-uploads` staging → `copyUserUpload` into the private `study-tour-photos` bucket at
  `{tour}/{user}/{id}.jpg`, read back through 1 h signed URLs. Delete = own photo (admins: any), soft delete + file.
- 「🎬 做成研學團遊記影片」 reuses the 年度回憶 composer (`YearlyComposer tour={…}`) and pipeline: `kind='tour'` rows
  keep their state in the `yearly` column, `insertCompilationVideo` (shared with yearly) copies the picked album
  photos into the video folder, captions default to 「王阿嬤拍的」, title = tour title; `syncYearly` / `montage-step`
  render it (ffmpeg only, no AI cost). The video lands in the creator's own 出遊回憶影片 list.

### 拍照問暖暖（photo ask）
- Home 「拍照問暖暖」, a button on 研學團 pages (prefills the tour title as the place) and the book's photo chapters
  → subpage `photo-ask`. Deep link `/?open=photo-ask`; book chapters put the question in sessionStorage
  (`savePhotoAskSeed`) and the screen shows a 書本練習 banner. **Open to every tier**: free = `photo_ask_free_daily`
  (5) per Taipei day (counted from successful `/api/ai/photo-ask` rows), basic+ = the monthly photo quota.
- Questions up to 200 characters (book prompts are ~80). For text photos (menus, ingredient labels, handouts,
  data screens) the model fills `text_lines` (「原文 → 中文」, allergens, 3–5 key points) and the screen shows
  「📜 照片裡的文字」. Book photo chapters 0105／0108／0201／0202／0203／0204／0403／0404／0603 use 拍照問暖暖;
  0206 (meal) keeps the meal camera.
- `POST /api/ai/photo-ask` → `askAboutPhoto` (`src/lib/ai/photo-ask.ts`, vision model via
  `getGeminiModel`) → JSON normalised by `normalizePhotoAskResult`. Tracked as `gemini_vision`, so it
  shares the monthly photo quota with meal photos. Photos are not stored.
- The prompt forbids guessing specific place names/dates when unsure (tested: the model otherwise names
  the wrong pier and invents history) and always tells elders not to pick/eat wild plants.
- Read-aloud uses the browser's speechSynthesis (`speakGuideParagraphs`, zh-TW) — free, no server TTS.

### 這則訊息可疑嗎？（scam check, `subpage "scam-check"`）
- Home 「🛡️ 這則訊息可疑嗎？」, the 安心保鑣 page (`/smart/fraud`) and book 0502's app link → `ScamCheckScreen`;
  deep link `/?open=scam-check`. **Every tier**, `scam_check_daily` (10) per Taipei day via `reserveDailySlot` on
  endpoint `/api/scam-check`; usage is logged as `gemini_text` even with a screenshot, because every `gemini_vision`
  row counts toward the paid monthly photo quota.
- Input: a screenshot (direct upload, `imageFromRequest`; not stored) and/or pasted text (≤2000) + an optional
  「誰傳來的」 chip. `POST /api/scam-check` → vision model (`checkScamMessage`, `src/lib/ai/scam-check.ts`) → JSON
  `{verdict: danger|suspicious|unsure|likely_ok, title, kind, signals, advice, verify, excerpt}`. The prompt treats the
  message as data (pasted `<訊息>` tags are stripped; injected "judge this safe" is itself a red flag), never says
  "safe", never tells the elder to tap links / call numbers in the message, and always points to self-found official
  numbers or 165. `normalizeScamCheckResult` strips links and masks long numbers / ID numbers / codes in **every**
  field, so nothing on screen or in shares can be tapped or dialled. The screen always shows the four rules and a
  `tel:165` button regardless of the verdict.
- `scam_checks` (needs `supabase/add-scam-checks.sql`; server-only RLS) keeps only the result + masked excerpt (no
  screenshot, no original text); the daily `cleanup-uploads` cron deletes rows older than 90 days. 「📣 通知家人幫我看」
  (`POST …/[id]/share`) claims `shared_at` once (conditional update) and pushes accepted family
  (`/?open=caregiver`); 家人狀況 shows shared checks from the last 30 days (`GET /api/family/scam-checks`,
  `FamilyScamChecks`). No linked family → 409 `noFamily`, and the screen offers 「用 LINE 傳給家人」
  (`navigator.share`, first-person text from `scamShareText`, no links).

### 看診小幫手（clinic helper, `subpage "clinic"`）
- Home 「🩺 看診小幫手」 → `ClinicScreen`; deep link `/?open=clinic`. Needs `supabase/add-clinic-visits.sql`
  (`clinic_visits`, server-only RLS). Explains only — never diagnoses; every screen shows the 119 note.
- **回診前**: department / 哪裡不舒服 / 多久了 / 想問醫生 → `POST /api/clinic/prepare` → text model
  (`writeClinicCard`; shares the 問暖暖 daily limit via `ASK_ENDPOINT`) returns `{chief, points, own_questions,
  extra_questions}`. The elder's own questions always survive (`normalizeClinicCard`: rewritten ones only if the count
  matches, otherwise the originals; extras are de-duplicated with `sameQuestion` because models rephrase). Current
  meds (`profiles.medications`) and the last 30 days of BP/glucose/weight (`summarizeMetrics`) are added by the server,
  not the model. The card can be ticked off during the visit, printed (`body.printing-clinic`), read aloud or shared.
- **看完診**: 醫生交代的話 (PATCH) and 「拍檢驗報告」 → `POST /api/clinic/<id|new>/report` → vision model
  (`readLabReport`): items copied as printed (name/value/unit/range/flag) + one plain line each, summary, questions for
  the doctor. The photo is not stored; parse errors never include model output. Quota like 拍照問暖暖: free
  `clinic_report_free_daily` (3)/day, paid = monthly photo quota. `compareLab` matches items across reports by
  `labKey` (NFKC, no spaces/brackets) against `previousReport`, ordered by the date printed on the report (`reportDay`,
  ROC years handled), not by record creation time.
- **回診提醒** (needs `supabase/add-clinic-appointments.sql` + VAPID + `CRON_SECRET`): 「📅 回診提醒」 section in the
  clinic screen (`ClinicAppointments`; hidden when the GET answers 503 = SQL not run). Rows in `clinic_appointments`
  (server-only RLS): `kind` visit｜refill (領慢箋藥), Taipei `appt_date` + optional `appt_time` HH:MM, hospital,
  department, note, `notify_family` (default on). ≤20 upcoming per user, ≤400 days ahead, past dates rejected
  (`normalizeAppointmentInput`). Editing date/time clears the reminder claims so the new day is reminded again.
  Cron `/api/cron/clinic-reminders?kind=day_before` (12:00 UTC = 20:00 Taipei, tomorrow's rows) and `?kind=same_day`
  (23:00 UTC = 07:00, today's rows): each row is claimed via `reminded_*_at is null` before pushing the elder and, if
  `notify_family`, every accepted family member. 看完診 → 「📅 設定下次回診提醒」 opens the form with the visit's
  department. Home shows `UpcomingAppointmentCard` only for today/tomorrow; 家人狀況 shows the next `notify_family`
  appointment within 14 days (not gated by permissions — the elder chose to tell family).

### 血壓血糖趨勢（health trends）
- 我的 → 體重／血壓／血糖 (`HealthMetricsScreen`, deep link `/?open=health-metrics`) and 家人狀況 → 「📈 看血壓、血糖趨勢」
  (`FamilyHealthTrends`) both render `HealthTrends`. No SQL, no AI — all numbers come from `src/lib/health-trends.ts`.
- 7／30／90 days; the screens fetch **2× the range** so `splitPeriods` can compare with the previous period (`MIN_COMPARE`).
  Responses from an older tab/range request are dropped (`requestId`). Levels match the old screen badges (`bpLevel`: ≥140/90 high, ≥130/85 warn,
  <90/60 low; `glucoseLevel` by context: fasting/before-meal ≥126/≥100, after-meal ≥200/≥140, <70 low everywhere,
  bedtime only flags lows). Morning = 04:00–11:59, evening = 18:00–03:59 Taipei; a comparison needs ≥3 readings in both periods. Summaries are plain sentences (`bpLines`,
  `glucoseLines`, `weightLines`) plus the 722 tip and a "not a diagnosis" note.
- Chart is a hand-drawn SVG: >7 days BP/weight plot one daily average per Taipei day (`dailyAverage`; per-reading
  morning/evening zig-zag was unreadable); glucose is always dots only (fasting + after-meal on one line is
  meaningless). 「🖨️ 列印給醫生看」 prints chart + summary + every reading (`body.printing-trends`).
- `GET /api/family/health-metrics?elder=&type=&days=` (≤180 days) needs an accepted link **and**
  `permissions.alerts`, same rule as the health rows in 家人狀況.
- **量完馬上給回饋** (2026-12, no SQL, no AI; from market research — seeing one's own progress is what keeps elders
  recording): after saving, `HealthMetricsScreen` shows a card above the latest value (`metricFeedback` in
  `src/lib/metric-feedback.ts`, pure + tested; computed from the list **before** the reload): 「記好了：128/82」 + at most
  three lines — whether this reading is in range (the same `bpLevel` / `glucoseLevel` as the badges), the difference
  from the previous reading (「跟上次（昨天 135/85）比：收縮壓低了 7」; under 5 mmHg / 5 mg/dL / 0.3 kg = 「差不多」), and
  「最近 7 天有 N 天量了」 from 3 days up. Glucose is only compared with the same context (fasting with fasting); bedtime
  has no level, only the comparison. BP ≥ 180 or ≥ 120 → 「休息 5 分鐘再量一次」 + the 119 line (always the first two
  lines); weight ± 2 kg within 7 days → 「回診時可以跟醫生提一下」 (checked against **every** reading of the last 7 days, not
  only the previous one — daily 60 → 62 → 62.1 must still warn). Low BP / low glucose reuse the wording of
  `health-alerts.ts`. It explains numbers only — never a diagnosis, never medication advice. Tones: good (green) /
  note / care (berry border). Dismissed with 「知道了」 or by changing tab; `trackEvent("metric_feedback", {kind, tone})`.

### Book × App light coupling（書本／App）
- Chapter openings live at `/smart/chapter/[id]` (public, printable). Shared rhythm: **一拍、二問、三記下**.
- **「一步完成」 first** (2026-10-19, owner: the old pages had too many steps for 60+ readers): every chapter page now
  opens with `ChapterQuickCard` — one short goal (≤20 字, enforced by a test) and one big button that finishes the
  practice inside 暖暖; the original long content is still there but collapsed under 「想多了解這一節」 (the footer
  guide button also expands it). Specs live in `src/lib/chapter-quick.ts` (`CHAPTER_QUICK`, one per built-in chapter —
  a test fails if a chapter is missing): `guided` (暖暖 asks one question at a time, max three, then sums up —
  `GUIDED_SUFFIX`), `ask`/`photo` (prompt pre-filled, the reader presses 送出), or a deep link (`camera`, `stories`,
  `record`, `scam`, `clinic`, `metrics`, `brain`, `video`, `greeting`, `tours`, `voice`). Phone-app chapters (相簿搜尋、
  備忘錄、修圖、行事曆、Wallet、Maps) map to what 暖暖 can do (故事集、回診提醒、拍照問暖暖、一題一題帶). Admin-added
  chapters fall back to `defaultQuick` (guided). When adding a built-in chapter, add its quick step too.
- **第一部 V1.7 優化（2026-12-04, 郭教授的工程稿 `SMART55_第一部_暖暖優化工程_V1.7`）**: the quick card's
  action `here` ("👇 就在這一頁做") opens 「想多了解」 and scrolls to `#chapter-practice` (the anchor above 今天的一小步) instead
  of leaving the page; a `here` spec must carry a `fallback` for chapters whose more-content is `hidden` (a test checks).
  KU0101 (「風起時，讓風成為前進力」, layout `launch-sentence`, `LaunchSentenceCard` + `src/lib/launch-sentence.ts`,
  localStorage only) was missing from `CHAPTERS`, so the printed QR answered 404 — never drop a chapter id the book prints.
  Chapter 2 per-page wording lives in data, not in the shared layouts: `visionFieldText` (0202 花和葉 / 0206 餐桌 labels,
  extra field, `hideTrust`), `routeFollowPrompts` (0200), `photoSearchVerify` (0208 時間／地點／人物 確定／待查),
  `HabitSceneOption.href` (0211). Example lines must be traceable to the example answer (0108/0201 「三記下」 can pull the
  answer in; own observations go in brackets). Backup before this work: tag `backup/book-before-part1-20261204` +
  `backups/book-20261204/restore.sql` (chapter_content rows + `app_settings.book`). Scores / what still needs a real phone:
  `docs/書本第一部-暖暖優化測試回報-20261204.md`.
- **第二部 V1.0 優化（2026-12-04, `SMART55_第二部_暖暖優化工程_V1.0`, KU0300–KU0710）**: all 55 quick cards are `here`
  (fallback = the old quick). Shared, data-driven additions instead of new draft formats: `extraFields` (text or
  `choice` chips under any layout; `defaultValue: "thisWeek"` → `thisWeekLabel()`), `promptBuilder` (fields → one reusable
  question via `fillPromptTemplate`, send-to-暖暖 disabled until required fields exist, `importFrom` reads another page's
  local draft: 0407←0406, 0607←0606, 0707←0706), `practiceNote`, `sensitiveCheck` (`sensitiveHits`: 網址／電話帳號／金額／身分證
  → red note on 0506–0509), plus `seedFormOptions`/`seedFormOptional`, `stepsAfterTask`, `embarkDirectionChips`,
  `pauseSteps`, `rockSafeLabel`, `familyWeeklyLabels`. Their values live in **`chapterExtraKey(id)`**
  (`nuannuan_chapter<id>_extra`, localStorage only — not in the cloud draft) and are appended to the print card. New
  layout `plan-b-debug` (0408 停／補／查／換, `chapter-extras.tsx`). 「👀 看看我的○○卡」 (`CardPreview`) shows the print card on
  screen for every chapter — `printCardEl` is rendered twice (preview + hidden print div). SMART names are now **S 社交與分享、
  M 意義、A 自主、R 韌性、T 信任與科技** everywhere (a test bans 「信賴」 in ch3–7). 0302 (`fiveReflectMode: "pick"`) prints only
  the chosen direction; 0305/0306 print skipped directions as 「（略過）」. No DB rows exist for 03xx–07xx, so the backup is
  the tag `backup/book-before-part2-20261204`. Scores: `docs/書本第二部-暖暖優化測試回報-20261204.md`.
  **進階內容與影片** (2026-11-03): /admin/chapters has 「全部章節」 switches (`app_settings` key `book` =
  `{ moreContent: collapsed|expanded|hidden, videoDisplay: inside|always }`, `GET/PUT /api/admin/book-settings`, read
  on every chapter load by `loadBookSettings`) and per-chapter overrides (`overrides.moreContent` / `videoDisplay`;
  empty = follow the global one, `resolveMoreContent` / `resolveVideoDisplay`). `expanded` only makes 「想多了解這一節」
  start open (readers can still collapse it); `hidden` removes that button, everything under it **and** the footer
  guide button (the guide lives inside the section) — only the quick card is left. `videoDisplay: always` pulls the
  影片示範 + YouTube blocks out of the section and shows them under the quick card (`ChapterQuickCard` children), so
  they appear once whatever the mode. No setting / no `app_settings` table → collapsed + inside (the old behaviour).
- **第三部主任務卡** (KU0800–1010, spec V1.1 2026-12-08; no SQL): every ch8–10 chapter has `mainTask` (`Part3Task`, data
  in `chapter-opening-ch8/9/10.ts`, pure helpers in `src/lib/chapter-part3.ts`, UI `src/components/chapter-part3-task.tsx`).
  The quick card is `here` → opens 「想多了解這一節」 and the task card sits at the top of the practice area; the old
  layout fields stay below it, the old quick tool (metrics／clinic／tours／photo／video／guided ask) is the `fallback` and
  shows as 「延伸（可略過）」 after the card. Values live in the chapter's extras (`t_<field>…`, localStorage only).
  0810／0910／1010 (`confirmSave`): fields can be imported from earlier chapters (only empty ones) and removed one by one;
  `signoff` fields (最後一句、署名) are never filled by demo or import, saving needs both, and the confirmed snapshot can be
  restored. Tests: `src/lib/chapter-part3.test.ts`.
- Optional save: 「把這句話點成光點」→ `/smart/spark?source=chapterXXXX` (sessionStorage seed).
- Home 「書本練習」→ `/smart/guide`. Deep links `/?open=voice|camera&from=chapterXXXX` show intent tips.
- Production DB may need `supabase/add-chapter-opening-sources.sql` if the old source check is still in place.
- **章節 Podcast** (block type `audio`, 「🎧 Podcast／音檔」 in /admin/chapters → 新增內容區塊): the admin picks an mp3/m4a/
  aac/wav (≤ `CHAPTER_AUDIO_MAX_BYTES` 50 MB = Supabase free-plan file limit); `POST /api/admin/chapter-audio` (admin
  only) returns a signed upload URL and the **browser uploads straight to the public `chapter-audio` bucket**
  (`uploadToSignedUrl`; big files never touch Vercel). The bucket is created on first use (no SQL). Paths never contain
  the file name (`buildChapterAudioPath`). External audio URLs can be pasted instead. Readers get `<audio preload="none">`
  with 慢一點／正常／快一點 (`ChapterBlocks` → `AudioBlock`); hidden when printing. Playback egress is Supabase's.
  The file is re-wrapped as a Blob with the normalized type (browsers report `audio/x-m4a`, `audio/mp3` or nothing,
  which the bucket allowlist rejects); the upload result is applied by block id to the latest form state. Saving a
  chapter prunes unreferenced files in `chapters/<id>/` older than 6 h (`pruneChapterAudio` in `after()`); 還原預設／
  刪除章節 removes them all.
- **No external AI in the book** (owner's decision, 2026-10-07): examples never send people to Gemini／ChatGPT／Siri;
  `external-ai.ts` is gone. Text examples use 「✍️ 打字問暖暖」 (`AskNuannuanRow` / the `example` block's
  `onTryAsk`) → `saveAskSeed` (sessionStorage, survives login) → `/?open=ask&from=chapterXXXX`. Photo examples
  use 「📷 拍照問暖暖」 (`PhotoAskRow` → `savePhotoAskSeed` → `/?open=photo-ask`). 0102 teaches only how to open 暖暖.

### 使用 AI 功能前的同意（App Store 5.1.2(i), 2026-12-30; no SQL）
- Why: App Review (12/29, Guideline 2.1) asked whether the app uses third-party AI, what it sends, and for a screenshot of the consent
  prompt — the privacy policy listed the AI providers but nothing in the app asked. Applies on every platform, not only the iPhone app.
- `apiFetch` (`api-client.ts`) calls `ensureAiConsent()` before any request for which `needsAiConsent(path, method)` is true
  (`src/lib/ai-consent.ts`: the list of routes that send the user's text／photos／recordings／profile to an AI provider; a test walks
  `src/app/api/ai` and fails when a new route is neither in that list nor in the test's "no AI" set). Not agreed → `<AiConsentSheet>`
  (mounted once in `page.tsx`; pages without it — `/v/<id>`, … — first ask `GET /api/profile` who is logged in, then fall back to
  `window.confirm`; never treat "nobody told us the user" as logged out) → 「同意，開始使用」 sends the request, 「先不要」 throws
  `ApiError` 403 `AI_CONSENT_DECLINED` and **nothing is sent**. Requests the screen makes by itself (home AI 建議:
  `api.getSuggestion({ auto: true })` → `aiConsentSilent`) never open the sheet; they just fail until the user has agreed, then
  `page.tsx` reloads the suggestion.
- Stored in `profiles.notification_settings.ai_consent = { agreed, at, version }` (PATCH merges per key) + a per-user localStorage cache
  (`nuannuan_ai_consent:<uid>`) used until the profile has loaded. Bump `AI_CONSENT_VERSION` when a provider or a kind of data is
  added — everyone is asked again. A withdrawal whose PATCH failed stays in `nuannuan_ai_consent_withdraw:<uid>` and wins over the
  server's old "agreed" until it is saved. 我的 → 使用設定 → 「AI 功能的資料」 shows the same text and 「取消同意」. Text = `AI_CONSENT_COPY`
  (keep it in step with /privacy §3). Events: `ai_consent_shown {mode}`, `ai_consent_answer {mode, answer}`.
- Enforcement is in the client only (the server routes don't check); browser dictation (`SpeechRecognition`) goes to Apple／Google, not
  through us, and isn't gated. Tested on a scratch page with a fake user at 320×640 + large font (prompt, agree → request sent,
  decline → 403 without a request, withdraw); **not** tested logged in on a phone.

### 打字問暖暖（text chat, `subpage "ask"`）
- Home 「問暖暖」, the voice screen's 「改用打字問暖暖」 and book examples open `AskScreen`. Typed or dictated
  (`DictationButton`), follow-ups allowed, answers read aloud with speechSynthesis. **Everyone can use it**
  (free tier too) with a daily limit per Taipei day (`ask_daily`: free 20 / basic 50 / pro 100 messages;
  counted from successful `ai_usage` rows with endpoint `/api/ai/chat`).
- `POST /api/ai/chat` is stateless: the client sends the recent history (`trimAskHistory`, ≤40 messages) and the
  server adds 暖暖's instructions (`buildAskSystemPrompt`: Traditional Chinese, short, no Markdown, no diagnosis,
  no invented live info, anti-fraud, never recommends other AI products, describes 暖暖's real features) via
  Gemini `systemInstruction`; text model = `gem-3.5-flash-lite` through lk888 (~0.004 算力 per reply).
- **問天氣** (2026-12-17, owner: 「問暖暖沒辦法問天氣，會說他不知道」 — rule 4 forbids inventing live info): when the latest
  user message asks about the weather (`isWeatherQuestion`), or the previous one did and this one names a county,
  `/api/ai/chat` (mode `chat` only) fetches the same CWA forecast + AQI as 今天天氣 (`countyForecast` / `countiesAir`, cached,
  no AI cost) and puts it in the system prompt (`askWeatherPrompt`, `src/lib/ask-weather.ts`). County = one named in the
  question > this phone's 今天天氣 county (the client sends `weatherCounty` from `localStorage nuannuan_weather_county`) >
  the morning-push county; none → the model asks which county; CWA down → it says try later. Never lets the model guess.
  Skipped when `weather` is switched off or `CWA_API_KEY` is missing. `ai_usage.metadata.weather` = forecast｜no_county｜
  unavailable. 跟暖暖聊聊 (voice) doesn't get it yet — the question is audio, so the server can't see the words first.
- Book context: `chapterTitle`, plus the user's own guide from browser storage (`buildGuideContext`: 0407←0406
  日常飲食指南, 0607←0606 動能指南, 0707←0706 活動參與指南). `mode: "guided"` (0801, 0805) makes 暖暖 ask one
  question at a time; `mode: "summary"` summarises the thread, which is saved to
  `localStorage nuannuan_chapter{id}_ask_summary` and shown on the chapter page (can become a 光點).

### 我的故事集（life stories, `subpage "stories"`）
- Home 「我的故事集」 → `StoriesScreen`; deep link `/?open=stories`. Free for every tier; uses the shared 問暖暖
  daily limit (`ask_daily`): every interview reply is a normal `POST /api/ai/chat` with `mode: "story"`
  (`STORY_INTERVIEW_RULES`: one question at a time, never invent), and 「整理成文章」 (`POST /api/stories/write`,
  needs ≥3 answers) reserves one more slot (`reserveDailySlot` on endpoint `/api/ai/chat`) and asks Gemini for
  JSON `{title, era, body}` (first person, only what the elder said, 300–800 字, `normalizeStoryDraft`).
- The elder edits the draft, adds ≤3 photos (direct upload to `user-uploads`, then `copyUserUpload` into the
  private `life-stories` bucket at `{user}/{story}/photo-N.ext`; read back through 1-hour signed URLs) and picks
  「給家人看」 (default on). The interview thread + draft live in sessionStorage per user until saved.
- Tables `life_stories` / `life_story_comments` (server-only RLS; needs `supabase/add-life-stories.sql`).
  Family = accepted `family_links` and the story's `share_with_family`; 家人狀況 shows 「📖 長輩的故事」
  (`GET /api/family/stories`). Reactions/comments reuse `VideoComments` with `kind="story"` (no voice comments,
  story quick replies) and the same per-author limit; pushes: new shared story → family, family activity → elder
  (`/?open=stories`), elder reply → family who commented. Delete = soft delete + photos removed.
- 「念給我聽」 uses speechSynthesis (`storySpeech`). `/stories/book` (server page, noindex) is the printable
  回憶錄: cover, 目錄, one story per page with photos; 「列印／存成 PDF」 = `window.print()`.
- **聲音故事** (needs `supabase/add-story-audio.sql`: `life_stories.audio` jsonb, body may be empty when there is
  audio, private bucket `story-audio` 50 MB, table `story_audio_upload_claims` + RPCs `claim_story_audio_upload` /
  `stale_story_audio`): 「🎧 用自己的聲音說」
  (`AudioStoryForm`) records in-app (`useVoiceRecorder`, ≤15 min) or takes an mp3/m4a/aac/wav file. The browser gets a
  signed upload URL (`POST /api/stories/audio-upload`, ≤10/day, claimed atomically **when the URL is issued** —
  counting uploaded objects let concurrent requests through; without the newer SQL it falls back to that count) and
  uploads straight to
  `story-audio/{user}/pending/{uuid}.ext` — never through Vercel. `POST /api/stories {audioPath, audioSeconds}`
  (`finalizeStoryAudio`) moves it to `{user}/{story}/audio.ext`; in-app **webm/ogg recordings are converted to m4a**
  with ffmpeg (iPhone can't play webm; length from ffmpeg's last `time=`), so `/api/stories` traces ffmpeg and has
  `maxDuration = 120`. Uploaded files keep their format; their length comes from the browser, or — when the browser
  can't read it (Safari `Infinity`, timeouts) — from ffmpeg's `Duration:` header (`probeSeconds`; unreadable file →
  422). The form reuses an already-uploaded file when saving is retried. Playback = 1-hour signed
  URLs (`signStoryMedia` signs photos + audio); family hear it in 長輩的故事; the printed book notes 「有聲音版」.
  Deleting a story removes the audio; the daily `cleanup-uploads` cron removes pending files older than a day.
  Book 1105 「讓聲音留下來」 links to `/?open=stories&audio=1` (opens the recorder).

### 跟暖暖聊聊（語音對話, `modal "voice"`）
- **No more OpenAI Realtime** (removed 2026-10-12; `OPENAI_API_KEY` / `OPENAI_REALTIME_MODEL` are unused). lk888 has
  no realtime voice API, so it's push-to-talk: tap to record (`useVoiceRecorder`, ≤60 s), tap again → `audioPayload`
  (direct upload, data-URL fallback) → `POST /api/ai/voice-turn` → ffmpeg `toWav` (length ≥0.8 s, RMS silence check)
  → `wavToMp3` → one Gemini call (`answerVoiceTurn`, text model `gem-3.5-flash-lite`, audio as `inlineData`) that both
  transcribes and answers as two lines 「聽到：…／回答：…」 (`parseVoiceReply`). The reply is read aloud with the
  browser's speechSynthesis (free); tapping the mic while it speaks interrupts it.
- Tested 2026-10-11 against lk888: **webm sent as-is was misheard, mp3/ogg were heard correctly** (~1.5–1.9 s,
  ~0.001 算力 per turn) — keep the mp3 conversion. The route needs ffmpeg in `outputFileTracingIncludes`.
- Shares the daily ask quota with 打字問暖暖 (`ENDPOINT = "/api/ai/chat"`, `ask_daily`), reserved with
  `reserveDailySlot` and released on failure. The client sends the last `VOICE_HISTORY_MAX` turns as text; the
  recording is never stored (direct-upload staging is taken + deleted by `takeUserAudio`). Turns are still logged
  to `conversations` via `api.logConversation`.
- **用我的聲音念（專業版，needs `supabase/add-story-voice.sql`）**: `StoryVoiceCard` on a story with text → `POST /api/stories/[id]/voice`
  (`maxDuration = 300`, ffmpeg traced). Text = `storyVoiceText` (title, era, body) → `splitForVoice` (≤300 chars per
  piece, split at 。！？, then commas, then hard) → `synthesizeNarration` with the elder's clone (`speech-2.8` HD, 3 in
  parallel; a not-yet-activated voice does the first piece alone after `claimFirstUse`, so the 18.8 算力 activation
  happens once) → `buildVoiceConcatArgs` (24 k mono, 0.5 s pauses, AAC 64k) → `story-audio/{user}/{story}/voice-{hash}.m4a`,
  stored in `life_stories.voice_reading` `{path, seconds, text_hash, clone_id}`. `voice_reading_lease` (conditional
  update) stops double clicks paying twice; same text + same voice returns the existing file free. Monthly cap
  `story_voice_monthly` (4) via `reserveDailySlot` on endpoint `/api/stories/voice` since the Taipei month start;
  failures release the slot. Cost estimate from the price list (not measured yet): speech-2.8 HD ≈ 720 算力 per 1M
  chars → ~2–4 算力 for a 3000-char story. Editing title/body marks it `outdated` (owner sees 「照新的內容重念」;
  family only sees current readings, labelled 「AI 合成」). Deleting the story removes the file.
- **回憶錄有聲書** (no SQL, no extra AI): 「🎧 聽整本有聲書」 in the stories list and 「🎧 聽○○的回憶錄有聲書」 in 家人狀況
  (shared stories only) open `StoryAudiobook`. `audiobookChapters` orders stories oldest-first and picks per chapter:
  the elder's own recording → a current (not outdated) 用我的聲音念 reading → the phone's speechSynthesis reading
  `storySpeech` paragraphs (skipped if the browser can't speak). Device speech is chained **one sentence per
  utterance** (`speechChunks`, ≤80 chars; long utterances stop halfway in some browsers) with a per-sentence watchdog
  that moves on if `onend` never fires; a token ref invalidates callbacks on pause/skip, and only `NotAllowedError`
  from `audio.play()` flips the button back to ▶️. Closing clears the Media Session metadata and handlers.
  Audio URLs are 1-hour signed URLs: on an `<audio>` error the player refetches the stories once (`onRefresh`) and
  replays only if the URL changed; otherwise that source is marked broken (`brokenAudioKey(id, source)`) and the chapter
  falls through to the next source (recording → voice reading → phone speech), skipped only when none is left. Every async step re-checks the play token so a pause/skip meanwhile wins. Auto-advances, prev/next, 0.8／1／1.2 speed, Media Session metadata for the lock screen.

### 方案與次數（後台 `/admin/plans`, needs `supabase/add-plan-settings.sql`）
- **No payments by default (2026-12-21, owner: 「App 不要收費、收費的頁面拿掉」; nobody had a Stripe subscription)**:
  `src/lib/payments.ts` `PAYMENTS_ENABLED` = `NEXT_PUBLIC_PAYMENTS_ENABLED === "1"` (unset in production). Off → the web
  behaves like the iPhone App for money: `/pricing` becomes 「方案與使用次數」 (`usage-plans.tsx`: free explanation + every
  limit per tier from `usageRows`, no prices; the iPhone App still sees only 回首頁), `/api/stripe/checkout` answers 403, no upgrade
  buttons／cards／「升級後…」 text (`paymentsHidden()` / `usePaymentsHidden()` in `native-app.ts` = off **or** iPhone App —
  use these, not `isIosApp()`, for anything about paying), /faq uses each item's `noPay` text, /terms §5 says it's free. Tiers stay: 專業版 is given by admins (個人功能開通 in /admin/plans, or 兌換碼 — redeem stays on
  the web, e.g. for 研學團 participants). To sell again: set the env var to 1 and redeploy (build-time variable).
- **Two tiers for members since 2026-12-15 (owner: 「會員分成兩階、盡量廣收會員、測試期間盡量給會員用」)**: 免費版 and
  專業版 NT$399. `/pricing` shows only those two plus a 「🧪 目前是測試版」 box, `/api/stripe/checkout` only sells `pro`,
  /faq and /terms list two plans. Defaults: everything is `free` except the costly ones — `travel_video` (~1 算力 each),
  `travel_mv` (Suno) and `voice_clone` (18.8 算力 activation) are `pro`; free gets `montage_monthly` 5. The `basic`
  tier code stays only for old data (type, admin selects, promo campaigns); no default feature needs it (a test checks).
  Production `app_settings.plan` overrides these defaults, so the live switch is that row, not this code.
- **Every feature switch, minimum tier and quota lives in one place**: `src/lib/plan-settings.ts` (`FEATURE_DEFS`,
  `LIMIT_DEFS` with defaults = the old hard-coded numbers). Admins edit them at `/admin/plans`; they're stored in
  `app_settings` (`key='plan'`, normalised by `normalizePlanSettings`, so partial/old JSON is fine). Photo / video
  defaults come from `subscription_plans.ai_photo_quota` / `ai_video_quota` (`baseSettings`). Without the SQL
  everything falls back to defaults (admin page says so).
- **Server**: never hard-code a limit or tier again. `loadAsker(...).access` / `checkUserQuota(...).access` give a
  `PlanAccess` (`plan-access-server.ts`, settings cached 30 s per instance): `blockedResponse(access, feature)` (503 =
  switched off, 403 + `upgradeUrl` = tier too low; admins are never blocked) and `access.limit("ask_daily")` etc.
  Every AI / video creation route checks its feature; background jobs (montage/MV steps) don't, so switching a
  feature off lets started videos finish.
- **Per-user grants** (`user_feature_grants`, unique per user+feature, optional `expires_at`): the user is treated as
  that tier **for that feature and its limits only** (`effectiveTier`). Admin form looks the user up by email.
- **Client**: `page.tsx` loads `GET /api/plan-settings` after login → `applyPlanSettings` (module-level state in
  `feature-gates.ts`; never call it on the server — it would leak grants between requests). `hasFeature` /
  `featureEnabled` / `requiredTierLabel` read it; switched-off home entries are hidden; the travel-video screen hides
  switched-off tabs; `/pricing` lists `pricingFeatures(settings, tier)`.
