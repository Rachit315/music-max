import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import MusicSession, { GlyphView, StageView, type GlyphName } from '../../modules/music-session';
import { Press } from '../Press';
import { Notices } from '../Notices';
import { ScrubLabel, useScrub } from '../Scrub';
import { formatTime, type Music, trackKey, useNow } from '../useMusic';
import type { ModeProps } from './types';

// Positions come from the Figma frame, which is 402 x 874.
const PANEL = { x: 19, y: 646, width: 363, height: 140 };
const ROW = 750;
const BAR = { x: 72, y: 710, width: 252 };

export function AlbumMode({ music, look, width, height, openSheet }: ModeProps) {
  const unit = width / 402;
  const shift = (height / unit - 874) / 2;
  const [source, setSource] = useState([201, ROW]);
  const [press, setPress] = useState([0, 0, 0]);
  const [scrubbing, setScrubbing] = useState(false);

  const control = (name: GlyphName, label: string, x: number, size: number, onPress: () => void, skips = false, off = false) => (
    <View key={label} style={[styles.control, { left: x - 32 - PANEL.x, top: ROW - 28 - PANEL.y }]}>
      <Press
        disabled={off}
        label={label}
        onPress={onPress}
        onPressIn={() => {
          setPress([x, ROW + shift, 1]);
          // The wave opens from the control that caused it.
          if (skips) setSource([x, ROW]);
        }}
        onPressOut={() => setPress([x, ROW + shift, 0])}
        scale={1.12}
        style={styles.controlFace}>
        <GlyphView name={name} style={{ width: size, height: size }} tint="#ffffff" />
      </Press>
    </View>
  );

  return (
    <View style={StyleSheet.absoluteFill}>
      <StageView
        albumColors={music.colors}
        artwork={music.artwork}
        clock24={look.clock24}
        clockFont={look.albumClock}
        coverBorder={look.albumBorder}
        coverRadius={look.albumCorner}
        flow={look.albumFlow}
        frost={look.albumFrost}
        palette={look.albumWave}
        playing={music.playing}
        press={press}
        refraction={look.albumGlass}
        source={source}
        style={StyleSheet.absoluteFill}
        track={trackKey(music)}
        waveSpeed={look.albumWaveSpeed}
      />
      {/* Laid out in design units, then scaled once to the phone. */}
      <View
        pointerEvents="box-none"
        style={[styles.frame, { height: height / unit, transform: [{ scale: unit }] }]}>
        {look.albumDate ? <DateLine top={34 + shift * 0.6} /> : null}
        {look.notices ? (
          <Notices align="center" count={music.notices} style={[styles.notices, { top: 580 + shift }]} tint="#ffffff" />
        ) : null}
        <View style={[styles.panel, { top: PANEL.y + shift }]}>
          <SongText hushed={scrubbing} music={music} />
          <Equalizer playing={music.playing} />
          <Progress
            music={music}
            onFinger={(x, down) => {
              setPress([BAR.x + x, BAR.y + shift, down ? 0.75 : 0]);
              setScrubbing(down);
            }}
            unit={unit}
          />
          {control('modes', 'Change mode', 52, 25, () => openSheet('modes'))}
          {control('previous', 'Previous song', 126, 38, () => MusicSession.previous(), true, music.active && !music.canPrevious)}
          {control(music.playing ? 'pause' : 'play', music.playing ? 'Pause' : 'Play', 200, 42, () =>
            MusicSession.togglePlay()
          )}
          {control('next', 'Next song', 273, 38, () => MusicSession.next(), true, music.active && !music.canNext)}
          {control('settings', 'Customize', 346, 25, () => openSheet('options'))}
        </View>
        {look.hint ? <Text style={[styles.hint, { top: 826 + shift * 1.5 }]}>Swipe up to unlock</Text> : null}
      </View>
    </View>
  );
}

function DateLine({ top }: { top: number }) {
  const now = new Date(useNow(20000));
  return (
    <Text style={[styles.date, { top }]}>
      {now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
    </Text>
  );
}

/** The new title rises in as the old one leaves, inside the time the wave takes to pass. */
function SongText({ music, hushed }: { music: Music; hushed: boolean }) {
  const [voice] = useState(() => new Animated.Value(1));

  // The time being chosen appears here, so the title steps back while the bar is held.
  useEffect(() => {
    Animated.timing(voice, {
      toValue: hushed ? 0.12 : 1,
      duration: hushed ? 120 : 220,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [hushed, voice]);

  const key = trackKey(music);
  const [shown, setShown] = useState({ key, title: music.title, artist: music.artist });
  const [presence] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (key === shown.key) return;
    // Once the exit is done, cleaning up must not stop the entrance that follows it.
    let leaving = true;
    const out = Animated.timing(presence, {
      toValue: 0,
      duration: 130,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    out.start(({ finished }) => {
      if (!finished) return;
      leaving = false;
      setShown({ key, title: music.title, artist: music.artist });
      presence.setValue(2);
      Animated.timing(presence, {
        toValue: 1,
        duration: 380,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
        useNativeDriver: true,
      }).start();
    });
    return () => {
      if (leaving) out.stop();
    };
  }, [key, music.artist, music.title, presence, shown.key]);

  return (
    <Animated.View
      style={[
        styles.song,
        {
          opacity: Animated.multiply(
            voice,
            presence.interpolate({ inputRange: [0, 1, 2], outputRange: [0, 1, 0] })
          ),
          transform: [
            { translateY: presence.interpolate({ inputRange: [0, 1, 2], outputRange: [-7, 0, 9] }) },
          ],
        },
      ]}>
      <Text numberOfLines={1} style={styles.title}>
        {shown.key ? shown.title : 'Nothing playing'}
      </Text>
      <Text numberOfLines={1} style={styles.artist}>
        {shown.key ? shown.artist : 'Start a song in your music app'}
      </Text>
    </Animated.View>
  );
}

type ProgressProps = { music: Music; unit: number; onFinger: (x: number, down: boolean) => void };

/** Drag anywhere along the bar. The glass swells under the finger as it goes. */
function Progress({ music, unit, onFinger }: ProgressProps) {
  const scrub = useScrub(music, { scale: unit, onFinger });
  return (
    <View style={styles.progress}>
      <Text style={styles.time}>{formatTime(scrub.position)}</Text>
      <View {...scrub.handlers} style={styles.grab}>
        <Animated.View pointerEvents="none" style={[styles.track, { transform: [{ scaleY: scrub.grow }] }]}>
          <View style={[styles.fill, { width: `${scrub.fraction * 100}%` }]} />
        </Animated.View>
        <ScrubLabel background="#ffffff" color="#17171a" scrub={scrub} />
      </View>
      <Text style={[styles.time, styles.remaining]}>−{formatTime(scrub.remaining)}</Text>
    </View>
  );
}

const BARS = [
  { height: 7, ms: 420 },
  { height: 14, ms: 560 },
  { height: 20, ms: 470 },
  { height: 12, ms: 630 },
  { height: 17, ms: 510 },
  { height: 8, ms: 590 },
];

function Equalizer({ playing }: { playing: boolean }) {
  return (
    <View style={styles.equalizer}>
      {BARS.map((bar) => (
        <Bar key={bar.ms} {...bar} playing={playing} />
      ))}
    </View>
  );
}

function Bar({ height, ms, playing }: { height: number; ms: number; playing: boolean }) {
  const [level] = useState(() => new Animated.Value(0.35));
  useEffect(() => {
    const move = (toValue: number) =>
      Animated.timing(level, {
        toValue,
        duration: ms,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      });
    const motion = playing ? Animated.loop(Animated.sequence([move(1), move(0.35)])) : move(0.35);
    motion.start();
    return () => motion.stop();
  }, [level, ms, playing]);
  return <Animated.View style={[styles.bar, { height, transform: [{ scaleY: level }] }]} />;
}

const styles = StyleSheet.create({
  frame: { position: 'absolute', left: 0, top: 0, width: 402, transformOrigin: 'top left' },
  date: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.96)',
    fontSize: 16,
    fontWeight: '600',
  },
  notices: { position: 'absolute', left: 60, right: 60 },
  panel: { position: 'absolute', left: PANEL.x, width: PANEL.width, height: PANEL.height },
  song: { position: 'absolute', left: 56, right: 56, top: 12, alignItems: 'center' },
  title: { color: '#fff', fontSize: 17, lineHeight: 22, fontWeight: '600' },
  artist: { color: 'rgba(255,255,255,0.86)', fontSize: 16, lineHeight: 20 },
  equalizer: {
    position: 'absolute',
    right: 22,
    top: 15,
    height: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  bar: { width: 2, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.8)' },
  progress: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 46,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
  },
  time: { width: 34, color: '#fff', fontSize: 11.5, fontWeight: '500', fontVariant: ['tabular-nums'] },
  remaining: { width: 40, textAlign: 'right' },
  grab: { flex: 1, height: 36, justifyContent: 'center' },
  track: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.28)',
  },
  fill: { height: 6, backgroundColor: '#fff' },
  control: { position: 'absolute', width: 64, height: 56 },
  controlFace: { width: 64, height: 56, alignItems: 'center', justifyContent: 'center' },
  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
    textAlign: 'center',
    color: 'rgba(255,255,255,0.88)',
    fontSize: 13,
  },
});
