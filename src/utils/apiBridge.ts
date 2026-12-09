// Bridges relative /api/* and /downloads/* requests when running inside the
// standalone offline-bundled Android APK (https://appassets.androidplatform.net).

declare global {
  interface Window {
    __STUDIOS_STAR_API_BASE__?: string;
    __STUDIOS_STAR_FETCH_BRIDGED__?: boolean;
  }
}

const DEFAULT_REMOTE_API_ORIGIN =
  import.meta.env.VITE_API_ORIGIN?.trim().replace(/\/+$/, '') ||
  'https://ais-pre-k3hnyzzkvjgkm7ywscypt7-567722766603.us-west1.run.app';

export function isBundledStandaloneApk(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.hostname === 'appassets.androidplatform.net' ||
    (typeof navigator !== 'undefined' && navigator.userAgent.includes('StudiosStarApp/'))
  );
}

export function resolveApiUrl(inputPath: string): string {
  if (!inputPath.startsWith('/')) return inputPath;
  if (typeof window === 'undefined') return inputPath;
  if (window.location.hostname !== 'appassets.androidplatform.net') {
    return inputPath;
  }
  const base = (window.__STUDIOS_STAR_API_BASE__ || DEFAULT_REMOTE_API_ORIGIN).replace(/\/+$/, '');
  return `${base}${inputPath}`;
}

export function installStandaloneApiBridge(): void {
  if (typeof window === 'undefined' || window.__STUDIOS_STAR_FETCH_BRIDGED__) return;
  if (window.location.hostname !== 'appassets.androidplatform.net') return;

  const nativeFetch = window.fetch.bind(window);
  window.__STUDIOS_STAR_FETCH_BRIDGED__ = true;

  window.fetch = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    if (typeof input === 'string' && (input.startsWith('/api/') || input.startsWith('/downloads/'))) {
      return nativeFetch(resolveApiUrl(input), init);
    }
    if (input instanceof URL && input.origin === window.location.origin) {
      if (input.pathname.startsWith('/api/') || input.pathname.startsWith('/downloads/')) {
        return nativeFetch(resolveApiUrl(`${input.pathname}${input.search}`), init);
      }
    }
    if (input instanceof Request) {
      try {
        const reqUrl = new URL(input.url);
        if (
          reqUrl.origin === window.location.origin &&
          (reqUrl.pathname.startsWith('/api/') || reqUrl.pathname.startsWith('/downloads/'))
        ) {
          const rewritten = new Request(resolveApiUrl(`${reqUrl.pathname}${reqUrl.search}`), input);
          return nativeFetch(rewritten, init);
        }
      } catch {
        // Fallback to native fetch
      }
    }
    return nativeFetch(input, init);
  };
}
