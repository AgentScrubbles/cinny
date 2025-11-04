import { GifResult } from '../../plugins/gif-search';

export type GifPickerProps = {
  onGifSelect: (gif: GifResult) => void;
  requestClose: () => void;
};
