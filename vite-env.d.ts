/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ANALYTICS_DEBUG?: string;
  readonly VITE_OPENPANEL_API_URL?: string;
  readonly VITE_OPENPANEL_CLIENT_ID?: string;
  readonly VITE_OPENPANEL_ENABLED?: string;
  readonly VITE_OPENPANEL_TEST_MODE?: string;
  readonly VITE_POSTHOG_KEY?: string;
  readonly VITE_POSTHOG_REGION?: string;
  readonly VITE_POSTHOG_TEST_MODE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

interface PortfolioAnalyticsBridge {
  track: (eventName: string, properties?: Record<string, string | number | boolean>) => void;
  pageview: (pathname?: string, extraProps?: Record<string, string | number | boolean>, search?: string) => void;
  setOptOut: (optedOut: boolean, shouldReload?: boolean) => void;
  isOptedOut: () => boolean;
  trackEngagement: (
    contentType: string,
    contentId: string,
    extraProps?: Record<string, string | number | boolean>,
  ) => { flush: () => void };
  detectSurface: (pathname?: string) => string;
  ready: (fn: (posthog: unknown) => void) => void;
  bootNow: () => void;
}

interface Window {
  __portfolioBoot?: {
    pathname: string;
    search: string;
  };
  __POSTHOG_CONFIG__?: {
    key: string;
    region?: 'us' | 'eu';
    apiHost?: string;
    uiHost?: string;
    testMode?: boolean;
  };
  __portfolioAnalytics?: PortfolioAnalyticsBridge;
  __portfolioAnalyticsQueue?: Array<{
    kind: 'event' | 'pageview';
    event?: string;
    search?: string;
    props: Record<string, string | number | boolean>;
  }> | null;
  zaraz?: {
    track?: (eventName: string, properties?: Record<string, string | number | boolean>) => void | Promise<void>;
  };
  posthog?: {
    capture?: (eventName: string, properties?: Record<string, string | number | boolean>) => void;
    opt_out_capturing?: () => void;
    opt_in_capturing?: () => void;
    stopSessionRecording?: () => void;
  };
  plausible?: (
    eventName: string,
    options?: { props?: Record<string, string | number | boolean> }
  ) => void;
  umami?: {
    track?: (eventName: string, properties?: Record<string, string | number | boolean>) => void;
  };
}
