import { KnownGifProxy } from '../../state/settings';

export type GifResult = {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
  mxcUrl?: string;
};

export type GifSearchResponse = {
  results: GifResult[];
  next?: string;
};

export type GifSearchOptions = KnownGifProxy & {
  query: string;
  limit?: number;
  next?: string;
  apiKey?: string;
  searchPath?: string;
};
