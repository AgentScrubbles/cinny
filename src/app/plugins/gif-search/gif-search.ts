import { getSettings, KNOWN_GIF_PROXIES, KnownGiphyType } from '../../state/settings';
import { GifSearchOptions, GifSearchResponse } from './types';

/**
 * Build an mxc:// URI for a GIF using the proxy pattern.
 * The proxy server acts as a Matrix media server that redirects to the actual GIF provider.
 * Format: mxc://proxy-server/gif-id
 */
export function buildMxcUrl(proxyServer: string, gifId: string): string {
  return `mxc://${proxyServer}/${gifId}`;
}

/**
 * Get the active GIF proxy configuration from settings
 * Returns null if GIF search is disabled
 */
export function getActiveGifProxy(): GifSearchOptions | null {
  const settings = getSettings();

  if (!settings?.gifProxyId) return null;

  let options: GifSearchOptions = KNOWN_GIF_PROXIES.find(
    (proxy) => proxy.id === settings.gifProxyId
  ) as GifSearchOptions;

  if (settings.gifProxyId === 'custom') {
    if (!settings.gifCustomProxyUrl) {
      return null;
    }
    options = {
      id: 'custom',
      name: 'Custom Proxy',
      url: settings.gifCustomProxyUrl,
      mode: KnownGiphyType.CUSTOM_PATH,
      searchPath: settings.gifSearchPath,
      query: '',
    };
  }
  switch (options?.mode) {
    case KnownGiphyType.GIPHY:
      options.apiKey = settings.gifGiphyApiKey;
      break;
    case KnownGiphyType.TENOR:
      options.apiKey = settings.gifTenorApiKey;
      break;
    default:
      break;
  }

  return options;
}

/**
 * Search GIFs using Giphy API
 */
async function searchGiphyDirect(options: GifSearchOptions): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    api_key: options.apiKey as string,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('offset', options.next);
  }

  const response = await fetch(`https://api.giphy.com/v1/gifs/search?${params}`);

  if (!response.ok) {
    throw new Error(`Giphy API failed (${response.status}): ${response.statusText}`);
  }

  const data = await response.json();

  if (!data.data || data.data.length === 0) {
    return { results: [] };
  }

  // Extract the mxc server from the proxy URL (e.g., "mxc://giphy.mau.dev" -> "giphy.mau.dev")
  const mxcServer = options.url.startsWith('mxc://')
    ? options.url.substring(6)
    : new URL(options.url).hostname;

  return {
    results: data.data.map((gif: any) => ({
      id: gif.id,
      title: gif.title || 'GIF',
      url: gif.images?.original?.url || gif.url,
      previewUrl:
        gif.images?.fixed_height_small?.url ||
        gif.images?.preview_gif?.url ||
        gif.images?.original?.url,
      width: parseInt(gif.images?.original?.width || '200', 10),
      height: parseInt(gif.images?.original?.height || '200', 10),
      mxcUrl: buildMxcUrl(mxcServer, gif.id),
    })),
    next: data.pagination?.offset ? String(data.pagination.offset + data.data.length) : undefined,
  };
}

/**
 * Search GIFs using Tenor API directly
 */
async function searchTenorDirect(options: GifSearchOptions): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    key: options.apiKey as string,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('offset', options.next);
  }

  const response = await fetch(`https://tenor.googleapis.com/v2/search?${params}`);

  if (!response.ok) {
    throw new Error(`Giphy API failed (${response.status}): ${response.statusText}`);
  }

  const data = await response.json();
  if (!data.results || data.results.length === 0) {
    return { results: [] };
  }

  // Extract the mxc server from the proxy URL (e.g., "mxc://giphy.mau.dev" -> "giphy.mau.dev")
  const mxcServer = options.url.startsWith('mxc://')
    ? options.url.substring(6)
    : new URL(options.url).hostname;

  return {
    results: data.results.map((gif: any) => {
      const previewFormat = gif.media_formats?.mediumgif ?? gif.media_formats?.gif;
      const actualFormat =
        gif.media_formats?.gif ?? gif.media_formats?.webm ?? gif.media_formats?.webp;
      return {
        id: gif.id,
        title: gif.title || 'GIF',
        alt: gif.content_description,
        url: actualFormat?.url ?? gif.url,
        previewUrl: previewFormat?.url || gif.url,
        width: parseInt(actualFormat?.dims?.[0] || '200', 10),
        height: parseInt(actualFormat?.dims?.[1] || '200', 10),
        mxcUrl: buildMxcUrl(mxcServer, gif.id),
      };
    }),
    next: data.next,
  };
}

/**
 * Search GIFs using a custom proxy endpoint
 */
async function searchCustomProxy(options: GifSearchOptions): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('pos', options.next);
  }

  // Ensure searchPath starts with /
  const normalizedPath = options.searchPath?.startsWith('/')
    ? options.searchPath
    : `/${options.searchPath}`;
  const response = await fetch(`${options.url}${normalizedPath}?${params}`);

  if (!response.ok) {
    throw new Error(`GIF search failed (${response.status}): ${response.statusText}`);
  }

  const data = await response.json();

  return {
    results: (data.results || []).map((gif: any) => ({
      id: gif.id,
      title: gif.body || gif.title || gif.content_description || 'GIF',
      url: gif.http_url || gif.url,
      previewUrl: gif.preview_url || gif.http_url || gif.url,
      width: gif.info?.w || gif.width || 200,
      height: gif.info?.h || gif.height || 200,
      mxcUrl: gif.mxc || gif.mxc_url || gif.url,
    })),
    next: data.next,
  };
}

/**
 * Search for GIFs using a Matrix proxy server or direct Giphy API
 */
export async function searchGifs(options: GifSearchOptions): Promise<GifSearchResponse> {
  try {
    // Handle Giphy direct mode (like mautrix)
    if (options.mode === KnownGiphyType.GIPHY) {
      const apiKey = options?.apiKey;
      if (!apiKey) {
        throw new Error(`Giphy API key is required for ${options.name}`);
      }
      return await searchGiphyDirect(options);
    }

    if (options.mode === KnownGiphyType.TENOR) {
      const apiKey = options?.apiKey;
      if (!apiKey) {
        throw new Error(`Tenor API key is required for ${options.name}`);
      }
      return await searchTenorDirect(options);
    }

    // Handle custom proxy mode
    if (options.id === 'custom') {
      let searchPath = options?.searchPath;
      if (!searchPath) {
        // eslint-disable-next-line no-console
        console.warn(
          `Gif Picker: Search path was not set for ${options.name}. We will attempt to use the default /search`
        );
        searchPath = '/search';
      }
      return await searchCustomProxy(options);
    }

    // Handle standard Matrix media proxy mode
    const params = new URLSearchParams({
      q: options.query,
      limit: String(options.limit || 20),
    });

    if (options.next) {
      params.set('pos', options.next);
    }

    const response = await fetch(`${options.url}/_matrix/media/unstable/search?${params}`);

    if (!response.ok) {
      throw new Error(`GIF search failed (${response.status}): ${response.statusText}`);
    }

    const data = await response.json();

    // Extract the proxy server hostname for mxc:// URLs
    const proxyServer = new URL(options.url).hostname;

    return {
      results: (data.results || []).map((gif: any) => ({
        id: gif.id,
        title: gif.title || gif.content_description || 'GIF',
        url: gif.url,
        previewUrl:
          gif.preview_url ||
          gif.media_formats?.tinygif?.url ||
          gif.media_formats?.gif?.url ||
          gif.url,
        width: gif.width || gif.media_formats?.gif?.dims?.[0] || 200,
        height: gif.height || gif.media_formats?.gif?.dims?.[1] || 200,
        mxcUrl: buildMxcUrl(proxyServer, gif.id),
      })),
      next: data.next,
    };
  } catch (error) {
    console.error('GIF search error:', error);
    throw error; // Re-throw to allow component to handle with specific error messages
  }
}
