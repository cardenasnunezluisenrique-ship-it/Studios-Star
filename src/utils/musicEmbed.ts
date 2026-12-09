export type SpotifyKind = 'track' | 'album' | 'playlist' | 'episode' | 'artist';

export interface ParsedSpotifyLink {
  kind: SpotifyKind;
  id: string;
  embedUrl: string;
  openUrl: string;
  label: string;
}

export interface ParsedYouTubeLink {
  videoId?: string;
  playlistId?: string;
  openUrl: string;
  getEmbedUrl: (options?: { autoplay?: boolean; loop?: boolean }) => string;
  label: string;
}

const SPOTIFY_KIND_LABELS: Record<SpotifyKind, string> = {
  track: 'Canción de Spotify',
  album: 'Álbum de Spotify',
  playlist: 'Lista de reproducción de Spotify',
  episode: 'Episodio de Spotify',
  artist: 'Artista de Spotify',
};

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

export function parseSpotifyUrl(raw: string | undefined): ParsedSpotifyLink | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Support spotify:track:ID format
  const uriMatch = trimmed.match(/^spotify:(track|album|playlist|episode|artist):([a-zA-Z0-9]+)$/i);
  if (uriMatch) {
    const kind = uriMatch[1].toLowerCase() as SpotifyKind;
    const id = uriMatch[2];
    if (!SAFE_ID_REGEX.test(id)) return null;
    return {
      kind,
      id,
      embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
      openUrl: `https://open.spotify.com/${kind}/${id}`,
      label: SPOTIFY_KIND_LABELS[kind],
    };
  }

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase();
    if (host !== 'open.spotify.com' && host !== 'play.spotify.com') {
      return null;
    }

    // Strip optional locale prefix like /intl-es/
    const parts = parsed.pathname.split('/').filter(Boolean);
    const filtered = parts[0]?.startsWith('intl-') ? parts.slice(1) : parts;
    if (filtered.length < 2) return null;

    const kindRaw = filtered[0].toLowerCase();
    const id = filtered[1];
    if (
      kindRaw !== 'track' &&
      kindRaw !== 'album' &&
      kindRaw !== 'playlist' &&
      kindRaw !== 'episode' &&
      kindRaw !== 'artist'
    ) {
      return null;
    }
    if (!SAFE_ID_REGEX.test(id)) return null;

    const kind = kindRaw as SpotifyKind;
    return {
      kind,
      id,
      embedUrl: `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator`,
      openUrl: `https://open.spotify.com/${kind}/${id}`,
      label: SPOTIFY_KIND_LABELS[kind],
    };
  } catch {
    return null;
  }
}

export function parseYouTubeUrl(raw: string | undefined): ParsedYouTubeLink | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withProtocol);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');

    const allowedHosts = new Set([
      'youtube.com',
      'm.youtube.com',
      'music.youtube.com',
      'youtu.be',
      'youtube-nocookie.com',
    ]);
    if (!allowedHosts.has(host)) return null;

    let videoId: string | undefined;
    const listParam = parsed.searchParams.get('list')?.trim() || undefined;
    const playlistId = listParam && SAFE_ID_REGEX.test(listParam) ? listParam : undefined;

    if (host === 'youtu.be') {
      const candidate = parsed.pathname.split('/').filter(Boolean)[0];
      if (candidate && SAFE_ID_REGEX.test(candidate)) {
        videoId = candidate;
      }
    } else {
      const vParam = parsed.searchParams.get('v')?.trim();
      if (vParam && SAFE_ID_REGEX.test(vParam)) {
        videoId = vParam;
      } else {
        const segments = parsed.pathname.split('/').filter(Boolean);
        if (
          segments.length >= 2 &&
          (segments[0] === 'embed' || segments[0] === 'shorts' || segments[0] === 'live')
        ) {
          if (SAFE_ID_REGEX.test(segments[1])) {
            videoId = segments[1];
          }
        }
      }
    }

    if (!videoId && !playlistId) return null;

    const isYouTubeMusic = host === 'music.youtube.com';
    const openUrl = videoId
      ? `https://${isYouTubeMusic ? 'music' : 'www'}.youtube.com/watch?v=${videoId}${
          playlistId ? `&list=${playlistId}` : ''
        }`
      : `https://www.youtube.com/playlist?list=${playlistId}`;

    const label = isYouTubeMusic
      ? 'Canción de YouTube Music'
      : playlistId && !videoId
      ? 'Lista de YouTube'
      : 'Música de YouTube';

    return {
      videoId,
      playlistId,
      openUrl,
      label,
      getEmbedUrl: ({ autoplay = false, loop = true } = {}) => {
        const params = new URLSearchParams();
        params.set('rel', '0');
        params.set('modestbranding', '1');
        if (autoplay) params.set('autoplay', '1');

        if (videoId) {
          if (loop) {
            params.set('loop', '1');
            params.set('playlist', playlistId || videoId);
          } else if (playlistId) {
            params.set('list', playlistId);
          }
          return `https://www.youtube.com/embed/${videoId}?${params.toString()}`;
        }

        if (loop) params.set('loop', '1');
        params.set('listType', 'playlist');
        params.set('list', playlistId!);
        return `https://www.youtube.com/embed/videoseries?${params.toString()}`;
      },
    };
  } catch {
    return null;
  }
}
