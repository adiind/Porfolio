import { describe, expect, it } from 'vitest';
import {
  buildConfigPayload,
  isPostHogProxyPath,
  resolvePostHogHosts,
  resolveProxyTarget,
} from './posthogProxy';

describe('posthogProxy', () => {
  it('detects /_m proxy paths without matching unrelated routes', () => {
    expect(isPostHogProxyPath('/_m')).toBe(true);
    expect(isPostHogProxyPath('/_m/cfg')).toBe(true);
    expect(isPostHogProxyPath('/_m/static/array.js')).toBe(true);
    expect(isPostHogProxyPath('/_m/e/')).toBe(true);
    expect(isPostHogProxyPath('/')).toBe(false);
    expect(isPostHogProxyPath('/_mat')).toBe(false);
    expect(isPostHogProxyPath('/work/bot')).toBe(false);
  });

  it('resolves US and EU upstream hosts accurately', () => {
    expect(resolvePostHogHosts(undefined)).toEqual({
      region: 'us',
      apiHost: 'us.i.posthog.com',
      assetsHost: 'us-assets.i.posthog.com',
      uiHost: 'https://us.posthog.com',
    });
    expect(resolvePostHogHosts('EU')).toEqual({
      region: 'eu',
      apiHost: 'eu.i.posthog.com',
      assetsHost: 'eu-assets.i.posthog.com',
      uiHost: 'https://eu.posthog.com',
    });
  });

  it('routes /_m/static/* to the assets host and /_m/* to the API host', () => {
    const assetTarget = resolveProxyTarget(new URL('https://adidesign.org/_m/static/array.js?v=1'), 'us');
    expect(assetTarget?.kind).toBe('static');
    expect(assetTarget?.upstreamUrl).toBe('https://us-assets.i.posthog.com/static/array.js?v=1');

    const apiTarget = resolveProxyTarget(new URL('https://adidesign.org/_m/i/v0/e/?ip=1&ver=1.0'), 'eu');
    expect(apiTarget?.kind).toBe('api');
    expect(apiTarget?.upstreamUrl).toBe('https://eu.i.posthog.com/i/v0/e/?ip=1&ver=1.0');

    const cfgTarget = resolveProxyTarget(new URL('https://adidesign.org/_m/cfg'), 'us');
    expect(cfgTarget?.kind).toBe('config');
  });

  it('rejects path traversal under /_m/', () => {
    expect(resolveProxyTarget(new URL('https://adidesign.org/_m/static/..%2Fsecret'), 'us')).toBeNull();
    expect(resolveProxyTarget(new URL('https://adidesign.org/_m/%2e%2e/secret'), 'us')).toBeNull();
    expect(resolveProxyTarget(new URL('https://adidesign.org/_m/../secret'), 'us')).toBeNull();
  });

  it('builds public config payload with enabled false when key is empty', () => {
    expect(buildConfigPayload({})).toEqual({
      enabled: false,
      key: '',
      region: 'us',
      apiHost: '/_m',
      uiHost: 'https://us.posthog.com',
    });
    expect(buildConfigPayload({ POSTHOG_KEY: 'phc_test123', POSTHOG_REGION: 'eu' })).toEqual({
      enabled: true,
      key: 'phc_test123',
      region: 'eu',
      apiHost: '/_m',
      uiHost: 'https://eu.posthog.com',
    });
  });
});
