import { memo, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, FlatList, StyleSheet, Text, View } from 'react-native';

import MusicSession, { CassetteView, GlyphView, type GlyphName, type QueueItem } from '../../modules/music-session';
import { mix, shellColor } from '../color';
import { Notices } from '../Notices';
import { Press } from '../Press';
import { ScrubLabel, useScrub } from '../Scrub';
import { useSlide } from '../useSlide';
import { formatClock, formatTime, type Music, trackKey, useNow, useProgress } from '../useMusic';
import type { ModeProps } from './types';

const PAPER: Record<string, string> = { cream: '#f7f1e4', white: '#f5f5f3', dark: '#17161a' };
const CLASSIC = ['#2f4080', '#1f1b33', '#a86f6b', '#3b4858', '#7d3a2c', '#35604a'];

export function CassetteMode({ music, look, width, height, preview, openSheet }: ModeProps) {
  const key = trackKey(music);
  const [stopped, setStopped] = useState(false);
  const inserted = music.active && (music.playing || !stopped);
  const lit = inserted && look.tapeFill;
  // Light ink on a coloured room or dark paper.
  const light = lit || look.tapePaper === 'dark';
  const loud = look.tapeSound > 0 && !preview;
  const lastSound = useRef(0);
  const lastKey = useRef(key);

  useEffect(() => {
    if (loud) MusicSession.prepareSounds();
  }, [loud]);

  const sound = (name: 'change' | 'key') => {
    if (loud) MusicSession.playSound(name, look.tapeSound);
  };

  const changeTape = (steps: number, title = '') => {
    // Play it with the press, not when Apple Music reports back, so it feels mechanical.
    lastSound.current = Date.now();
    setStopped(false);
    sound('change');
    if (steps === 1) MusicSession.next();
    else if (steps === -1) MusicSession.previous();
    else MusicSession.skipBy(steps, title);
  };

  useEffect(() => {
    if (key === lastKey.current) return;
    lastKey.current = key;
    // Songs that change by themselves get the sound too, but only while this is on screen.
    if (key && AppState.currentState === 'active' && Date.now() - lastSound.current > 1800) {
      sound('change');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const tintOf = (item: { title: string; colors: string[] }, index: number) =>
    look.tapeColor === 'classic'
      ? CLASSIC[Math.abs(index) % CLASSIC.length]
      : shellColor(item.colors[0]);

  const current = music.queue.find((item) => item.offset === 0);
  const tint = tintOf(
    { title: music.title, colors: music.colors },
    Number(current?.id ?? 0)
  );
  const tapes: QueueItem[] = music.queue.length
    ? music.queue
    : music.active
      ? [{ id: 'now', title: music.title, artist: music.artist, artwork: music.artwork, colors: music.colors, offset: 0 }]
      : [];

  const tapeWidth = width * 0.625;

  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: PAPER[look.tapePaper] ?? PAPER.cream }]}>
      <Room color={mix(tint, '#141a3c', 0.22)} lit={lit} />
      <View style={{ paddingTop: height * 0.052 }}>
        <Header clock24={look.clock24} lit={light} notices={look.notices ? music.notices : 0} />
      </View>
      <View style={{ marginTop: height * 0.034 }}>
        <Shelf
          lit={light}
          music={music}
          onPlay={(item) => {
            if (item.offset !== 0) changeTape(item.offset, item.title);
            else if (!music.playing) {
              setStopped(false);
              sound('key');
              MusicSession.togglePlay();
            }
          }}
          tapes={tapes}
          tapeWidth={tapeWidth}
          tintOf={(item) => tintOf(item, Number(item.id))}
          width={width}
        />
      </View>

      <View style={styles.deck}>
        <View style={styles.deckRow}>
          <Slot inserted={inserted} music={music} tint={tint} />
          <Key disabled={music.active && !music.canPrevious} label="Previous tape" name="previous" onPress={() => changeTape(-1)} />
          <Key
            down={music.playing}
            label={music.playing ? 'Pause' : 'Play'}
            main
            name={music.playing ? 'pause' : 'play'}
            onPress={() => {
              setStopped(false);
              sound('key');
              MusicSession.togglePlay();
            }}
          />
          <Key disabled={music.active && !music.canNext} label="Next tape" name="next" onPress={() => changeTape(1)} />
          <Key
            label="Stop and take the tape out"
            name="stop"
            onPress={() => {
              sound('key');
              setStopped(true);
              if (music.playing) MusicSession.togglePlay();
            }}
          />
        </View>
        <Counter music={music} onGrab={() => sound('key')} />
        <View style={styles.pills}>
          <Press label="Change mode" onPress={() => openSheet('modes')} style={styles.pill}>
            <GlyphView name="modes" style={styles.pillIcon} tint="#1d1c1a" />
            <Text style={styles.pillText}>Cassette</Text>
          </Press>
          <Press label="Customize" onPress={() => openSheet('options')} style={styles.pill}>
            <GlyphView name="settings" style={styles.pillIcon} tint="#1d1c1a" />
          </Press>
        </View>
        {look.hint ? <Text style={styles.hint}>SWIPE UP TO UNLOCK</Text> : null}
      </View>
    </View>
  );
}

/** The room takes on the colour of the tape that is playing. */
function Room({ color, lit }: { color: string; lit: boolean }) {
  const [layers, setLayers] = useState({ below: color, above: color });
  const [cover] = useState(() => new Animated.Value(1));
  const [level] = useState(() => new Animated.Value(lit ? 1 : 0));

  useEffect(() => {
    Animated.timing(level, {
      toValue: lit ? 1 : 0,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [level, lit]);

  if (color !== layers.above) setLayers({ below: layers.above, above: color });

  useEffect(() => {
    cover.setValue(0);
    Animated.timing(cover, {
      toValue: 1,
      duration: 460,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [cover, layers.above]);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: level }]}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: layers.below }]} />
      <Animated.View
        style={[StyleSheet.absoluteFill, { backgroundColor: layers.above, opacity: cover }]}
      />
    </Animated.View>
  );
}

function Header({ clock24, lit, notices }: { clock24: boolean; lit: boolean; notices: number }) {
  const now = new Date(useNow(5000));
  const ink = lit ? '#f1e6b8' : '#2b2622';
  const soft = lit ? 'rgba(241,230,184,0.72)' : '#6f675d';
  return (
    <View style={styles.header}>
      <View style={styles.headerRow}>
        <Text style={[styles.clock, { color: ink }]}>{formatClock(now, clock24)}</Text>
        <Text style={[styles.date, { color: soft }]}>
          {now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' }).toUpperCase()}
        </Text>
      </View>
      <Text style={[styles.heading, { color: ink }]}>TRACKS</Text>
      <Text style={[styles.subheading, { color: soft }]}>Songs in your queue</Text>
      {/* Last, so the full-width heading does not take its taps. */}
      <View style={styles.notices}>
        <Notices align="right" count={notices} max={4} tint={lit ? '#f1e6b8' : '#4b443c'} />
      </View>
    </View>
  );
}

type ShelfProps = {
  tapes: QueueItem[];
  tapeWidth: number;
  width: number;
  music: Music;
  lit: boolean;
  tintOf: (item: QueueItem) => string;
  onPlay: (item: QueueItem) => void;
};

function Shelf({ tapes, tapeWidth, width, music, lit, tintOf, onPlay }: ShelfProps) {
  const list = useRef<FlatList<QueueItem>>(null);
  const step = tapeWidth + 20;
  const inset = width * 0.187;
  const current = tapes.findIndex((item) => item.offset === 0);
  const currentId = tapes[current]?.id;
  const slide = useSlide(tapes, step);

  useEffect(() => {
    if (current >= 0) list.current?.scrollToOffset({ offset: current * step, animated: true });
    // Scroll when the song changes, not each time artwork loads. Its place counts too: Spotify names
    // the new song first and drops the old one from its queue a moment later.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, current]);

  if (!tapes.length) {
    return (
      <Text style={[styles.note, styles.nothing, { color: lit ? '#f1e6b8' : '#2b2622' }]}>
        Start a song in your music app and its tape appears here.
      </Text>
    );
  }

  return (
    <Animated.View style={{ transform: [{ translateX: slide }] }}>
    <FlatList
      contentContainerStyle={{ paddingLeft: inset, paddingRight: width - inset - tapeWidth - 20 }}
      data={tapes}
      decelerationRate="fast"
      extraData={[lit, music.playing, music.album]}
      getItemLayout={(_, index) => ({ length: step, offset: step * index, index })}
      horizontal
      initialNumToRender={3}
      keyExtractor={(item) => item.id}
      maxToRenderPerBatch={3}
      ref={list}
      renderItem={({ item }) => (
        <Tape
          album={item.offset === 0 ? music.album : ''}
          item={item}
          lit={lit}
          onPlay={onPlay}
          playing={item.offset === 0 && music.playing}
          tint={tintOf(item)}
          width={tapeWidth}
        />
      )}
      showsHorizontalScrollIndicator={false}
      snapToInterval={step}
      windowSize={5}
    />
    </Animated.View>
  );
}

type TapeProps = {
  item: QueueItem;
  album: string;
  tint: string;
  width: number;
  lit: boolean;
  playing: boolean;
  onPlay: (item: QueueItem) => void;
};

function noteFor(item: QueueItem, album: string) {
  if (item.offset === 0) return album && album !== item.title ? `By ${item.artist}, from ${album}.` : `By ${item.artist}.`;
  return `By ${item.artist}. Tap the tape to play it.`;
}

function placeOf(offset: number) {
  if (offset === 0) return 'NOW IN THE DECK';
  if (offset === 1) return 'UP NEXT';
  if (offset === -1) return 'JUST PLAYED';
  return offset > 0 ? `${offset} TAPES AHEAD` : `${-offset} TAPES BACK`;
}

const Tape = memo(
  function Tape({ item, album, tint, width, lit, playing, onPlay }: TapeProps) {
    const [lift] = useState(() => new Animated.Value(item.offset === 0 ? 1 : 0));
    useEffect(() => {
      Animated.timing(lift, {
        toValue: item.offset === 0 ? 1 : 0,
        duration: 320,
        easing: Easing.bezier(0.23, 1, 0.32, 1),
        useNativeDriver: true,
      }).start();
    }, [item.offset, lift]);

    const ink = lit ? '#f1e6b8' : '#2b2622';
    const line = lit ? 'rgba(255,255,255,0.10)' : '#dcd5c8';
    return (
      <View style={{ width, marginRight: 20, paddingTop: 8 }}>
        <Animated.View
          style={{ transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -8] }) }] }}>
          <Press label={`Play ${item.title}`} onPress={() => onPlay(item)} scale={0.97}>
            <CassetteView
              progress={item.offset < 0 ? 1 : 0}
              spinning={playing}
              style={{ width, height: (width * 280) / 440 }}
              tint={tint}
              title={item.title}
            />
          </Press>
        </Animated.View>
        <View
          style={[
            styles.card,
            { backgroundColor: lit ? 'rgba(255,255,255,0.045)' : '#ece6da', borderColor: line },
          ]}>
          {[1, 2, 3].map((row) => (
            <View key={row} style={[styles.rule, { top: 11 + row * 22, backgroundColor: line }]} />
          ))}
          <Text numberOfLines={3} style={[styles.note, { color: ink }]}>
            {noteFor(item, album)}
          </Text>
        </View>
        <Text style={[styles.place, { color: lit ? 'rgba(241,230,184,0.85)' : '#4b443c' }]}>
          {placeOf(item.offset)}
        </Text>
      </View>
    );
  },
  (a, b) =>
    a.item.id === b.item.id &&
    a.item.title === b.item.title &&
    a.item.offset === b.item.offset &&
    a.album === b.album &&
    a.tint === b.tint &&
    a.lit === b.lit &&
    a.playing === b.playing &&
    a.width === b.width &&
    a.onPlay === b.onPlay
);

/** The deck's window. Tapes drop in from above and are pulled out the same way. */
function Slot({ inserted, music, tint }: { inserted: boolean; music: Music; tint: string }) {
  const key = inserted ? trackKey(music) : '';
  const [loaded, setLoaded] = useState({ key, title: music.title, tint });
  const [seat] = useState(() => new Animated.Value(key ? 1 : 0));

  useEffect(() => {
    if (key === loaded.key) return;
    // Once the old tape is out, cleaning up must not stop the new one dropping in.
    let leaving = true;
    const drop = () => {
      setLoaded({ key, title: music.title, tint });
      if (!key) return;
      seat.setValue(0);
      Animated.spring(seat, {
        toValue: 1,
        stiffness: 320,
        damping: 25,
        mass: 0.8,
        useNativeDriver: true,
      }).start();
    };
    if (!loaded.key) {
      drop();
      return;
    }
    const pull = Animated.timing(seat, {
      toValue: 0,
      duration: 170,
      easing: Easing.bezier(0.4, 0, 1, 1),
      useNativeDriver: true,
    });
    pull.start(({ finished }) => {
      if (!finished) return;
      leaving = false;
      drop();
    });
    return () => {
      if (leaving) pull.stop();
    };
    // Colours arrive after the title; they are applied below without replaying the drop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, loaded.key, seat]);

  const { fraction } = useProgress(music, 1000);
  return (
    <View style={styles.slotColumn}>
      <View style={styles.slot}>
        <Animated.View
          style={[
            styles.slotEmpty,
            { opacity: loaded.key ? seat.interpolate({ inputRange: [0, 0.8], outputRange: [1, 0], extrapolate: 'clamp' }) : 1 },
          ]}>
          <GlyphView name="tape" style={styles.slotIcon} tint="#8b8a83" />
          <Text style={styles.slotText}>SET CASSETTE</Text>
        </Animated.View>
        {loaded.key ? (
          <Animated.View
            style={{
              opacity: seat.interpolate({ inputRange: [0, 0.25], outputRange: [0, 1], extrapolate: 'clamp' }),
              transform: [{ translateY: seat.interpolate({ inputRange: [0, 1], outputRange: [-58, 0] }) }],
            }}>
            <CassetteView
              progress={fraction}
              spinning={music.playing && key === loaded.key}
              style={styles.slotTape}
              tint={key === loaded.key ? tint : loaded.tint}
              title={loaded.title}
            />
          </Animated.View>
        ) : null}
      </View>
    </View>
  );
}

/** Winds the tape: drag to any point in the song. */
function Counter({ music, onGrab }: { music: Music; onGrab: () => void }) {
  const scrub = useScrub(music, { onGrab });
  return (
    <View style={styles.counterRow}>
      <Text style={styles.counter}>{formatTime(scrub.position)}</Text>
      <View {...scrub.handlers} style={styles.grab}>
        <View pointerEvents="none" style={styles.groove}>
          <View style={[styles.wound, { width: `${scrub.fraction * 100}%` }]} />
        </View>
        <View pointerEvents="none" style={styles.markerTrack}>
          <Animated.View
            style={[
              styles.marker,
              {
                left: `${scrub.fraction * 100}%`,
                transform: [{ scale: scrub.grow.interpolate({ inputRange: [1, 2], outputRange: [1, 1.25] }) }],
              },
            ]}
          />
        </View>
        <ScrubLabel background="#1f1e1c" color="#f1e6b8" font="CourierPrime" scrub={scrub} />
      </View>
      <Text style={[styles.counter, styles.counterEnd]}>-{formatTime(scrub.remaining)}</Text>
    </View>
  );
}

type KeyProps = { name: GlyphName; label: string; onPress: () => void; main?: boolean; down?: boolean; disabled?: boolean };

/** Deck keys sink into their base. Play stays down while the tape runs. */
function Key({ name, label, onPress, main, down, disabled }: KeyProps) {
  const face = main ? (down ? '#8a2c05' : '#ad3806') : '#1f1e1c';
  const base = main ? '#6b2003' : '#0c0b0a';
  return (
    <View style={[styles.keyBase, main && styles.keyBaseMain, { backgroundColor: base }]}>
      <Press disabled={disabled} label={label} onPress={onPress} scale={1} sink={down ? 1 : 3}>
        <View
          style={[
            styles.keyFace,
            main && styles.keyFaceMain,
            { backgroundColor: face, transform: [{ translateY: down ? 2 : 0 }] },
          ]}>
          <GlyphView name={name} style={styles.keyIcon} tint="#e6dfd3" />
        </View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: 24 },
  headerRow: { flexDirection: 'row', alignItems: 'baseline', gap: 12, marginBottom: 14 },
  clock: { fontFamily: 'Doto', fontSize: 30 },
  date: { fontFamily: 'CourierPrime', fontSize: 14 },
  notices: { position: 'absolute', right: 24, top: 70, width: 150 },
  heading: { fontFamily: 'Doto', fontSize: 46, lineHeight: 50, letterSpacing: 1 },
  subheading: { fontFamily: 'CourierPrime', fontSize: 16, marginTop: 2 },
  card: { marginTop: 14, height: 90, borderRadius: 18, borderWidth: 1, paddingHorizontal: 15, paddingTop: 12, overflow: 'hidden' },
  rule: { position: 'absolute', left: 0, right: 0, height: 1 },
  note: { fontFamily: 'CourierPrime', fontSize: 14, lineHeight: 22 },
  nothing: { marginHorizontal: 24, fontSize: 16 },
  place: { fontFamily: 'CourierPrime', fontSize: 13, marginTop: 12, marginLeft: 9 },
  deck: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingBottom: 16,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    backgroundColor: '#bab9b2',
    elevation: 16,
  },
  deckRow: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  slotColumn: { width: 118, marginRight: 8 },
  slot: { width: 118, height: 56, overflow: 'hidden', borderRadius: 3 },
  slotEmpty: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#8b8a83',
    borderRadius: 3,
  },
  slotIcon: { width: 18, height: 18 },
  slotText: { color: '#6d6c66', fontSize: 9.5, letterSpacing: 0.6 },
  slotTape: { width: 118, height: 75 },
  counterRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 26, marginTop: 3 },
  counter: { width: 42, fontFamily: 'CourierPrime', fontSize: 13, color: '#3f3e39' },
  counterEnd: { width: 48, textAlign: 'right' },
  grab: { flex: 1, height: 38, justifyContent: 'center' },
  groove: { height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: '#8f8e86' },
  wound: { height: 6, backgroundColor: '#1f1e1c' },
  markerTrack: { position: 'absolute', left: 0, right: 0, top: 10, height: 18 },
  marker: { position: 'absolute', width: 9, height: 18, marginLeft: -4.5, borderRadius: 3, backgroundColor: '#ad3806' },
  keyBase: { width: 46, height: 51, borderRadius: 7 },
  keyBaseMain: { width: 52, height: 54, marginTop: -2 },
  keyFace: { width: 46, height: 47, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  keyFaceMain: { width: 52, height: 50 },
  keyIcon: { width: 19, height: 19 },
  pills: { flexDirection: 'row', justifyContent: 'center', gap: 8, marginTop: 2 },
  pill: {
    height: 36,
    borderRadius: 18,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#e6e5df',
  },
  pillIcon: { width: 16, height: 16 },
  pillText: { color: '#1d1c1a', fontSize: 14, fontWeight: '600' },
  hint: { fontFamily: 'CourierPrime', color: '#5c5b55', fontSize: 11, textAlign: 'center', marginTop: 12 },
});
