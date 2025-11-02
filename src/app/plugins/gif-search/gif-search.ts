import { KnownGifProxy } from '../../state/settings';
import { GifResult, GifSearchOptions, GifSearchResponse } from './types';

/**
 * Build an mxc:// URI for a GIF using the proxy pattern.
 * The proxy server acts as a Matrix media server that redirects to the actual GIF provider.
 * Format: mxc://proxy-server/gif-id
 */
export function buildMxcUrl(proxyServer: string, gifId: string): string {
  return `mxc://${proxyServer}/${gifId}`;
}

/**
 * Search GIFs using Giphy API directly (mautrix style)
 */
async function searchGiphyDirect(
  proxy: KnownGifProxy,
  options: GifSearchOptions,
  apiKey: string
): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    api_key: apiKey,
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
  const mxcServer = proxy.url.startsWith('mxc://')
    ? proxy.url.substring(6)
    : new URL(proxy.url).hostname;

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
 * Search GIFs using a custom proxy endpoint
 */
async function searchCustomProxy(
  proxy: KnownGifProxy,
  options: GifSearchOptions,
  searchPath: string
): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('pos', options.next);
  }

  // Ensure searchPath starts with /
  const normalizedPath = searchPath.startsWith('/') ? searchPath : `/${searchPath}`;
  const response = await fetch(`${proxy.url}${normalizedPath}?${params}`);

  if (!response.ok) {
    throw new Error(`GIF search failed (${response.status}): ${response.statusText}`);
  }

  const data = await response.json();

  return {
    results: (data.results || []).map((gif: any) => ({
      id: gif.id,
      title: gif.body || gif.title || gif.content_description || 'GIF',
      url: gif.http_url || gif.url,
      previewUrl: gif.thumbnail_url || gif.preview_url || gif.http_url || gif.url,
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
export async function searchGifs(
  proxy: KnownGifProxy,
  options: GifSearchOptions,
  additionalSettings?: {
    apiKey?: string;
    searchPath?: string;
  }
): Promise<GifSearchResponse> {
  try {
    // Handle Giphy direct mode (like mautrix)
    if (proxy.mode === 'giphy-direct') {
      const apiKey = additionalSettings?.apiKey;
      if (!apiKey) {
        throw new Error('Giphy API key is required for direct mode');
      }
      return await searchGiphyDirect(proxy, options, apiKey);
    }

    // Handle custom proxy mode
    if (proxy.id === 'custom') {
      const searchPath = additionalSettings?.searchPath || '/search';
      return await searchCustomProxy(proxy, options, searchPath);
    }

    // Handle standard Matrix media proxy mode
    const params = new URLSearchParams({
      q: options.query,
      limit: String(options.limit || 20),
    });

    if (options.next) {
      params.set('pos', options.next);
    }

    const response = await fetch(`${proxy.url}/_matrix/media/unstable/search?${params}`);

    if (!response.ok) {
      throw new Error(`GIF search failed (${response.status}): ${response.statusText}`);
    }

    const data = await response.json();

    // Extract the proxy server hostname for mxc:// URLs
    const proxyServer = new URL(proxy.url).hostname;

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
