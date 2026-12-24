import { useEffect, useMemo, useState } from 'react';

import MusicSession from '../modules/music-session';
import type { Music } from './useMusic';

const songs = [
  { title: 'Golden Hour', artist: 'Music Max', album: 'First Light' },
  { title: 'Deep Water', artist: 'Music Max', album: 'Tides' },
  { title: 'Night Arches', artist: 'Music Max', album: 'After Dark' },
  { title: 'Amber Room', artist: 'Music Max', album: 'Slow Burn' },
];

const POSITION = 64000;
const DURATION = 214000;

let covers: { artwork: string; colors: string[] }[] | null = null;

/** A pretend song, so previews look right before any music has played. `turn` picks which one. */
export function useDemo(turn: number): Music {
  const [ready, setReady] = useState(covers);
  const [startedAt, setStartedAt] = useState(() => Date.now());

  // Starts the pretend song again before it runs out, so the preview never sits at the end.
  useEffect(() => {
    const timer = setInterval(() => setStartedAt(Date.now()), DURATION - POSITION);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (covers) return;
    let mounted = true;
    MusicSession.getDemo().then((loaded) => {
      covers = loaded;
      if (mounted) setReady(loaded);
    });
    return () => {
      mounted = false;
    };
  }, []);

  return useMemo(() => {
    const now = turn % songs.length;
    const at = (index: number) => ({
      ...songs[index],
      artwork: ready?.[index]?.artwork ?? null,
      colors: ready?.[index]?.colors ?? [],
    });
    return {
      ...at(now),
      active: true,
      player: '',
      canSeek: true,
      canNext: true,
      canPrevious: true,
      playing: true,
      position: POSITION,
      duration: DURATION,
      notices: 0,
      readAt: startedAt,
      queue: Array.from({ length: 8 }, (_, offset) => ({
        ...at((now + offset) % songs.length),
        id: `demo-${turn + offset}`,
        offset,
      })),
    };
  }, [ready, startedAt, turn]);
}
