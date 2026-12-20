import { describe, expect, it } from 'vitest';
import { resolvePostHogRuntime } from './posthog';

const baseInput = {
  key: 'phc_test_portfolio_key',
  region: 'us',
  testModeFlag: undefined,
  isProd: true,
  pathname: '/',
  optedOut: false,
};

describe('resolvePostHogRuntime', () => {
  it('enables configured public production collection with first-party proxy host', () => {
    expect(resolvePostHogRuntime(baseInput)).toEqual({
      enabled: true,
      key: 'phc_test_portfolio_key',
      region: 'us',
      apiHost: '/_m',
      uiHost: 'https://us.posthog.com',
      testMode: false,
    });
  });

  it('supports EU cloud uiHost', () => {
    expect(resolvePostHogRuntime({ ...baseInput, region: 'eu' })).toMatchObject({
      enabled: true,
      region: 'eu',
      apiHost: '/_m',
      uiHost: 'https://eu.posthog.com',
    });
  });

  it.each([
    ['missing key', { key: undefined }],
    ['blank key', { key: '   ' }],
    ['development build without test mode', { isProd: false }],
    ['Studio route', { pathname: '/studio' }],
    ['Studio route with slash', { pathname: '/studio/' }],
    ['visitor opt-out', { optedOut: true }],
  ])('disables build-time PostHog config for %s', (_label, override) => {
    expect(resolvePostHogRuntime({ ...baseInput, ...override }).enabled).toBe(false);
  });

  it('allows controlled local verification when test mode is enabled', () => {
    expect(resolvePostHogRuntime({
      ...baseInput,
      isProd: false,
      testModeFlag: 'true',
    })).toMatchObject({
      enabled: true,
      testMode: true,
    });
  });
});
