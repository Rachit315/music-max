import type { Look } from '../look';
import type { Music } from '../useMusic';

export type SheetPage = 'modes' | 'options';

export type ModeProps = {
  music: Music;
  look: Look;
  width: number;
  height: number;
  /** Shown small inside the app, so it stays silent. */
  preview?: boolean;
  openSheet: (page: SheetPage) => void;
};
