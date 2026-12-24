import { useSyncExternalStore } from 'react';

import MusicSession from '../modules/music-session';

const defaults = {
  onboarded: false,
  mode: 'album',
  clock24: true,
  haptics: true,
  notices: true,
  hint: true,
  albumClock: 'bold',
  albumDate: true,
  albumCorner: 20,
  albumBorder: 4,
  albumWave: 'colorful',
  albumWaveSpeed: 1,
  albumFlow: 1,
  albumGlass: 1,
  albumFrost: 0.14,
  discFinish: 'mix',
  discTurn: 7,
  discTheme: 'graphite',
  discLabel: true,
  tapeColor: 'album',
  tapeSound: 0.8,
  tapeFill: true,
  tapePaper: 'cream',
};

export type Look = typeof defaults;
export type Mode = 'album' | 'disc' | 'cassette';

export type Option = {
  key: keyof Look;
  label: string;
  choices: { label: string; value: Look[keyof Look] }[];
};

const onOff = [
  { label: 'On', value: true },
  { label: 'Off', value: false },
];

export const modes: { value: Mode; label: string; about: string }[] = [
  { value: 'album', label: 'Album', about: 'Full-screen artwork, liquid glass, and a wave with every song.' },
  { value: 'disc', label: 'Disc', about: 'A disc that spins as you listen, with your queue in the tray.' },
  { value: 'cassette', label: 'Cassette', about: 'A tape deck with real keys, in the colours of your music.' },
];

export const options: Record<Mode | 'general', Option[]> = {
  album: [
    {
      key: 'albumClock',
      label: 'Clock',
      choices: [
        { label: 'Bold', value: 'bold' },
        { label: 'Clean', value: 'clean' },
        { label: 'Dots', value: 'dots' },
        { label: 'Wide', value: 'wide' },
      ],
    },
    { key: 'albumDate', label: 'Date above the clock', choices: onOff },
    {
      key: 'albumCorner',
      label: 'Cover corners',
      choices: [
        { label: 'Square', value: 2 },
        { label: 'Rounded', value: 20 },
        { label: 'Soft', value: 52 },
      ],
    },
    {
      key: 'albumBorder',
      label: 'Cover frame',
      choices: [
        { label: 'None', value: 0 },
        { label: 'Thin', value: 2 },
        { label: 'Framed', value: 4 },
      ],
    },
    {
      key: 'albumWave',
      label: 'Wave colours',
      choices: [
        { label: 'Colourful', value: 'colorful' },
        { label: 'From artwork', value: 'album' },
        { label: 'Ocean', value: 'ocean' },
        { label: 'Sunset', value: 'sunset' },
        { label: 'Mono', value: 'mono' },
      ],
    },
    {
      key: 'albumWaveSpeed',
      label: 'Wave speed',
      choices: [
        { label: 'Relaxed', value: 0.7 },
        { label: 'Normal', value: 1 },
        { label: 'Quick', value: 1.45 },
      ],
    },
    {
      key: 'albumFlow',
      label: 'Moving colours',
      choices: [
        { label: 'Still', value: 0 },
        { label: 'Gentle', value: 1 },
        { label: 'Lively', value: 1.9 },
      ],
    },
    {
      key: 'albumGlass',
      label: 'Glass bend',
      choices: [
        { label: 'Subtle', value: 0.5 },
        { label: 'Liquid', value: 1 },
        { label: 'Strong', value: 1.7 },
      ],
    },
    {
      key: 'albumFrost',
      label: 'Glass tint',
      choices: [
        { label: 'Clear', value: 0.04 },
        { label: 'Light', value: 0.14 },
        { label: 'Frosted', value: 0.3 },
      ],
    },
  ],
  disc: [
    {
      key: 'discTheme',
      label: 'Player colour',
      choices: [
        { label: 'Graphite', value: 'graphite' },
        { label: 'Midnight', value: 'midnight' },
        { label: 'Black', value: 'black' },
        { label: 'Ivory', value: 'ivory' },
      ],
    },
    {
      key: 'discFinish',
      label: 'Disc finish',
      choices: [
        { label: 'Mixed', value: 'mix' },
        { label: 'Silver', value: 'silver' },
        { label: 'Rainbow', value: 'rainbow' },
        { label: 'From artwork', value: 'album' },
        { label: 'Printed cover', value: 'print' },
        { label: 'Ocean', value: 'ocean' },
        { label: 'Gold', value: 'gold' },
        { label: 'Crimson', value: 'crimson' },
        { label: 'Violet', value: 'violet' },
      ],
    },
    {
      key: 'discTurn',
      label: 'Spin speed',
      choices: [
        { label: 'Slow', value: 12 },
        { label: 'Normal', value: 7 },
        { label: 'Fast', value: 3 },
      ],
    },
    { key: 'discLabel', label: 'Print on the disc', choices: onOff },
  ],
  cassette: [
    {
      key: 'tapeColor',
      label: 'Tape colour',
      choices: [
        { label: 'From artwork', value: 'album' },
        { label: 'Classic set', value: 'classic' },
      ],
    },
    {
      key: 'tapePaper',
      label: 'Room when stopped',
      choices: [
        { label: 'Cream', value: 'cream' },
        { label: 'White', value: 'white' },
        { label: 'Dark', value: 'dark' },
      ],
    },
    { key: 'tapeFill', label: 'Colour the room while playing', choices: onOff },
    {
      key: 'tapeSound',
      label: 'Tape sounds',
      choices: [
        { label: 'Off', value: 0 },
        { label: 'Quiet', value: 0.35 },
        { label: 'Normal', value: 0.8 },
      ],
    },
  ],
  general: [
    {
      key: 'clock24',
      label: 'Clock',
      choices: [
        { label: '24-hour', value: true },
        { label: '12-hour', value: false },
      ],
    },
    { key: 'notices', label: 'Notification icons', choices: onOff },
    { key: 'hint', label: '“Swipe up to unlock” hint', choices: onOff },
    { key: 'haptics', label: 'Vibration on tap', choices: onOff },
  ],
};

function load(): Look {
  try {
    return { ...defaults, ...JSON.parse(MusicSession.getLook()) };
  } catch {
    return defaults;
  }
}

let look = load();
const subscribers = new Set<() => void>();

/** Puts one design, or everything, back to how it came. */
export function resetLook() {
  setLook({ ...defaults, onboarded: look.onboarded, mode: look.mode });
}

export function setLook(change: Partial<Look>) {
  look = { ...look, ...change };
  MusicSession.setLook(JSON.stringify(look));
  subscribers.forEach((notify) => notify());
}

function subscribe(notify: () => void) {
  subscribers.add(notify);
  return () => {
    subscribers.delete(notify);
  };
}

export function useLook(): Look {
  return useSyncExternalStore(subscribe, () => look);
}

export function tick(strong = false) {
  if (look.haptics) MusicSession.tick(strong);
}
