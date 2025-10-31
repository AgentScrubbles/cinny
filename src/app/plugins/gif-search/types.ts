export interface GifResult {
  id: string;
  title: string;
  url: string;
  previewUrl: string;
  width: number;
  height: number;
  mxcUrl?: string;
}

export interface GifSearchResponse {
  results: GifResult[];
  next?: string;
}

export interface GifSearchOptions {
  query: string;
  limit?: number;
  next?: string;
}
