#!/usr/bin/env node
/**
 * Programmatically creates (or updates) Adi's "Portfolio Clickstream & Conversion"
 * dashboard in PostHog with 12 executive clickstream insights:
 *   - KPIs, Surface split, Conversion Funnel, Clickstream User Paths,
 *     3D Mat Object Popularity, Case Study Read-Completion Funnel,
 *     Active Engaged Time, Timeline Stops, Zomato Bag / Food Rescue,
 *     Interactive 3D Apps (Bot & Sound), Referrers, and Real-User 3D Mat lit_ms.
 *
 * Usage:
 *   POSTHOG_PERSONAL_API_KEY=phx_... [POSTHOG_PROJECT_ID=12345] [POSTHOG_REGION=us] \
 *     npm run posthog:dashboard
 *
 * Flags:
 *   --dry-run    Print the dashboard & insight definitions without calling PostHog
 *   --recreate   Replace existing insights on the named dashboard
 */
import 'dotenv/config';

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const recreate = args.has('--recreate');

const REGION = (process.env.POSTHOG_REGION || 'us').trim().toLowerCase() === 'eu' ? 'eu' : 'us';
const BASE_URL = `https://${REGION}.posthog.com`;
const API_KEY = (process.env.POSTHOG_PERSONAL_API_KEY || '').trim();
const ENV_PROJECT_ID = (process.env.POSTHOG_PROJECT_ID || '').trim();

const DASHBOARD_NAME = 'Portfolio Clickstream & Conversion';
const DASHBOARD_DESC = 'Full clickstream telemetry across the 3D mat, phone flat home, flip books, framed scroll stories, Bot, and The Sound You\'ve Been Wearing.';

/** Only the real site: not local tests, and not any other site in the same PostHog project. */
const SITE = 'adidesign.org';
const ONLY_SITE = [{ type: 'event', key: '$host', operator: 'exact', value: [SITE] }];
/** Everything on the site that counts as opening a piece of work. */
const OPENED = ['mat_poster_opened', 'mat_case_study_opened', 'mat_timeline_stop_opened', 'flipbook_opened', 'project_opened', 'experience_opened', 'mat_repo_opened'];
/** One funnel step met by any of several events. */
const anyOf = (name, events) => ({
  kind: 'EventsNode', event: null, name, custom_name: name,
  properties: [{ type: 'hogql', key: `event IN (${events.map((e) => `'${e}'`).join(', ')})` }],
});

export function buildInsightsSpec() {
  return [
    {
      name: '1. Portfolio KPIs (30d)',
      description: 'Unique visitor sessions, case studies opened, résumé downloads, and outbound clicks.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'TrendsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          interval: 'day',
          trendsFilter: { display: 'ActionsLineGraph' },
          series: [
            { kind: 'EventsNode', event: '$pageview', name: 'Pageviews (unique sessions)', math: 'unique_session' },
            { kind: 'EventsNode', event: 'project_opened', name: 'Case studies opened', math: 'total' },
            { kind: 'EventsNode', event: 'resume_downloaded', name: 'Résumé downloads', math: 'total' },
            { kind: 'EventsNode', event: 'outbound_link_clicked', name: 'Outbound clicks (LinkedIn/GitHub/Links)', math: 'total' },
          ],
        },
      },
    },
    {
      name: '2. Sessions by Portfolio Surface',
      description: 'Desktop 3D Mat vs Phone Flat Home vs Direct Case Studies vs Bot & Sound Board.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'TrendsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          trendsFilter: { display: 'ActionsBarValue' },
          breakdownFilter: {
            breakdown: 'portfolio_surface',
            breakdown_type: 'event',
          },
          series: [
            { kind: 'EventsNode', event: '$pageview', name: 'Unique sessions', math: 'unique_session' },
          ],
        },
      },
    },
    {
      name: '3. Visitor-to-Action Conversion Funnel',
      description: 'Landed, opened something, stayed with it, then took the résumé or followed a link out.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'FunnelsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          funnelsFilter: {
            funnelWindowInterval: 1,
            funnelWindowIntervalUnit: 'day',
          },
          series: [
            { kind: 'EventsNode', event: '$pageview', name: 'Landed on portfolio' },
            anyOf('Opened something', OPENED),
            { kind: 'EventsNode', event: 'content_engaged', name: 'Stayed with it (5 s or more)' },
            anyOf('Took a résumé or followed a link', ['resume_downloaded', 'outbound_link_clicked']),
          ],
        },
      },
    },
    {
      name: '4. Clickstream User Paths (All Events)',
      description: 'Top step-by-step visitor journeys across pageviews and custom 3D/DOM clickstream events.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'PathsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          pathsFilter: {
            includeEventTypes: ['$pageview', 'custom_event'],
            excludeEvents: ['mat_ready', 'content_engaged'],
            stepLimit: 6,
            edgeLimit: 40,
          },
        },
      },
    },
    {
      name: '5. 3D Mat & Flat Home Object Popularity',
      description: 'Every poster, case study clipboard, flip book, and interactive mat piece ranked by unique sessions.',
      query: {
        kind: 'DataVisualizationNode',
        source: {
          kind: 'HogQLQuery',
          query: [
            'SELECT',
            '  event AS interaction_type,',
            '  coalesce(',
            "    nullIf(properties.poster, ''),",
            "    nullIf(properties.project, ''),",
            "    nullIf(properties.book, ''),",
            "    nullIf(properties.piece, ''),",
            "    nullIf(properties.stop_id, ''),",
            "    nullIf(properties.repo, ''),",
            "    'unknown'",
            '  ) AS target_object,',
            '  count() AS total_clicks,',
            '  count(DISTINCT properties.$session_id) AS unique_sessions',
            'FROM events',
            'WHERE timestamp >= now() - INTERVAL 30 DAY',
            `  AND properties.$host = '${SITE}'`,
            "  AND event IN ('mat_poster_opened', 'mat_case_study_opened', 'mat_piece_clicked', 'flipbook_opened', 'mat_timeline_stop_opened', 'mat_repo_opened')",
            'GROUP BY interaction_type, target_object',
            'ORDER BY unique_sessions DESC, total_clicks DESC',
            'LIMIT 40',
          ].join('\n'),
        },
      },
    },
    {
      name: '6. Case Study Read-Completion Funnel',
      description: 'Opens vs 50% scroll depth vs 100% scroll completion across all scroll-story case studies.',
      query: {
        kind: 'DataVisualizationNode',
        source: {
          kind: 'HogQLQuery',
          query: [
            'SELECT',
            "  coalesce(nullIf(properties.project_id, ''), nullIf(properties.id, ''), 'unknown') AS project,",
            "  countDistinctIf(properties.$session_id, event = 'project_opened') AS opened_sessions,",
            "  countDistinctIf(properties.$session_id, event = 'story_scroll_depth' AND toInt64OrZero(toString(properties.depth_pct)) >= 50) AS reached_50_pct,",
            "  countDistinctIf(properties.$session_id, event = 'story_scroll_depth' AND toInt64OrZero(toString(properties.depth_pct)) >= 100) AS reached_100_pct,",
            "  round(100.0 * countDistinctIf(properties.$session_id, event = 'story_scroll_depth' AND toInt64OrZero(toString(properties.depth_pct)) >= 100) / nullIf(countDistinctIf(properties.$session_id, event = 'project_opened'), 0), 1) AS completion_pct",
            'FROM events',
            'WHERE timestamp >= now() - INTERVAL 30 DAY',
            `  AND properties.$host = '${SITE}'`,
            "  AND event IN ('project_opened', 'story_scroll_depth')",
            'GROUP BY project',
            'ORDER BY opened_sessions DESC',
            'LIMIT 25',
          ].join('\n'),
        },
      },
    },
    {
      name: '7. Active Engaged Time by Content',
      description: 'Median and average active engaged seconds (paused when tab is hidden or blurred) per project, experience, and mat surface.',
      query: {
        kind: 'DataVisualizationNode',
        source: {
          kind: 'HogQLQuery',
          query: [
            'SELECT',
            '  properties.content_type AS content_type,',
            '  properties.content_id AS content_id,',
            '  properties.section AS section,',
            '  count() AS intervals,',
            '  count(DISTINCT properties.$session_id) AS unique_sessions,',
            '  round(avg(toFloat64OrZero(toString(properties.engaged_seconds))), 1) AS avg_engaged_sec,',
            '  round(quantile(0.5)(toFloat64OrZero(toString(properties.engaged_seconds))), 1) AS median_engaged_sec',
            'FROM events',
            'WHERE timestamp >= now() - INTERVAL 30 DAY',
            `  AND properties.$host = '${SITE}'`,
            "  AND event = 'content_engaged'",
            'GROUP BY content_type, content_id, section',
            'ORDER BY unique_sessions DESC, avg_engaged_sec DESC',
            'LIMIT 30',
          ].join('\n'),
        },
      },
    },
    {
      name: '8. Timeline & Experience Interest',
      description: 'Which timeline stops (Self, Zomato, Snapdeal, Udaan, Northwestern, TinkerVerse) visitors open most.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'TrendsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          trendsFilter: { display: 'ActionsBarValue' },
          breakdownFilter: {
            breakdown: 'stop_id',
            breakdown_type: 'event',
          },
          series: [
            { kind: 'EventsNode', event: 'mat_timeline_stop_opened', name: 'Timeline stops opened', math: 'unique_session' },
          ],
        },
      },
    },
    {
      name: '9. Zomato Bag & Food Rescue Interactions',
      description: 'Inside the Zomato rider bag: receipt, press clipping, Food Rescue map, and replay steps.',
      query: {
        kind: 'DataVisualizationNode',
        source: {
          kind: 'HogQLQuery',
          query: [
            'SELECT',
            "  if(event = 'mat_bag_item_opened', toString(properties.item), concat('Food Rescue step ', toString(properties.event))) AS what,",
            '  count() AS opens,',
            '  count(DISTINCT properties.$session_id) AS unique_sessions',
            'FROM events',
            'WHERE timestamp >= now() - INTERVAL 30 DAY',
            `  AND properties.$host = '${SITE}'`,
            "  AND event IN ('mat_bag_item_opened', 'mat_rescue_event_replayed')",
            'GROUP BY what',
            'ORDER BY opens DESC',
            'LIMIT 40',
          ].join('\n'),
        },
      },
    },
    {
      name: '10. Interactive 3D Apps (Bot, Sound Board, Muse)',
      description: 'What visitors do inside /work/bot, /work/sound-youve-been-wearing and /work/muse.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'TrendsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          trendsFilter: { display: 'ActionsBarValue' },
          series: [
            { kind: 'EventsNode', event: 'bot_demo_played', name: 'Bot demos played', math: 'total' },
            { kind: 'EventsNode', event: 'bot_drawer_opened', name: 'Bot drawers opened', math: 'total' },
            { kind: 'EventsNode', event: 'muse_step_viewed', name: 'Muse build steps viewed', math: 'total' },
            { kind: 'EventsNode', event: 'bot_prompt_submitted', name: 'Bot prompts asked', math: 'total' },
            { kind: 'EventsNode', event: 'sound_board_started', name: 'Sound boards started', math: 'total' },
            { kind: 'EventsNode', event: 'sound_key_interacted', name: 'Sound keys moved', math: 'total' },
            { kind: 'EventsNode', event: 'sound_view_changed', name: 'Sound making-of toggled', math: 'total' },
          ],
        },
      },
    },
    {
      name: '11. Top Acquisition Referrers',
      description: 'Referring domains bringing unique visitor sessions to adidesign.org.',
      query: {
        kind: 'InsightVizNode',
        source: {
          kind: 'TrendsQuery',
          dateRange: { date_from: '-30d' },
          properties: ONLY_SITE,
          trendsFilter: { display: 'ActionsBarValue' },
          breakdownFilter: {
            breakdown: '$referring_domain',
            breakdown_type: 'event',
          },
          series: [
            { kind: 'EventsNode', event: '$pageview', name: 'Sessions', math: 'unique_session' },
          ],
        },
      },
    },
    {
      name: '12. 3D Mat Lighting Speed (Real-User lit_ms)',
      description: 'Real-user p50, p75, and p95 latency until the 3D mat lights up on desktop.',
      query: {
        kind: 'DataVisualizationNode',
        source: {
          kind: 'HogQLQuery',
          query: [
            'SELECT',
            '  toDate(timestamp) AS day,',
            '  count() AS visits,',
            '  round(quantile(0.5)(toFloat64OrZero(toString(properties.lit_ms))), 0) AS p50_ms,',
            '  round(quantile(0.75)(toFloat64OrZero(toString(properties.lit_ms))), 0) AS p75_ms,',
            '  round(quantile(0.95)(toFloat64OrZero(toString(properties.lit_ms))), 0) AS p95_ms',
            'FROM events',
            'WHERE timestamp >= now() - INTERVAL 30 DAY',
            `  AND properties.$host = '${SITE}'`,
            "  AND event = 'mat_ready'",
            'GROUP BY day',
            'ORDER BY day DESC',
            'LIMIT 30',
          ].join('\n'),
        },
      },
    },
  ];
}

async function api(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`PostHog API ${options.method || 'GET'} ${path} failed (${res.status}): ${JSON.stringify(json).slice(0, 400)}`);
  }
  return json;
}

async function resolveProjectId() {
  if (ENV_PROJECT_ID) return ENV_PROJECT_ID;
  const data = await api('/api/projects/?limit=20');
  const projects = data?.results || [];
  if (projects.length === 1) return String(projects[0].id);
  if (projects.length === 0) {
    throw new Error('No PostHog projects found for this Personal API Key.');
  }
  const list = projects.map((p) => `  - ${p.id}: ${p.name}`).join('\n');
  throw new Error(`Multiple PostHog projects found. Set POSTHOG_PROJECT_ID to one of:\n${list}`);
}

async function main() {
  const insights = buildInsightsSpec();

  if (dryRun) {
    console.log(JSON.stringify({
      baseUrl: BASE_URL,
      dashboard: { name: DASHBOARD_NAME, description: DASHBOARD_DESC },
      insightCount: insights.length,
      insights: insights.map((i) => ({ name: i.name, kind: i.query.kind, sourceKind: i.query.source.kind })),
    }, null, 2));
    return;
  }

  if (!API_KEY) {
    console.error('Missing POSTHOG_PERSONAL_API_KEY (phx_...).');
    console.error('Create a Personal API Key in PostHog -> Settings -> Personal API Keys with scopes:');
    console.error('  dashboard:read, dashboard:write, insight:read, insight:write, project:read');
    console.error('Then run: POSTHOG_PERSONAL_API_KEY=phx_... npm run posthog:dashboard');
    process.exit(1);
  }

  const projectId = await resolveProjectId();
  console.log(`Connected to PostHog (${BASE_URL}), project ${projectId}.`);

  const existingDashboards = await api(`/api/projects/${projectId}/dashboards/?limit=100`);
  let dashboard = (existingDashboards?.results || []).find((d) => !d.deleted && d.name === DASHBOARD_NAME);

  if (dashboard) {
    console.log(`Found existing dashboard #${dashboard.id}: "${dashboard.name}"`);
  } else {
    dashboard = await api(`/api/projects/${projectId}/dashboards/`, {
      method: 'POST',
      body: JSON.stringify({
        name: DASHBOARD_NAME,
        description: DASHBOARD_DESC,
        pinned: true,
        tags: ['portfolio', 'clickstream'],
      }),
    });
    console.log(`Created dashboard #${dashboard.id}: "${dashboard.name}"`);
  }

  const detail = await api(`/api/projects/${projectId}/dashboards/${dashboard.id}/`);
  const existingByName = new Map();
  for (const tile of detail?.tiles || []) {
    if (tile?.insight?.name && !tile.insight.deleted) {
      existingByName.set(tile.insight.name, tile.insight);
    }
  }

  let created = 0;
  let updated = 0;
  for (const spec of insights) {
    const existing = existingByName.get(spec.name);
    if (existing && !recreate) {
      await api(`/api/projects/${projectId}/insights/${existing.id}/`, {
        method: 'PATCH',
        body: JSON.stringify({
          name: spec.name,
          description: spec.description,
          query: spec.query,
        }),
      });
      updated++;
      console.log(`  Updated: ${spec.name} (#${existing.id})`);
    } else {
      const createdInsight = await api(`/api/projects/${projectId}/insights/`, {
        method: 'POST',
        body: JSON.stringify({
          name: spec.name,
          description: spec.description,
          dashboards: [dashboard.id],
          query: spec.query,
        }),
      });
      created++;
      console.log(`  Created: ${spec.name} (#${createdInsight.id})`);
    }
  }

  console.log('');
  console.log(`Done! ${created} created, ${updated} updated.`);
  console.log(`Dashboard URL: ${BASE_URL}/project/${projectId}/dashboard/${dashboard.id}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
