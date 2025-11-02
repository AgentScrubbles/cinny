import { atom } from 'jotai';

const STORAGE_KEY = 'settings';
export type DateFormat = 'D MMM YYYY' | 'DD/MM/YYYY' | 'MM/DD/YYYY' | 'YYYY/MM/DD' | '';
export type MessageSpacing = '0' | '100' | '200' | '300' | '400' | '500';
export enum MessageLayout {
  Modern = 0,
  Compact = 1,
  Bubble = 2,
}

// Known GIF proxy servers that can be expanded over time
export interface KnownGifProxy {
  id: string;
  name: string;
  url: string;
  provider: 'tenor' | 'giphy';
  mode: 'proxy' | 'giphy-direct'; // proxy = Matrix media proxy, giphy-direct = direct Giphy API
  description?: string;
}

export const KNOWN_GIF_PROXIES: KnownGifProxy[] = [
  {
    id: 'tenor-mau',
    name: 'Tenor (via tenor.mau.dev)',
    url: 'https://tenor.mau.dev',
    provider: 'tenor',
    mode: 'proxy',
    description: 'Community-hosted Tenor proxy by maunium',
  },
  {
    id: 'giphy-mau-proxy',
    name: 'Giphy Proxy (via giphy.mau.dev)',
    url: 'https://giphy.mau.dev',
    provider: 'giphy',
    mode: 'proxy',
    description: 'Community-hosted Giphy proxy by maunium',
  },
  {
    id: 'giphy-mau-direct',
    name: 'Giphy Direct (mautrix style)',
    url: 'mxc://giphy.mau.dev',
    provider: 'giphy',
    mode: 'giphy-direct',
    description: 'Direct Giphy API with mautrix-style MXC URLs (requires API key)',
  },
];

export interface Settings {
  themeId?: string;
  useSystemTheme: boolean;
  lightThemeId?: string;
  darkThemeId?: string;
  monochromeMode?: boolean;
  isMarkdown: boolean;
  editorToolbar: boolean;
  twitterEmoji: boolean;
  pageZoom: number;
  hideActivity: boolean;

  isPeopleDrawer: boolean;
  memberSortFilterIndex: number;
  enterForNewline: boolean;
  messageLayout: MessageLayout;
  messageSpacing: MessageSpacing;
  hideMembershipEvents: boolean;
  hideNickAvatarEvents: boolean;
  mediaAutoLoad: boolean;
  urlPreview: boolean;
  encUrlPreview: boolean;
  showHiddenEvents: boolean;
  legacyUsernameColor: boolean;

  showNotifications: boolean;
  isNotificationSounds: boolean;

  hour24Clock: boolean;
  dateFormatString: string;

  gifProxyId?: string; // ID from KNOWN_GIF_PROXIES or 'custom' or undefined for disabled
  gifCustomProxyUrl?: string; // Only used when gifProxyId === 'custom'
  gifGiphyApiKey?: string; // Giphy API key for direct mode
  gifSearchPath?: string; // Search path for custom proxy (default: /search)

  developerTools: boolean;
}

const defaultSettings: Settings = {
  themeId: undefined,
  useSystemTheme: true,
  lightThemeId: undefined,
  darkThemeId: undefined,
  monochromeMode: false,
  isMarkdown: true,
  editorToolbar: false,
  twitterEmoji: false,
  pageZoom: 100,
  hideActivity: false,

  isPeopleDrawer: true,
  memberSortFilterIndex: 0,
  enterForNewline: false,
  messageLayout: 0,
  messageSpacing: '400',
  hideMembershipEvents: false,
  hideNickAvatarEvents: true,
  mediaAutoLoad: true,
  urlPreview: true,
  encUrlPreview: false,
  showHiddenEvents: false,
  legacyUsernameColor: false,

  showNotifications: true,
  isNotificationSounds: true,

  hour24Clock: false,
  dateFormatString: 'D MMM YYYY',

  gifProxyId: undefined, // Disabled by default
  gifCustomProxyUrl: undefined,
  gifGiphyApiKey: undefined,
  gifSearchPath: '/search',

  developerTools: false,
};

export const getSettings = () => {
  const settings = localStorage.getItem(STORAGE_KEY);
  if (settings === null) return defaultSettings;
  return {
    ...defaultSettings,
    ...(JSON.parse(settings) as Settings),
  };
};

export const setSettings = (settings: Settings) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
};

const baseSettings = atom<Settings>(getSettings());
export const settingsAtom = atom<Settings, [Settings], undefined>(
  (get) => get(baseSettings),
  (get, set, update) => {
    set(baseSettings, update);
    setSettings(update);
  }
);

/**
 * Get the active GIF proxy configuration from settings
 * Returns null if GIF search is disabled
 */
export function getActiveGifProxy(settings: Pick<Settings, 'gifProxyId' | 'gifCustomProxyUrl'>): KnownGifProxy | null {
  if (!settings?.gifProxyId) return null;

  if (settings.gifProxyId === 'custom') {
    if (!settings.gifCustomProxyUrl) return null;
    return {
      id: 'custom',
      name: 'Custom Proxy',
      url: settings.gifCustomProxyUrl,
      provider: 'tenor', // Default, doesn't matter for custom
      mode: 'proxy', // Custom proxies use proxy mode
    };
  }

  return KNOWN_GIF_PROXIES.find((proxy) => proxy.id === settings.gifProxyId) || null;
}
