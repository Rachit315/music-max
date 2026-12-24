import { createContext, memo, use, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  type GestureResponderEvent,
  Image,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import MusicSession, { DiscView, GlyphView, type GlyphName, type QueueItem } from '../../modules/music-session';
import { tick } from '../look';
import { Notices } from '../Notices';
import { Press } from '../Press';
import { ScrubLabel, useScrub } from '../Scrub';
import { useSlide } from '../useSlide';
import { formatClock, formatTime, type Music, trackKey, useNow } from '../useMusic';
import type { ModeProps } from './types';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#'.split('');
const MIX = ['silver', 'rainbow', 'ocean', 'rainbow', 'violet', 'crimson', 'silver', 'gold'];
const SLOT = 72;
const TICKS = Array.from({ length: 41 }, (_, i) => i);

const themes = {
  graphite: { base: '#2c2c2e', frame: '#111113', well: '#1a191f', line: '#262628', key: '#2f2f31', tray: '#151517', ink: '#f4f4f6', soft: '#a3a3a8', faint: '#5d5d62', mark: '#e8e337' },
  midnight: { base: '#161d33', frame: '#0a0f1f', well: '#111930', line: '#0e1428', key: '#1b2440', tray: '#0b1122', ink: '#eef2ff', soft: '#97a3c8', faint: '#4d5a82', mark: '#7fd0ff' },
  black: { base: '#000000', frame: '#0c0c0d', well: '#121214', line: '#1b1b1d', key: '#080809', tray: '#0c0c0d', ink: '#f4f4f6', soft: '#98989e', faint: '#55555a', mark: '#ff6a55' },
  ivory: { base: '#dedad1', frame: '#c2bdb1', well: '#ece8df', line: '#cdc8bc', key: '#e6e2d9', tray: '#cbc6ba', ink: '#1f1d1a', soft: '#5f5a52', faint: '#8d877b', mark: '#c23b12' },
};
type Theme = (typeof themes)['graphite'];
const ThemeContext = createContext<Theme>(themes.graphite);

/** The same song always gets the same disc, in the tray and in the player. */
function finishFor(setting: string, title: string) {
  if (setting !== 'mix') return setting;
  let hash = 7;
  for (let i = 0; i < title.length; i++) hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  return MIX[hash % MIX.length];
}

const letterOf = (title: string) => {
  const first = title.trim().charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
};

export function DiscMode({ music, look, width, height, openSheet }: ModeProps) {
  const side = Math.min(width - 32, height * 0.42);
  const theme = themes[look.discTheme as keyof typeof themes] ?? themes.graphite;

  return (
    <ThemeContext value={theme}>
    <View style={[StyleSheet.absoluteFill, styles.screen, { backgroundColor: theme.base }]}>
      <StatusLine clock24={look.clock24} notices={look.notices ? music.notices : 0} openSettings={() => openSheet('options')} />
      <Player finish={look.discFinish} music={music} side={side} label={look.discLabel} turn={look.discTurn} />
      <Progress music={music} />
      <View style={[styles.keys, { borderColor: theme.line, backgroundColor: theme.key }]}>
        <Key disabled={music.active && !music.canPrevious} label="Previous song" name="previous" onPress={() => MusicSession.previous()} />
        <View style={[styles.divider, { backgroundColor: theme.line }]} />
        <Key
          label={music.playing ? 'Pause' : 'Play'}
          name={music.playing ? 'pause' : 'play'}
          onPress={() => MusicSession.togglePlay()}
        />
        <View style={[styles.divider, { backgroundColor: theme.line }]} />
        <Key disabled={music.active && !music.canNext} label="Next song" name="next" onPress={() => MusicSession.next()} />
      </View>
      <Tray finish={look.discFinish} queue={music.queue} width={width} />
      <View style={styles.footer}>
        {look.hint ? <Text style={[styles.hint, { color: theme.soft }]}>Swipe up to unlock</Text> : null}
        <View style={styles.footerEnd}>
          <Press label="Change mode" onPress={() => openSheet('modes')} style={styles.modes}>
            <GlyphView name="modes" style={styles.modesIcon} tint={theme.soft} />
          </Press>
        </View>
      </View>
    </View>
    </ThemeContext>
  );
}

type StatusProps = { clock24: boolean; notices: number; openSettings: () => void };

function StatusLine({ clock24, notices, openSettings }: StatusProps) {
  const theme = use(ThemeContext);
  const now = new Date(useNow(5000));
  return (
    <View style={styles.status}>
      <Text style={[styles.clock, { color: theme.ink }]}>{formatClock(now, clock24)}</Text>
      <Text style={[styles.date, { color: theme.soft }]}>
        {now.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })}
      </Text>
      <View style={styles.statusEnd}>
        <Notices align="right" count={notices} max={3} style={styles.notices} tint={theme.soft} />
        <Press label="Customize" onPress={openSettings} style={styles.modes}>
          <GlyphView name="settings" style={styles.modesIcon} tint={theme.soft} />
        </Press>
      </View>
    </View>
  );
}

type PlayerProps = { music: Music; side: number; finish: string; turn: number; label: boolean };

/** The old disc lifts out and the new one drops onto the spindle. */
function Player({ music, side, finish, turn, label }: PlayerProps) {
  const theme = use(ThemeContext);
  const key = trackKey(music);
  const [loaded, setLoaded] = useState({ key, music });
  const [travel] = useState(() => new Animated.Value(0));
  const changing = key !== loaded.key;
  // Artwork can arrive after the title, so follow the live song once it is the loaded one.
  const song = changing ? loaded.music : music;

  useEffect(() => {
    if (!changing) return;
    // Once the old disc is out, cleaning up must not stop the new one coming in.
    let leaving = true;
    const lift = Animated.timing(travel, {
      toValue: 1,
      duration: 190,
      easing: Easing.bezier(0.4, 0, 1, 1),
      useNativeDriver: true,
    });
    lift.start(({ finished }) => {
      if (!finished) return;
      leaving = false;
      setLoaded({ key, music });
      travel.setValue(-1);
      Animated.spring(travel, {
        toValue: 0,
        stiffness: 210,
        damping: 23,
        mass: 0.9,
        useNativeDriver: true,
      }).start();
    });
    return () => {
      if (leaving) lift.stop();
    };
    // `music` changes with every progress update; only a new song should restart this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [changing, key, travel]);

  const disc = side * 0.87;
  const caption = theme === themes.ivory ? { color: theme.ink, textShadowColor: 'rgba(236,232,223,0.9)' } : null;
  return (
    <View style={[styles.player, { width: side, height: side, backgroundColor: theme.frame }]}>
      <View style={[styles.well, { backgroundColor: theme.well, borderTopColor: theme.line }]}>
        <Animated.View
          style={{
            marginTop: side * 0.038,
            alignSelf: 'center',
            opacity: travel.interpolate({ inputRange: [-1, -0.4, 0, 0.5, 1], outputRange: [0, 1, 1, 1, 0] }),
            transform: [
              {
                translateY: travel.interpolate({
                  inputRange: [-1, 0, 1],
                  outputRange: [side * 0.34, 0, -side * 0.3],
                }),
              },
              { scale: travel.interpolate({ inputRange: [-1, 0, 1], outputRange: [0.62, 1, 1.05] }) },
            ],
          }}>
          <DiscView
            artwork={song.artwork}
            colors={song.colors}
            finish={finishFor(finish, song.title)}
            label={label}
            spinning={music.playing && !changing}
            style={{ width: disc, height: disc }}
            turn={turn}
          />
        </Animated.View>
        {/* A silver disc is as bright as the text, so the well's own colour rises behind it. */}
        <View
          pointerEvents="none"
          style={[styles.shade, { backgroundImage: `linear-gradient(to top, ${theme.well}f2 0%, ${theme.well}c4 48%, ${theme.well}00 100%)` }]}
        />
        <View style={[styles.caption, { right: side * 0.27 }]}>
          <Text numberOfLines={1} style={[styles.title, caption]}>
            {song.active ? song.title : 'No disc'}
          </Text>
          <Text numberOfLines={1} style={[styles.detail, caption]}>
            {song.active ? song.album : 'Start a song'}
          </Text>
          <Text numberOfLines={1} style={[styles.detail, caption]}>
            {song.active ? song.artist : 'in your music app'}
          </Text>
        </View>
        {song.artwork ? (
          <Image
            source={{ uri: song.artwork }}
            style={[styles.cover, { width: side * 0.156, height: side * 0.156 }]}
          />
        ) : null}
      </View>
    </View>
  );
}

/** A tuning-dial scale. The needle can be dragged to any point in the song. */
function Progress({ music }: { music: Music }) {
  const theme = use(ThemeContext);
  const scrub = useScrub(music);
  return (
    <View style={styles.progress}>
      <View {...scrub.handlers} style={styles.grab}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.scale,
            { opacity: scrub.grow.interpolate({ inputRange: [1, 2], outputRange: [0.35, 1] }) },
          ]}>
          {TICKS.map((tickIndex) => (
            <View key={tickIndex} style={[styles.scaleTick, { backgroundColor: theme.soft }, tickIndex % 5 === 0 && styles.scaleTickLong]} />
          ))}
        </Animated.View>
        <View pointerEvents="none" style={[styles.rail, { backgroundColor: theme.frame }]}>
          <View style={[styles.railFill, { backgroundColor: theme.faint, width: `${scrub.fraction * 100}%` }]} />
          <Animated.View
            style={[
              styles.needle,
              { backgroundColor: theme.ink },
              { left: `${scrub.fraction * 100}%`, transform: [{ scaleY: scrub.grow }] },
            ]}
          />
        </View>
        <ScrubLabel background={theme.mark} color={theme === themes.ivory ? '#ffffff' : '#17171a'} scrub={scrub} />
      </View>
      <View style={styles.times}>
        <Text style={[styles.time, { color: theme.soft }]}>{formatTime(scrub.position)}</Text>
        <Text style={[styles.time, { color: theme.soft }]}>-{formatTime(scrub.remaining)}</Text>
      </View>
    </View>
  );
}

type KeyProps = { name: GlyphName; label: string; disabled?: boolean; onPress: () => void };

function Key({ name, label, disabled, onPress }: KeyProps) {
  const theme = use(ThemeContext);
  return (
    <View style={styles.key}>
      <Press disabled={disabled} label={label} onPress={onPress} scale={0.88} style={styles.keyFace}>
        <GlyphView name={name} style={styles.keyIcon} tint={theme.ink} />
      </Press>
    </View>
  );
}

type TrayProps = { queue: QueueItem[]; finish: string; width: number };

function Tray({ queue, finish, width }: TrayProps) {
  const theme = use(ThemeContext);
  const list = useRef<FlatList<QueueItem>>(null);
  const [first, setFirst] = useState(0);
  const [strip, setStrip] = useState(1);
  const current = queue.findIndex((item) => item.offset === 0);
  const currentId = queue[current]?.id;
  const slide = useSlide(queue, SLOT);

  useEffect(() => {
    if (current >= 0) list.current?.scrollToOffset({ offset: current * SLOT, animated: true });
    // Scroll when the song changes, not each time artwork loads. Its place counts too: Spotify names
    // the new song first and drops the old one from its queue a moment later.
  }, [currentId, current]);

  const shown = queue[Math.min(first, queue.length - 1)];
  const letter = shown ? LETTERS.indexOf(letterOf(shown.title)) : -1;

  const seekLetter = (event: GestureResponderEvent) => {
    const wanted = Math.max(0, Math.min(26, Math.floor((event.nativeEvent.locationX / strip) * 27)));
    let best = -1;
    let distance = 99;
    queue.forEach((item, index) => {
      const gap = Math.abs(LETTERS.indexOf(letterOf(item.title)) - wanted);
      if (gap < distance) {
        best = index;
        distance = gap;
      }
    });
    if (best < 0 || best === first) return;
    tick();
    list.current?.scrollToOffset({ offset: best * SLOT, animated: true });
  };

  return (
    <View style={styles.trayArea}>
      <View
        accessibilityLabel="Find a queued song by letter"
        onLayout={(event) => setStrip(event.nativeEvent.layout.width)}
        onMoveShouldSetResponder={() => true}
        onResponderGrant={seekLetter}
        onResponderMove={seekLetter}
        onStartShouldSetResponder={() => true}
        style={styles.letters}>
        {LETTERS.map((name, index) => (
          <View key={name} pointerEvents="none" style={styles.letterSlot}>
            <Text style={[styles.letter, { color: index === letter ? theme.soft : theme.faint }]}>{name}</Text>
            {index === letter ? <View style={[styles.marker, { backgroundColor: theme.mark }]} /> : null}
          </View>
        ))}
      </View>
      <View style={[styles.tray, { backgroundColor: theme.tray }]}>
        {queue.length ? (
          <Animated.View style={{ transform: [{ translateX: slide }] }}>
          <FlatList
            contentContainerStyle={{ paddingLeft: 16, paddingRight: Math.max(16, width - 32 - SLOT - 16) }}
            data={queue}
            decelerationRate="fast"
            getItemLayout={(_, index) => ({ length: SLOT, offset: SLOT * index, index })}
            horizontal
            initialNumToRender={7}
            keyExtractor={(item) => item.id}
            onScroll={(event) =>
              setFirst(Math.max(0, Math.round(event.nativeEvent.contentOffset.x / SLOT)))
            }
            ref={list}
            renderItem={({ item }) => <QueuedDisc finish={finishFor(finish, item.title)} item={item} />}
            scrollEventThrottle={32}
            showsHorizontalScrollIndicator={false}
            snapToInterval={SLOT}
            windowSize={3}
          />
          </Animated.View>
        ) : (
          <Text style={styles.empty}>The songs in your queue appear here</Text>
        )}
      </View>
    </View>
  );
}

const QueuedDisc = memo(
  function QueuedDisc({ item, finish }: { item: QueueItem; finish: string }) {
    const playing = item.offset === 0;
    const theme = use(ThemeContext);
    return (
      <Press
        label={playing ? `${item.title}, playing` : `Play ${item.title}`}
        onPress={() => {
          if (!playing) MusicSession.skipBy(item.offset, item.title);
        }}
        style={styles.queued}>
        <DiscView artwork={item.artwork} colors={item.colors} finish={finish} style={styles.smallDisc} />
        {item.artwork ? <Image source={{ uri: item.artwork }} style={[styles.badge, { borderColor: theme.tray }]} /> : null}
        <Text numberOfLines={1} style={[styles.name, { color: playing ? theme.mark : theme.soft }, playing && styles.nameOn]}>
          {item.title}
        </Text>
      </Press>
    );
  },
  (a, b) =>
    a.finish === b.finish &&
    a.item.id === b.item.id &&
    a.item.title === b.item.title &&
    a.item.offset === b.item.offset &&
    a.item.artwork === b.item.artwork
);

const styles = StyleSheet.create({
  screen: { backgroundColor: '#2c2c2e', alignItems: 'center', justifyContent: 'space-between' },
  status: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
    paddingTop: 36,
    paddingHorizontal: 34,
  },
  statusEnd: { position: 'absolute', right: 20, bottom: -12, flexDirection: 'row', alignItems: 'center' },
  notices: { width: 112 },
  clock: { color: '#f4f4f6', fontSize: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
  date: { color: '#98989e', fontSize: 14 },
  player: { padding: 9, borderRadius: 24, backgroundColor: '#111113' },
  well: {
    flex: 1,
    borderRadius: 13,
    overflow: 'hidden',
    backgroundColor: '#1a191f',
    borderTopWidth: 1,
    borderTopColor: '#232229',
  },
  caption: { position: 'absolute', left: 15, bottom: 13 },
  title: {
    color: '#fff',
    fontSize: 17,
    fontWeight: '700',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowRadius: 5,
  },
  detail: {
    color: '#d4d4d8',
    fontSize: 13,
    lineHeight: 18.5,
    textShadowColor: 'rgba(0,0,0,0.7)',
    textShadowRadius: 5,
  },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '34%' },
  cover: { position: 'absolute', right: 15, bottom: 15, borderRadius: 8 },
  progress: { alignSelf: 'stretch', paddingHorizontal: 40 },
  grab: { height: 40, justifyContent: 'center' },
  scale: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 25,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  scaleTick: { width: 1, height: 4, backgroundColor: '#77777c' },
  scaleTickLong: { height: 7 },
  railFill: { height: 3, borderRadius: 2, backgroundColor: '#6a6a70' },
  rail: { height: 3, borderRadius: 2, backgroundColor: '#1d1d1f' },
  needle: {
    position: 'absolute',
    top: -5,
    width: 3,
    height: 13,
    marginLeft: -1.5,
    borderRadius: 1.5,
    backgroundColor: '#f4f4f6',
  },
  times: { flexDirection: 'row', justifyContent: 'space-between' },
  time: { color: '#a3a3a8', fontSize: 12.5, fontFamily: 'monospace' },
  keys: {
    flexDirection: 'row',
    alignSelf: 'stretch',
    height: 62,
    marginHorizontal: 40,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#262628',
    backgroundColor: '#2f2f31',
  },
  key: { flex: 1 },
  keyFace: { height: 58, alignItems: 'center', justifyContent: 'center' },
  keyIcon: { width: 23, height: 23 },
  divider: { width: 2, backgroundColor: '#262628' },
  trayArea: { alignSelf: 'stretch', paddingHorizontal: 16 },
  letters: { flexDirection: 'row', height: 30, marginHorizontal: 12, alignItems: 'center' },
  letterSlot: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 20 },
  letter: { color: '#5d5d62', fontSize: 11, fontWeight: '600' },
  marker: { position: 'absolute', width: 2, height: 17, borderRadius: 1, backgroundColor: '#e8e337' },
  tray: { height: 118, borderRadius: 24, overflow: 'hidden', backgroundColor: '#151517' },
  empty: { color: '#77777c', textAlign: 'center', marginTop: 48, fontSize: 13 },
  queued: { width: SLOT, paddingTop: 18, alignItems: 'flex-start' },
  smallDisc: { width: 61, height: 61 },
  badge: {
    position: 'absolute',
    left: 34,
    top: 54,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#151517',
  },
  name: { width: 61, marginTop: 7, textAlign: 'center', color: '#b9b9be', fontSize: 11.5 },
  nameOn: { fontWeight: '600' },
  footer: { alignSelf: 'stretch', height: 52, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  footerEnd: { position: 'absolute', right: 20 },
  hint: { color: '#8b8b90', fontSize: 13 },
  modes: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  modesIcon: { width: 21, height: 21 },
});
