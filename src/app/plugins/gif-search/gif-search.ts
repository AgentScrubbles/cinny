import { GifProvider } from '../../state/settings';
import { GifResult, GifSearchOptions, GifSearchResponse } from './types';

// Note: These are public search APIs. For production use, you should get your own API keys.
const TENOR_API_KEY = 'AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ'; // Public demo key
const GIPHY_API_KEY = 'dc6zaTOxFJmzC'; // Public beta key

/**
 * Build an mxc:// URI for a GIF using the proxy pattern.
 * Only used when a proxy server is configured.
 */
export function buildMxcUrl(proxyServer: string, gifId: string): string {
  return `mxc://${proxyServer}/${gifId}`;
}

/**
 * Search for GIFs using Tenor directly
 */
async function searchTenorDirect(options: GifSearchOptions): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    key: TENOR_API_KEY,
    limit: String(options.limit || 20),
    media_filter: 'gif',
  });

  if (options.next) {
    params.set('pos', options.next);
  }

  try {
    const response = await fetch(`https://tenor.googleapis.com/v2/search?${params}`);
    if (!response.ok) {
      throw new Error(`Tenor search failed: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      results: (data.results || []).map((gif: any) => ({
        id: gif.id,
        title: gif.content_description || 'GIF',
        url: gif.media_formats?.gif?.url || gif.url,
        previewUrl: gif.media_formats?.tinygif?.url || gif.media_formats?.gif?.url || gif.url,
        width: gif.media_formats?.gif?.dims?.[0] || 200,
        height: gif.media_formats?.gif?.dims?.[1] || 200,
      })),
      next: data.next,
    };
  } catch (error) {
    console.error('Tenor GIF search error:', error);
    return { results: [] };
  }
}

/**
 * Search for GIFs using Tenor via proxy (privacy-preserving)
 */
async function searchTenorViaProxy(
  proxyUrl: string,
  options: GifSearchOptions
): Promise<GifSearchResponse> {
  const proxyServer = new URL(proxyUrl).hostname;
  const params = new URLSearchParams({
    q: options.query,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('pos', options.next);
  }

  try {
    const response = await fetch(`${proxyUrl}/_matrix/media/unstable/search?${params}`);
    if (!response.ok) {
      throw new Error(`Tenor proxy search failed: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      results: (data.results || []).map((gif: any) => ({
        id: gif.id,
        title: gif.title || gif.content_description || 'GIF',
        url: gif.url,
        previewUrl: gif.media_formats?.tinygif?.url || gif.media_formats?.gif?.url || gif.url,
        width: gif.media_formats?.gif?.dims?.[0] || 200,
        height: gif.media_formats?.gif?.dims?.[1] || 200,
        mxcUrl: buildMxcUrl(proxyServer, gif.id),
      })),
      next: data.next,
    };
  } catch (error) {
    console.error('Tenor proxy search error:', error);
    return { results: [] };
  }
}

/**
 * Search for GIFs using Giphy directly
 */
async function searchGiphyDirect(options: GifSearchOptions): Promise<GifSearchResponse> {
  const params = new URLSearchParams({
    q: options.query,
    api_key: GIPHY_API_KEY,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('offset', options.next);
  }

  try {
    const response = await fetch(`https://api.giphy.com/v1/gifs/search?${params}`);
    if (!response.ok) {
      throw new Error(`Giphy search failed: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      results: (data.data || []).map((gif: any) => ({
        id: gif.id,
        title: gif.title || 'GIF',
        url: gif.images?.original?.url || gif.url,
        previewUrl: gif.images?.fixed_width_small?.url || gif.images?.fixed_width?.url || gif.url,
        width: parseInt(gif.images?.original?.width || '200', 10),
        height: parseInt(gif.images?.original?.height || '200', 10),
      })),
      next:
        data.pagination?.offset
          ? String(data.pagination.offset + data.pagination.count)
          : undefined,
    };
  } catch (error) {
    console.error('Giphy GIF search error:', error);
    return { results: [] };
  }
}

/**
 * Search for GIFs using Giphy via proxy (privacy-preserving)
 */
async function searchGiphyViaProxy(
  proxyUrl: string,
  options: GifSearchOptions
): Promise<GifSearchResponse> {
  const proxyServer = new URL(proxyUrl).hostname;
  const params = new URLSearchParams({
    q: options.query,
    limit: String(options.limit || 20),
  });

  if (options.next) {
    params.set('offset', options.next);
  }

  try {
    const response = await fetch(`${proxyUrl}/_matrix/media/unstable/search?${params}`);
    if (!response.ok) {
      throw new Error(`Giphy proxy search failed: ${response.statusText}`);
    }

    const data = await response.json();

    return {
      results: (data.results || []).map((gif: any) => ({
        id: gif.id,
        title: gif.title || 'GIF',
        url: gif.images?.original?.url || gif.url,
        previewUrl: gif.images?.fixed_width_small?.url || gif.images?.fixed_width?.url || gif.url,
        width: parseInt(gif.images?.original?.width || '200', 10),
        height: parseInt(gif.images?.original?.height || '200', 10),
        mxcUrl: buildMxcUrl(proxyServer, gif.id),
      })),
      next:
        data.pagination?.offset
          ? String(data.pagination.offset + data.pagination.count)
          : undefined,
    };
  } catch (error) {
    console.error('Giphy proxy search error:', error);
    return { results: [] };
  }
}

/**
 * Main GIF search function that routes to the appropriate provider
 */
export async function searchGifs(
  provider: GifProvider,
  proxyUrl: string | undefined,
  options: GifSearchOptions
): Promise<GifSearchResponse> {
  if (provider === GifProvider.Disabled) {
    return { results: [] };
  }

  if (provider === GifProvider.Tenor) {
    if (proxyUrl) {
      return searchTenorViaProxy(proxyUrl, options);
    }
    return searchTenorDirect(options);
  }

  if (provider === GifProvider.Giphy) {
    if (proxyUrl) {
      return searchGiphyViaProxy(proxyUrl, options);
    }
    return searchGiphyDirect(options);
  }

  return { results: [] };
}
