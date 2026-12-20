import { getAnalyticsPreference, setAnalyticsOptOut, type SanitizedAnalyticsProperties } from './analyticsPrivacy';

export interface PostHogRuntimeInput {
  key?: string;
  region?: string;
  testModeFlag?: string;
  isProd: boolean;
  pathname: string;
  optedOut: boolean;
}

export interface PostHogRuntimeConfig {
  enabled: boolean;
  key?: string;
  region: 'us' | 'eu';
  apiHost: string;
  uiHost: string;
  testMode: boolean;
}

const isTrue = (value?: string) => value === 'true';
const isStudioPath = (pathname: string) => /^\/studio\/?$/i.test(pathname);

export function resolvePostHogRuntime(input: PostHogRuntimeInput): PostHogRuntimeConfig {
  const region: 'us' | 'eu' = input.region?.trim().toLowerCase() === 'eu' ? 'eu' : 'us';
  const testMode = isTrue(input.testModeFlag);
  const key = input.key?.trim() || undefined;
  const enabled = Boolean(
    key
    && !input.optedOut
    && !isStudioPath(input.pathname)
    && (testMode || input.isProd),
  );

  return {
    enabled,
    key,
    region,
    apiHost: '/_m',
    uiHost: `https://${region}.posthog.com`,
    testMode,
  };
}

export function initializePostHog(initialPathname?: string, initialSearch?: string): void {
  if (typeof window === 'undefined') return;
  const pathname = initialPathname || window.location.pathname;
  const search = typeof initialSearch === 'string' ? initialSearch : window.location.search;
  window.__portfolioBoot = { pathname, search };
  if (isStudioPath(pathname) || getAnalyticsPreference() === 'opted_out') return;

  const runtime = resolvePostHogRuntime({
    key: import.meta.env.VITE_POSTHOG_KEY,
    region: import.meta.env.VITE_POSTHOG_REGION,
    testModeFlag: import.meta.env.VITE_POSTHOG_TEST_MODE,
    isProd: import.meta.env.PROD,
    pathname,
    optedOut: getAnalyticsPreference() === 'opted_out',
  });

  // Expose build-time config (when provided) to public/shared/clickstream.js;
  // otherwise clickstream.js fetches runtime config from Cloudflare Worker's `/_m/cfg`.
  if (runtime.enabled && runtime.key) {
    window.__POSTHOG_CONFIG__ = {
      key: runtime.key,
      region: runtime.region,
      apiHost: runtime.apiHost,
      uiHost: runtime.uiHost,
      testMode: runtime.testMode,
    };
  }

  trackPageview(pathname, undefined, search);
}

export function trackPostHogEvent(
  eventName: string,
  payload: SanitizedAnalyticsProperties,
): void {
  if (typeof window === 'undefined') return;
  if (getAnalyticsPreference() === 'opted_out') return;

  if (window.__portfolioAnalytics) {
    window.__portfolioAnalytics.track(eventName, payload);
    return;
  }

  // Clickstream script is deferred: queue safely so early React effects are never lost.
  window.__portfolioAnalyticsQueue ??= [];
  if (window.__portfolioAnalyticsQueue.length < 200) {
    window.__portfolioAnalyticsQueue.push({ kind: 'event', event: eventName, props: payload });
  }
}

export function trackPageview(
  pathname?: string,
  extraProps?: SanitizedAnalyticsProperties,
  search?: string,
): void {
  if (typeof window === 'undefined') return;
  if (getAnalyticsPreference() === 'opted_out') return;
  const path = pathname || window.location.pathname;
  const searchStr = typeof search === 'string' ? search : window.location.search;
  if (isStudioPath(path)) return;

  if (window.__portfolioAnalytics) {
    window.__portfolioAnalytics.pageview(path, extraProps, searchStr);
    return;
  }

  window.__portfolioAnalyticsQueue ??= [];
  if (window.__portfolioAnalyticsQueue.length < 200) {
    window.__portfolioAnalyticsQueue.push({
      kind: 'pageview',
      search: searchStr,
      props: {
        ...(extraProps ?? {}),
        $current_url: `${window.location.origin}${path}${searchStr}`,
        path,
      },
    });
  }
}

export function updateAnalyticsOptOut(optedOut: boolean, shouldReload = true): void {
  setAnalyticsOptOut(optedOut);
  if (typeof window === 'undefined') return;
  if (window.__portfolioAnalytics) {
    window.__portfolioAnalytics.setOptOut(optedOut, shouldReload);
  } else if (shouldReload) {
    window.location.reload();
  }
}
