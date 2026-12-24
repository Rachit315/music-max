import { NativeModule, requireNativeModule, requireNativeView } from 'expo';
import type { ViewProps } from 'react-native';

export type PlayerId = 'spotify' | 'apple';

export type PlayerInfo = { id: PlayerId; title: string; installed: boolean; enabled: boolean };

export type QueueItem = {
  id: string;
  title: string;
  artist: string;
  artwork: string | null;
  colors: string[];
  /** Position relative to the song that is playing: 0 is playing, 1 is next. */
  offset: number;
};

export type MusicState = {
  active: boolean;
  player: PlayerId | '';
  /** What the music app allows right now. Free plans and adverts can switch these off. */
  canSeek: boolean;
  canNext: boolean;
  canPrevious: boolean;
  title: string;
  artist: string;
  album: string;
  artwork: string | null;
  /** Main colour, second colour and average of the artwork, or empty. */
  colors: string[];
  playing: boolean;
  /** Milliseconds, correct at `readAt`. */
  position: number;
  /** When the phone read this state, on the same clock as Date.now(). */
  readAt: number;
  /** Milliseconds, 0 when unknown. */
  duration: number;
  queue: QueueItem[];
  /** How many apps have notifications waiting. */
  notices: number;
};

export type SetupState = {
  notificationAccess: boolean;
  overlayAccess: boolean;
  enabled: boolean;
};

type MusicSessionEvents = {
  onChange: (state: MusicState) => void;
};

declare class MusicSessionModule extends NativeModule<MusicSessionEvents> {
  getState(): MusicState;
  togglePlay(): void;
  next(): void;
  previous(): void;
  /** Plays the queue entry `steps` away. The title guards against the queue having moved. */
  skipBy(steps: number, title: string): void;
  seekTo(positionMs: number): void;
  getSetup(): SetupState;
  setEnabled(enabled: boolean): void;
  getPlayers(): PlayerInfo[];
  setPlayerEnabled(id: PlayerId, enabled: boolean): void;
  openPlayer(id: PlayerId): void;
  /** Covers for previews, saved to files on first use. */
  getDemo(): Promise<{ artwork: string; colors: string[] }[]>;
  getVersion(): string;
  openAppInfo(): void;
  openNotificationAccess(): void;
  openOverlayAccess(): void;
  openLockScreen(): void;
  unlock(): void;
  /** Shows the phone's own lock screen until the screen next turns off. */
  peek(): void;
  getLook(): string;
  setLook(json: string): void;
  prepareSounds(): void;
  playSound(name: 'change' | 'key', volume: number): void;
  tick(strong: boolean): void;
}

export type StageProps = ViewProps & {
  /** Changing this sends the wave out. */
  track: string;
  artwork: string | null;
  albumColors: string[];
  playing: boolean;
  clock24: boolean;
  clockFont: string;
  coverRadius: number;
  coverBorder: number;
  flow: number;
  refraction: number;
  frost: number;
  palette: string;
  waveSpeed: number;
  /** Where the wave starts, in design units. */
  source: number[];
  /** x, y and 1 while a finger is on the glass, 0 after. */
  press: number[];
};

export type DiscProps = ViewProps & {
  finish: string;
  colors: string[];
  artwork: string | null;
  spinning?: boolean;
  /** Seconds per turn. */
  turn?: number;
  label?: boolean;
};

export type CassetteProps = ViewProps & {
  title: string;
  tint: string;
  /** 0 to 1. */
  progress: number;
  spinning: boolean;
};

export type GlyphName =
  | 'play'
  | 'pause'
  | 'next'
  | 'previous'
  | 'stop'
  | 'modes'
  | 'settings'
  | 'back'
  | 'check'
  | 'tape';

export type GlyphProps = ViewProps & { name: GlyphName; tint: string };

export type NoticesProps = ViewProps & {
  tint: string;
  align?: 'left' | 'center' | 'right';
  max?: number;
};

export const StageView = requireNativeView<StageProps>('MusicSession', 'Stage');
export const DiscView = requireNativeView<DiscProps>('MusicSession', 'Disc');
export const CassetteView = requireNativeView<CassetteProps>('MusicSession', 'Cassette');
export const NoticesView = requireNativeView<NoticesProps>('MusicSession', 'Notices');
export const GlyphView = requireNativeView<GlyphProps>('MusicSession', 'Glyph');

export default requireNativeModule<MusicSessionModule>('MusicSession');
