import React, { ChangeEventHandler, useCallback, useEffect, useRef, useState } from 'react';
import { Box, Input, Scroll, Spinner, Text, color, config } from 'folds';
import { toRem } from 'folds';
import FocusTrap from 'focus-trap-react';
import { GifResult, searchGifs } from '../../plugins/gif-search';
import { useSetting } from '../../state/hooks/settings';
import { getActiveGifProxy, settingsAtom } from '../../state/settings';
import { GifPickerProps } from './types';

export function GifPicker({ onGifSelect, requestClose }: GifPickerProps) {
  const [gifProxyId] = useSetting(settingsAtom, 'gifProxyId');
  const [gifCustomProxyUrl] = useSetting(settingsAtom, 'gifCustomProxyUrl');
  const [gifGiphyApiKey] = useSetting(settingsAtom, 'gifGiphyApiKey');
  const [gifSearchPath] = useSetting(settingsAtom, 'gifSearchPath');
  const activeProxy = getActiveGifProxy({ gifProxyId, gifCustomProxyUrl } as any);
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<GifResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus search input when opened
  useEffect(() => {
    const timer = setTimeout(() => {
      inputRef.current?.focus();
    }, 100);
    return () => clearTimeout(timer);
  }, []);

  // Debounced search
  useEffect(() => {
    if (!searchQuery.trim()) {
      setResults([]);
      setError(null);
      return;
    }

    if (!activeProxy) {
      setError('No proxy configured');
      return;
    }

    const timeoutId = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await searchGifs(
          activeProxy,
          {
            query: searchQuery,
            limit: 25,
          },
          {
            apiKey: gifGiphyApiKey,
            searchPath: gifSearchPath,
          }
        );
        setResults(response.results);
        if (response.results.length === 0) {
          setError('No GIFs found for your search');
        }
      } catch (err: any) {
        // Provide detailed error messages
        const errorMessage = err?.message || String(err);
        if (errorMessage.includes('API key is required')) {
          setError('Giphy API key required. Configure in Settings.');
        } else if (errorMessage.includes('403') || errorMessage.includes('Forbidden')) {
          setError('Access forbidden. Check your proxy configuration.');
        } else if (errorMessage.includes('401') || errorMessage.includes('Unauthorized')) {
          setError('Unauthorized. Check proxy settings.');
        } else if (errorMessage.includes('429') || errorMessage.includes('Too Many Requests')) {
          setError('Rate limit exceeded. Please try again later.');
        } else if (errorMessage.includes('Failed to fetch') || errorMessage.includes('Network')) {
          setError('Network error. Check your internet connection.');
        } else {
          setError(`Search failed: ${errorMessage}`);
        }
        console.error('GIF search error:', err);
      } finally {
        setLoading(false);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [searchQuery, gifProxyId, gifCustomProxyUrl, gifGiphyApiKey, gifSearchPath]);

  const handleSearchChange: ChangeEventHandler<HTMLInputElement> = (evt) => {
    setSearchQuery(evt.currentTarget.value);
  };

  const handleGifClick = useCallback(
    (gif: GifResult) => {
      onGifSelect(gif);
      requestClose();
    },
    [onGifSelect, requestClose]
  );

  if (!activeProxy) {
    return (
      <FocusTrap
        focusTrapOptions={{
          initialFocus: false,
          returnFocusOnDeactivate: false,
          onDeactivate: requestClose,
          clickOutsideDeactivates: true,
        }}
      >
        <Box
          direction="Column"
          gap="200"
          style={{
            maxWidth: toRem(432),
            width: `calc(100vw - 2 * ${config.space.S400})`,
            padding: config.space.S400,
            backgroundColor: color.Surface.Container,
            color: color.Surface.OnContainer,
            border: `${config.borderWidth.B300} solid ${color.Surface.ContainerLine}`,
            borderRadius: config.radii.R400,
            boxShadow: config.shadow.E200,
          }}
        >
          <Text size="H4">GIF Search Disabled</Text>
          <Text size="T300">
            Enable GIF search in Settings {'>'} General {'>'} GIF Provider to use this feature.
          </Text>
          <button
            type="button"
            onClick={requestClose}
            style={{
              padding: `${config.space.S200} ${config.space.S400}`,
              borderRadius: config.radii.R300,
              border: `${config.borderWidth.B300} solid ${color.Surface.ContainerLine}`,
              backgroundColor: color.SurfaceVariant.Container,
              color: color.SurfaceVariant.OnContainer,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
        </Box>
      </FocusTrap>
    );
  }

  return (
    <FocusTrap
      focusTrapOptions={{
        initialFocus: false,
        returnFocusOnDeactivate: false,
        onDeactivate: requestClose,
        clickOutsideDeactivates: true,
      }}
    >
      <Box
        direction="Column"
        style={{
          maxWidth: toRem(432),
          width: `calc(100vw - 2 * ${config.space.S400})`,
          height: toRem(450),
          backgroundColor: color.Surface.Container,
          color: color.Surface.OnContainer,
          border: `${config.borderWidth.B300} solid ${color.Surface.ContainerLine}`,
          borderRadius: config.radii.R400,
          boxShadow: config.shadow.E200,
          overflow: 'hidden',
        }}
      >
        <Box
          shrink="No"
          style={{ padding: config.space.S300, paddingBottom: config.space.S200 }}
        >
          <Input
            ref={inputRef}
            placeholder="Search GIFs..."
            value={searchQuery}
            onChange={handleSearchChange}
            variant="Background"
            size="500"
            radii="300"
            style={{ width: '100%' }}
          />
        </Box>

        <Box grow="Yes" shrink="Yes" style={{ position: 'relative', overflow: 'hidden' }}>
          {loading && !error && (
            <Box
              alignItems="Center"
              justifyContent="Center"
              style={{ position: 'absolute', inset: 0, zIndex: 10 }}
            >
              <Spinner variant="Secondary" size="600" />
            </Box>
          )}

          {error && (
            <Box
              direction="Column"
              alignItems="Center"
              justifyContent="Center"
              gap="200"
              style={{
                padding: config.space.S500,
                textAlign: 'center',
              }}
            >
              <Text size="H5" priority="400">
                Error
              </Text>
              <Text size="T300" priority="300">
                {error}
              </Text>
            </Box>
          )}

          {!loading && !error && results.length === 0 && searchQuery && (
            <Box
              alignItems="Center"
              justifyContent="Center"
              style={{ padding: config.space.S500, textAlign: 'center' }}
            >
              <Text size="T300" priority="300">
                No GIFs found for "{searchQuery}"
              </Text>
            </Box>
          )}

          {!loading && !error && results.length === 0 && !searchQuery && (
            <Box
              alignItems="Center"
              justifyContent="Center"
              style={{ padding: config.space.S500, textAlign: 'center' }}
            >
              <Text size="T300" priority="300">
                Type to search for GIFs
              </Text>
            </Box>
          )}

          {!error && results.length > 0 && (
            <Scroll>
              <Box
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))',
                  gap: config.space.S200,
                  padding: config.space.S300,
                  paddingTop: config.space.S200,
                }}
              >
                {results.map((gif) => (
                  <button
                    key={gif.id}
                    type="button"
                    onClick={() => handleGifClick(gif)}
                    style={{
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      borderRadius: config.radii.R300,
                      overflow: 'hidden',
                      backgroundColor: color.SurfaceVariant.Container,
                      aspectRatio: '1',
                    }}
                    title={gif.title}
                  >
                    <img
                      src={gif.previewUrl}
                      alt={gif.title}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                      }}
                      loading="lazy"
                    />
                  </button>
                ))}
              </Box>
            </Scroll>
          )}
        </Box>
      </Box>
    </FocusTrap>
  );
}
