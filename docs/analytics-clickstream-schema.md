# Portfolio Clickstream Analytics (PostHog)

## Architecture

- **First-party Cloudflare Worker Reverse Proxy** ([worker.ts](../worker.ts), [scripts/posthogProxy.ts](../scripts/posthogProxy.ts)):
  - Mounted under `/_m/` (neutral prefix avoided by ad blockers, bypassed by [public/sw.js](../public/sw.js)).
  - `GET /_m/cfg`: returns public runtime config (`{ enabled, key, region, apiHost: "/_m", uiHost }`) from Cloudflare Worker vars `POSTHOG_KEY` and `POSTHOG_REGION`.
  - `GET /_m/static/*` and `/_m/array/*`: edge-cached proxy to `{us|eu}-assets.i.posthog.com/static/*`.
  - `POST /_m/*`: streaming proxy to `{us|eu}.i.posthog.com/*` with `CF-Connecting-IP` forwarded as `X-Forwarded-For`.
- **Unified Runtime** ([public/shared/clickstream.js](../public/shared/clickstream.js), [lib/posthog.ts](../lib/posthog.ts), [lib/analytics.ts](../lib/analytics.ts)):
  - Loaded across all 4 portfolio surfaces so every visitor keeps one unified anonymous session.
  - **Zero render/load regression:** On `/` (3D mat), PostHog SDK + session replay load only *after* `.fb-root[data-lit="true"]` and browser idle; on static surfaces, only after `window.load` + 900 ms + idle. Early events are buffered and flushed in order.
  - **Privacy & performance:** Honors `portfolio_analytics_opt_out` (toggled in desktop and mobile Profile drawers), strips PII keys (`name`, `email`, `message`, `input`, `text`, `query`, `search`), skips `/studio`, masks all inputs in Session Replay, blocks the Bot chat log from replay and autocapture (`ph-no-capture` on `#log`: typed words are written back into it), and keeps `recordCanvas: false` so Three.js WebGL stays at 60 FPS.
  - **Iframe bridge** ([public/shared/story-clickstream.js](../public/shared/story-clickstream.js)): Framed scroll stories emit scroll-depth, section-view, and control-click events via same-origin `postMessage` into the parent window's single session (no duplicate SDKs or double pageviews).

- **Robots:** automated browsers (`navigator.webdriver`, e.g. the live check) are not counted. `?ph_debug=1` overrides that and the localhost switch-off, for testing.

## Super Properties (Attached to Every Event)

| Property | Values |
|---|---|
| `portfolio_surface` | `mat_3d`, `home_flat`, `branch_work`, `branch_experience`, `book`, `app_bot`, `app_sound`, `app_muse` |
| `viewport_bucket` | `mobile` (<640px), `tablet` (<1024px), `desktop` (>=1024px) |
| `path` | Normalized route path |

## Event Taxonomy

| Event | Surface(s) | Key Properties |
|---|---|---|
| `$pageview` | All top-level routes | `$current_url`, `path`, `portfolio_surface` (normalized from `BOOT.pathname` before deep-link rewrite) |
| `mat_ready` | 3D Mat | `lit_ms` |
| `mat_poster_opened` | 3D Mat, Flat Home | `poster` (`self`, `zomato`, `snapdeal`, `handouts`, `resume`, `photo`, `github`, `rescue`), `surface` |
| `mat_poster_link_clicked` | 3D Mat | `poster`, `destination`, `label` |
| `mat_case_study_opened` | 3D Mat, Flat Home | `project`, `surface` |
| `mat_piece_clicked` | 3D Mat, Flat Home | `piece` (`github`, `linkedin`, `snapdeal-invoice`, `snapdeal-tag`, `snapdeal-box`, `work`, `timeline`, etc.) |
| `mat_bag_item_opened` | 3D Mat (Zomato bag) | `item` (`receipt`, `press`, `rescue`, etc.) |
| `mat_rescue_event_replayed` | 3D Mat (Zomato bag) | `event` |
| `mat_presentation_opened` | 3D Mat | `deck` |
| `mat_scroll_milestone` | 3D Mat | `milestone` (`timeline_reached`) |
| `mat_timeline_stop_opened` | 3D Mat, Flat Home | `stop_id`, `title`, `surface` |
| `mat_timeline_link_clicked` | 3D Mat, Flat Home | `stop_id`, `destination`, `kind` (`row`, `tinker`, `full_page`), `label` |
| `flipbook_opened` | 3D Mat, Books, Flat Home | `book`, `surface` |
| `flipbook_page_viewed` | 3D Mat, Books | `book`, `page`, `word` |
| `profile_opened` | 3D Mat, Flat Home | `source` |
| `project_opened` | Branch `/work/*` | `id`, `title`, `status`, `source` |
| `experience_opened` | Branch `/experience/*` | `id`, `type`, `source`, `surface` |
| `case_study_opened` | Experience detail modal | `title`, `theme` |
| `story_scroll_depth` | All 5 framed scroll stories | `project_id`, `depth_pct` (`25`, `50`, `75`, `100`) |
| `story_section_viewed` | All 5 framed scroll stories | `project_id`, `section_id`, `section_label` |
| `story_interaction` | All 5 framed scroll stories | `project_id`, `control`, `label` |
| `scroll_depth_reached` | Phone Flat Home | `depth_pct` (`25`, `50`, `75`, `100`), `surface` |
| `bot_demo_played` | `/work/bot` | `source` (`standee`, `mobile_button`), `sound_on` |
| `bot_sound_toggled` | `/work/bot` | `enabled` |
| `bot_chat_opened` | `/work/bot` | — |
| `bot_prompt_submitted` | `/work/bot` | `source` (`chip`, `typed`), `prompt_length` (typed words are never sent) / `chip` |
| `bot_drawer_opened` | `/work/bot` | `drawer`, `part`, `source` (`rack`, `list`) |
| `bot_tab_changed` | `/work/bot` | `tab` (`parts`, `printers`) |
| `muse_step_viewed` | `/work/muse/` | `step`, `steps`, `title` |
| `mat_repo_opened` | 3D Mat | `repo` |
| `sound_board_started` | `/work/sound-youve-been-wearing` | `mode` (`embed`, `standalone`) |
| `sound_key_interacted` | `/work/sound-youve-been-wearing` | `action` (`seat_drag`, `remove_drag`, `seat_tap`, `remove_tap`), `colour`, `take`, `record` |
| `sound_volume_adjusted` | `/work/sound-youve-been-wearing` | `layer`, `volume_pct` |
| `sound_view_changed` | `/work/sound-youve-been-wearing` | `view` (`play`, `making`) |
| `sound_making_item_focused` | `/work/sound-youve-been-wearing` | `item` (`sketch`, `render`, `keys`, `expo`) |
| `content_engaged` | All surfaces | `content_type`, `content_id`, `section`, `engaged_seconds` (5s steps, 5–1800s), `device_mode` |
| `resume_downloaded` | 3D Mat, Profile, Flat Home | `source` |
| `outbound_link_clicked` | All surfaces | `destination`, `label`, `surface` |

## Activation & Dashboard Provisioning

1. **Set the PostHog Project Token (`phc_...`)** in `wrangler.jsonc` (`vars.POSTHOG_KEY` & `vars.POSTHOG_REGION`). Not in the Cloudflare dashboard: each deploy replaces dashboard values with this file.
2. **Deploy / push to `main`** so Cloudflare serves the updated Worker + assets.
3. **Auto-create the 12-insight PostHog Dashboard:**
   ```bash
   POSTHOG_PERSONAL_API_KEY=phx_... POSTHOG_REGION=us npm run posthog:dashboard
   ```
   (Use `npm run posthog:dashboard -- --dry-run` to preview without API calls.)
