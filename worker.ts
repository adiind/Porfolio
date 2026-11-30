import { standalonePagePath } from './scripts/standalonePages';

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const canonical = new URL(url);
    if (url.hostname === 'adidesign.org' || url.hostname === 'www.adidesign.org') {
      canonical.protocol = 'https:';
      canonical.host = 'adidesign.org';
      canonical.port = '';
    }

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return canonical.href === url.href ? env.ASSETS.fetch(request) : Response.redirect(canonical, 308);
    }

    const standalone = standalonePagePath(url.pathname);
    if (standalone) {
      canonical.pathname = standalone;
      if (canonical.href !== url.href) return Response.redirect(canonical, 308);

      // Cloudflare's asset handler still resolves the underlying directory index with its slash.
      const asset = new URL(url);
      asset.pathname = `${standalone}/`;
      return env.ASSETS.fetch(new Request(asset, request));
    }

    const response = await env.ASSETS.fetch(request);
    const location = response.headers.get('Location');
    if (response.status === 307 && location) {
      canonical.pathname = new URL(location, url).pathname;
    }
    return canonical.href === url.href ? response : Response.redirect(canonical, 308);
  },
};
