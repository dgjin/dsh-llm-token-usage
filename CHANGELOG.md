# Changelog

## 0.6.0 (2026-12-25)

- Settings: add a visual configuration panel at the top of **Settings → LLM Token Usage** (and its plugin-manager settings page).
- Configure the interface/report language, automatic reference-price sync, sync interval, collection cache TTL, maximum sessions to scan, and the three optional file paths without editing `cordis.patch.yml` by hand.
- Visual-settings changes are validated on both sides, persisted through DSH's `configEditor`, and picked up by the plugin's automatic reload. A reset-to-defaults button clears only this plugin's configuration overrides.
- Host: new loopback-only `GET`/`POST /dsh-llm-token-usage/config` route; POST requires trusted local origin and JSON content type. The form shows a read-only state if the profile has no configuration editor.

### Internationalization (included from `feat/i18n-english-ui`)

- Add Chinese/English i18n resources and a lightweight resolver for the client, commands, tool output, CSV headers and standalone HTML dashboard (Issue #1).
- Support `locale: auto | zh | en` configuration, host-language detection and Chinese fallback; isolate language per request.
- Add locale contract and regression tests without changing pricing or usage aggregation.

## 0.5.4 (2026-11-03)

- Dashboard: click a model/workspace ranking row to filter the whole panel (KPI, charts, rankings, table) server-side.
- Detail table: sortable headers (calls, input, cached, output, total, share, cache hit rate, cost) and a per-row cache hit rate column; CSV export follows the current sort and includes the hit rate.
- Range: custom `since ~ until` range from the panel; the Host returns an extra `custom` range next to 7/30/90/all.
- Host `/data` validates filters (400 on malformed dates, oversized filters) and keeps balance/coverage on the full corpus.

## 0.5.3 (2026-11-03)

- Charts: sparse X-axis date labels (up to 6 ticks) on both daily charts.
- Dashboard: silent 60s auto-refresh while open (skipped when the page is hidden), empty state guidance, `scope="col"` table headers, Beijing timezone in the snapshot line.

## 0.5.2 (2026-11-03)

- Dashboard content now matches the standalone HTML export: model and workspace ranking bars with share and cost, a share column in the detail table, CSV export, and a turns KPI.

## 0.5.1 (2026-11-03)

- Semantic chart palette: cached = success, uncached input = brand, output = warning (all `--dsw-alias-*` tokens).
- New daily reference-cost chart (line + gradient area, peak label, hover detail).
- Token chart: peak label, rounded bars, legend swatches.

## 0.5.0 (2026-11-03)

- Real platform account balance via `ctx.deepseekAccount.getBalance()` (wallets + bonus wallets), 60s cache and 4s timeout, with the manual estimate as fallback.
- Balance shown in the dashboard KPI, the session pill, the status line and `/token-balance`.

## 0.4.8 (2026-11-03)

- Pricing: refuse to downgrade to an older upstream table (local `_version` wins), no backup on a refused downgrade.

## 0.4.7 (2026-11-03)

- Automatic price-table sync when the plugin version changes (24h throttle, 1h failure backoff, `DSH_TOKEN_USAGE_NO_NET=1` / `autoUpdatePricing: false` to opt out), with `pricing-sync.json` state and `/token-pricing` visibility.

## 0.4.6 (2026-11-03)

- "Open in app" switches to the plugin's own main panel through the client `layout` service instead of opening a browser.

## 0.4.5 (2026-11-03)

- Standalone dashboard: the Host writes the HTML and opens it with the system browser; graceful fallback chain (new window → download) with visible status.

## 0.4.4 (2026-11-03)

- Standalone dashboard entry replaced the `target="_blank"` link with explicit open/download buttons.

## 0.4.3 (2026-11-02)

- Buttons: theme-safe chips (no white text on the near-white dark-theme brand token), hover/focus-visible states, scoped `dtu-` stylesheet.

## 0.4.2 (2026-11-02)

- Fixed the active chip rendering white-on-near-white in dark theme; added a gradient-text fallback to the HTML export.

## 0.4.1 (2026-11-02)

- Compact status line under the composer sharing one session poller with the header pill.

## 0.4.0 (2026-11-02)

- Left sidebar icon and a main panel rendering the same dashboard component.

## 0.3.0 (2026-11-02)

- Wallet balance (`balance.json`, `/token-balance`), session cost snapshot, standalone HTML export command, upstream price sync, and a dependency-free tool definition builder.

## 0.2.x (2026-09)

- Reworked the original Qoder plugin into a harness-agnostic plugin driven by `ctx.sessionQuery`; added raw event projections, dashboard, settings page and tests.

## 0.1.0 (2026-09)

- Initial Qoder plugin port.
