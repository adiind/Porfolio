/**
 * Unified first-party PostHog clickstream runtime for all 4 portfolio surfaces:
 *   1. Desktop 3D Mat & Flip Books (/, /mat, /book/*)
 *   2. Case Study & Experience Branch Pages (/work/*, /experience/*)
 *   3. Phone / Narrow Flat Home (/home-flat/)
 *   4. Standalone 3D Sub-Apps (/work/bot/, /work/sound-youve-been-wearing/)
 *
 * Design guarantees:
 * - Zero impact on 3D mat `litMs` or phone `phoneHomeKB` budgets: PostHog's SDK
 *   and session replay recorder load lazily only after the mat lights up (or after
 *   window load + idle on static pages). Early events are buffered and flushed in order.
 * - First-party proxy via `/_m/` (handled by worker.ts), with config fetched from
 *   `/_m/cfg` (or build-time `window.__POSTHOG_CONFIG__`).
 * - Never makes proxy network calls on localhost/127.0.0.1 unless explicitly enabled
 *   with `?ph_debug=1` or `window.__POSTHOG_CONFIG__.testMode === true`.
 * - Privacy-first: honors `portfolio_analytics_opt_out`, strips disallowed PII keys,
 *   excludes `/studio`, masks all inputs in session replay, and keeps `recordCanvas: false`
 *   so Three.js WebGL stays at 60 FPS with zero readPixels stalls.
 * - Same-origin iframe bridge: framed story pages post events up via `postMessage`
 *   so all scroll-depth and in-story interactions stay inside one visitor session.
 */
(function () {
  if (typeof window === 'undefined' || window.__portfolioAnalytics) return;

  var OPT_OUT_KEY = 'portfolio_analytics_opt_out';
  var MSG_TYPE = 'portfolio-clickstream';
  var MAX_QUEUE = 200;
  var DISALLOWED = {
    name: 1,
    first_name: 1,
    last_name: 1,
    full_name: 1,
    email: 1,
    message: 1,
    input: 1,
    text: 1,
    query: 1,
    search: 1,
  };

  var isFramed = (function () {
    try {
      return window.parent !== window;
    } catch {
      return true;
    }
  })();

  var bootInfo = window.__portfolioBoot || {};
  var initialPath = bootInfo.pathname || window.location.pathname;
  var initialSearch = typeof bootInfo.search === 'string' ? bootInfo.search : window.location.search;
  var params = new URLSearchParams(initialSearch || window.location.search);
  var debugFlag = params.get('ph_debug') === '1';

  function isStudio(pathname) {
    return /^\/studio\/?$/i.test(pathname || window.location.pathname);
  }

  function isLocalHost() {
    var h = window.location.hostname;
    return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '[::1]';
  }

  function isOptedOut() {
    try {
      return window.localStorage.getItem(OPT_OUT_KEY) === 'true';
    } catch {
      return true;
    }
  }

  function viewportBucket() {
    var w = window.innerWidth || 0;
    if (w < 640) return 'mobile';
    if (w < 1024) return 'tablet';
    return 'desktop';
  }

  function detectSurface(pathname) {
    var p = (pathname || window.location.pathname || '/').toLowerCase();
    if (p.indexOf('/home-flat') === 0) return 'home_flat';
    if (p.indexOf('/work/bot') === 0) return 'app_bot';
    if (p.indexOf('/work/sound-youve-been-wearing') === 0) return 'app_sound';
    if (p.indexOf('/work/muse') === 0) return 'app_muse';
    if (p.indexOf('/book') === 0) return 'book';
    if (p.indexOf('/work/') === 0) return 'branch_work';
    if (p.indexOf('/experience/') === 0) return 'branch_experience';
    if (p === '/' || p === '/mat' || p === '/mat/') return 'mat_3d';
    return 'other';
  }

  function sanitize(input) {
    var out = {};
    if (!input || typeof input !== 'object') return out;
    var keys = Object.keys(input);
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (DISALLOWED[k.toLowerCase()]) continue;
      var v = input[k];
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        if (typeof v === 'number' && !isFinite(v)) continue;
        out[k] = v;
      }
    }
    return out;
  }

  function logDebug() {
    if (!debugFlag) return;
    try {
      var args = ['[clickstream]'].concat(Array.prototype.slice.call(arguments));
      console.info.apply(console, args);
    } catch {
      // ignore console errors
    }
  }

  var initialSurface = detectSurface(initialPath);
  var preQueued = Array.isArray(window.__portfolioAnalyticsQueue) ? window.__portfolioAnalyticsQueue.slice(0, MAX_QUEUE) : [];
  window.__portfolioAnalyticsQueue = null;
  var queue = [];

  var readyCallbacks = [];
  var phReady = false;
  var bootStarted = false;
  var lastPageviewPath = null;

  function enqueue(item) {
    if (queue.length >= MAX_QUEUE) queue.shift();
    queue.push(item);
  }

  function dispatchNow(item) {
    if (!window.posthog || typeof window.posthog.capture !== 'function') return;
    try {
      if (item.kind === 'pageview') {
        window.posthog.capture('$pageview', item.props);
      } else {
        window.posthog.capture(item.event, item.props);
      }
    } catch {
      // never throw from analytics
    }
  }

  function flushQueue() {
    if (!phReady) return;
    while (queue.length > 0) {
      dispatchNow(queue.shift());
    }
    while (readyCallbacks.length > 0) {
      var fn = readyCallbacks.shift();
      try {
        fn(window.posthog);
      } catch {
        // ignore listener errors
      }
    }
  }

  function postToParent(eventName, props) {
    try {
      window.parent.postMessage({ type: MSG_TYPE, event: eventName, props: props }, window.location.origin);
    } catch {
      // cross-origin parent: ignore safely
    }
  }

  function track(eventName, rawProps) {
    if (!eventName || typeof eventName !== 'string') return;
    if (isOptedOut() || isStudio(window.location.pathname)) return;
    var payload = sanitize(rawProps);
    if (!payload.path) payload.path = window.location.pathname;
    if (!payload.portfolio_surface) payload.portfolio_surface = detectSurface(payload.path);
    if (!payload.viewport_bucket) payload.viewport_bucket = viewportBucket();

    logDebug(eventName, payload);

    if (isFramed) {
      postToParent(eventName, payload);
      return;
    }

    var item = { kind: 'event', event: eventName, props: payload };
    if (phReady) dispatchNow(item);
    else enqueue(item);
  }

  function pageview(pathname, extraProps, searchStr) {
    if (isFramed || isOptedOut()) return;
    var p = typeof pathname === 'string' && pathname.length > 0 ? pathname : window.location.pathname;
    if (isStudio(p)) return;
    if (lastPageviewPath === p) return;
    lastPageviewPath = p;

    var q = typeof searchStr === 'string' ? searchStr : (p === initialPath ? initialSearch : window.location.search);
    var payload = sanitize(extraProps);
    payload.$current_url = window.location.origin + p + (q || '');
    payload.path = p;
    payload.portfolio_surface = detectSurface(p);
    payload.viewport_bucket = viewportBucket();

    // "/" forwards phones to /home-flat/ and leaves the real referrer here (index.html): one use, then gone.
    if (payload.portfolio_surface === 'home_flat') {
      try {
        var from = window.sessionStorage.getItem('portfolio_arrival');
        window.sessionStorage.removeItem('portfolio_arrival');
        if (from !== null) {
          payload.$referrer = from || '$direct';
          payload.$referring_domain = from ? new URL(from).host : '$direct';
        }
      } catch {
        // storage blocked or a malformed referrer
      }
    }

    // Preserve UTM attribution params even when deep-link replaceState strips location.search
    if (q) {
      try {
        var sp = new URLSearchParams(q);
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) {
          var v = sp.get(k);
          if (v && !payload[k]) payload[k] = v;
        });
      } catch {
        // ignore invalid search
      }
    }

    logDebug('$pageview', payload);

    var item = { kind: 'pageview', props: payload };
    if (phReady) dispatchNow(item);
    else enqueue(item);
  }

  function setOptOut(optedOut, shouldReload) {
    try {
      if (optedOut) window.localStorage.setItem(OPT_OUT_KEY, 'true');
      else window.localStorage.removeItem(OPT_OUT_KEY);
    } catch {
      // storage blocked
    }
    if (optedOut) {
      queue.length = 0;
      try {
        window.posthog && window.posthog.opt_out_capturing && window.posthog.opt_out_capturing();
        window.posthog && window.posthog.stopSessionRecording && window.posthog.stopSessionRecording();
      } catch {
        // ignore
      }
    } else {
      try {
        window.posthog && window.posthog.opt_in_capturing && window.posthog.opt_in_capturing();
      } catch {
        // ignore
      }
    }
    if (shouldReload) window.location.reload();
  }

  function trackEngagement(contentType, contentId, extraProps) {
    var activeMs = 0;
    var startedAt = null;
    var flushed = false;
    var pageVisible = document.visibilityState !== 'hidden';
    var focused = typeof document.hasFocus === 'function' ? document.hasFocus() : true;

    function now() {
      return typeof performance !== 'undefined' ? performance.now() : Date.now();
    }

    function sync() {
      var active = pageVisible && focused;
      if (active && startedAt === null) {
        startedAt = now();
      } else if (!active && startedAt !== null) {
        activeMs += Math.max(0, now() - startedAt);
        startedAt = null;
      }
    }

    function flush() {
      if (flushed) return;
      flushed = true;
      if (startedAt !== null) {
        activeMs += Math.max(0, now() - startedAt);
        startedAt = null;
      }
      var seconds = Math.round(activeMs / 1000 / 5) * 5;
      if (seconds < 5) return;
      if (seconds > 1800) seconds = 1800;
      var payload = Object.assign({}, extraProps || {}, {
        content_type: contentType,
        content_id: contentId,
        engaged_seconds: seconds,
        device_mode: viewportBucket(),
      });
      track('content_engaged', payload);
    }

    document.addEventListener('visibilitychange', function () {
      pageVisible = document.visibilityState !== 'hidden';
      sync();
    });
    window.addEventListener('focus', function () {
      focused = true;
      sync();
    });
    window.addEventListener('blur', function () {
      focused = false;
      sync();
    });
    window.addEventListener('pagehide', flush);
    sync();

    return { flush: flush };
  }

  function resolveConfig() {
    var inline = window.__POSTHOG_CONFIG__;
    if (inline && typeof inline.key === 'string' && inline.key.length > 0) {
      return Promise.resolve({
        enabled: true,
        key: inline.key,
        region: inline.region === 'eu' ? 'eu' : 'us',
        apiHost: inline.apiHost || '/_m',
        uiHost: inline.uiHost || (inline.region === 'eu' ? 'https://eu.posthog.com' : 'https://us.posthog.com'),
        testMode: Boolean(inline.testMode),
      });
    }

    // Never hit /_m/cfg on local static dev servers unless explicitly testing.
    if (isLocalHost() && !debugFlag && !(inline && inline.testMode)) {
      return Promise.resolve({ enabled: false });
    }

    return fetch('/_m/cfg', { credentials: 'omit', cache: 'default' })
      .then(function (res) {
        if (!res.ok) return { enabled: false };
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('application/json') === -1) return { enabled: false };
        return res.json();
      })
      .catch(function () {
        return { enabled: false };
      });
  }

  function loadPostHogScript(apiHost) {
    return new Promise(function (resolve, reject) {
      if (window.posthog && typeof window.posthog.init === 'function') {
        resolve();
        return;
      }
      var s = document.createElement('script');
      s.async = true;
      s.src = apiHost.replace(/\/$/, '') + '/static/array.js';
      s.onload = function () {
        resolve();
      };
      s.onerror = function (err) {
        reject(err);
      };
      (document.head || document.documentElement).appendChild(s);
    });
  }

  function bootPostHog() {
    if (bootStarted || isFramed || isOptedOut() || isStudio(window.location.pathname)) return;
    bootStarted = true;

    resolveConfig().then(function (cfg) {
      if (!cfg || !cfg.enabled || !cfg.key) {
        logDebug('PostHog disabled (no project key configured)');
        return;
      }
      if (isOptedOut()) return;

      var apiHost = cfg.apiHost || '/_m';
      var uiHost = cfg.uiHost || (cfg.region === 'eu' ? 'https://eu.posthog.com' : 'https://us.posthog.com');

      loadPostHogScript(apiHost)
        .then(function () {
          if (isOptedOut() || !window.posthog || typeof window.posthog.init !== 'function') return;
          window.posthog.init(cfg.key, {
            api_host: apiHost,
            ui_host: uiHost,
            person_profiles: 'identified_only',
            autocapture: true,
            capture_pageview: false,
            capture_pageleave: true,
            capture_dead_clicks: true,
            capture_performance: true,
            enable_heatmaps: true,
            disable_session_recording: false,
            session_recording: {
              maskAllInputs: true,
              maskTextSelector: '[data-ph-mask]',
              blockClass: 'ph-no-capture',
              recordCrossOriginIframes: false,
              recordCanvas: false,
            },
            sanitize_properties: function (props) {
              if (!props || typeof props !== 'object') return props;
              var cleaned = Object.assign({}, props);
              var keys = Object.keys(cleaned);
              for (var i = 0; i < keys.length; i++) {
                if (DISALLOWED[keys[i].toLowerCase()]) delete cleaned[keys[i]];
              }
              return cleaned;
            },
            loaded: function (ph) {
              try {
                ph.register({
                  portfolio_surface: initialSurface,
                  viewport_bucket: viewportBucket(),
                });
              } catch {
                // ignore
              }
              phReady = true;
              logDebug('PostHog ready', { apiHost: apiHost, region: cfg.region });
              flushQueue();
            },
          });
        })
        .catch(function (err) {
          logDebug('PostHog script load failed', err);
        });
    });
  }

  function scheduleIdle(fn) {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(fn, { timeout: 2500 });
    } else {
      window.setTimeout(fn, 250);
    }
  }

  function scheduleBoot() {
    // Our own robots (the live check, Playwright) open every page on every deploy: they are not visitors.
    if (navigator.webdriver && !debugFlag) return;
    if (isFramed || isOptedOut() || isStudio(window.location.pathname)) return;

    // On the 3D mat (/ or /mat), never fetch analytics until the mat has lit up
    // so `litMs` and first-frame bandwidth remain completely unaffected.
    var isMat = window.__shipDoor === 'mat' || (!window.__shipDoor && initialSurface === 'mat_3d' && document.getElementById('root'));
    if (isMat) {
      var done = false;
      var trigger = function () {
        if (done) return;
        done = true;
        if (observer) observer.disconnect();
        window.setTimeout(function () {
          scheduleIdle(bootPostHog);
        }, 1200);
      };
      if (document.querySelector('.fb-root[data-lit="true"]')) {
        trigger();
        return;
      }
      var observer = typeof MutationObserver !== 'undefined'
        ? new MutationObserver(function () {
          if (document.querySelector('.fb-root[data-lit="true"]')) trigger();
        })
        : null;
      if (observer) {
        observer.observe(document.documentElement, { subtree: true, attributes: true, attributeFilter: ['data-lit'], childList: true });
      }
      // Wait generously (25s) so slow-CPU / software WebGL lighting is never contended.
      window.setTimeout(trigger, 25000);
      return;
    }

    // On static pages (/home-flat/, /work/bot/, /work/sound-youve-been-wearing/) and branch pages:
    // wait until after `load` + 900 ms so first-load byte budgets stay unaffected.
    var startAfterLoad = function () {
      window.setTimeout(function () {
        scheduleIdle(bootPostHog);
      }, 900);
    };
    if (document.readyState === 'complete') startAfterLoad();
    else window.addEventListener('load', startAfterLoad, { once: true });
  }

  // Receive clickstream events posted from same-origin story/embed iframes.
  if (!isFramed) {
    window.addEventListener('message', function (event) {
      if (event.origin !== window.location.origin) return;
      var data = event.data;
      if (!data || data.type !== MSG_TYPE || typeof data.event !== 'string') return;
      track(data.event, data.props);
    });
  }

  window.__portfolioAnalytics = {
    track: track,
    pageview: pageview,
    setOptOut: setOptOut,
    isOptedOut: isOptedOut,
    trackEngagement: trackEngagement,
    detectSurface: detectSurface,
    ready: function (fn) {
      if (typeof fn !== 'function') return;
      if (phReady) fn(window.posthog);
      else readyCallbacks.push(fn);
    },
    bootNow: bootPostHog,
  };

  // Replay any early events queued by index.tsx before this deferred script ran,
  // enriching each with portfolio_surface, viewport_bucket, sanitization, and UTM attribution.
  for (var qi = 0; qi < preQueued.length; qi++) {
    var entry = preQueued[qi];
    if (!entry) continue;
    if (entry.kind === 'pageview') {
      pageview(entry.props && entry.props.path, entry.props, entry.search);
    } else if (entry.event) {
      track(entry.event, entry.props);
    }
  }

  // Auto-emit initial pageview on non-React static surfaces (/home-flat/, /work/bot/, /work/sound-youve-been-wearing/).
  // React pages (with #root) call `pageview(BOOT.pathname, ..., BOOT.search)` explicitly in index.tsx so deep-link
  // normalization never creates a bogus `/` -> `/work/<id>` double pageview.
  if (!isFramed && !document.getElementById('root')) {
    pageview(initialPath, undefined, initialSearch);
  }

  scheduleBoot();
})();
