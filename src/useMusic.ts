import { useEffect, useState, useSyncExternalStore } from 'react';

import MusicSession, { type MusicState } from '../modules/music-session';

export type Music = MusicState;

// One store shared by the app and the lock screen. Listening starts before the first read, so
// no change can be missed in between.
const subscribers = new Set<() => void>();

MusicSession.addListener('onChange', (next) => {
  latest = next;
  subscribers.forEach((notify) => notify());
});
let latest = MusicSession.getState();

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

export function useMusic(): Music {
  return useSyncExternalStore(subscribe, () => latest);
}

/** Identifies the song, for noticing when it changes. */
export const trackKey = (music: MusicState) => (music.active ? `${music.title}|${music.artist}` : '');

/** Re-renders every `ms` milliseconds and returns the current time. */
export function useNow(ms: number, running = true): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(timer);
  }, [ms, running]);

  return now;
}

/** Where the song is now. Only components that show the time should call this. */
export function useProgress(music: Music, ms = 500) {
  const now = useNow(ms, music.playing);
  const elapsed = music.playing ? Math.max(0, now - music.readAt) : 0;
  const position = music.duration
    ? Math.min(music.position + elapsed, music.duration)
    : music.position + elapsed;
  return {
    now,
    position,
    remaining: Math.max(0, music.duration - position),
    fraction: music.duration ? position / music.duration : 0,
  };
}

export function formatTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export function formatClock(time: Date, clock24: boolean) {
  const minutes = String(time.getMinutes()).padStart(2, '0');
  const hours = time.getHours();
  return clock24 ? `${String(hours).padStart(2, '0')}:${minutes}` : `${hours % 12 || 12}:${minutes}`;
}
