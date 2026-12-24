import { Pressable, StyleSheet, Text, View } from 'react-native';

import { CassetteView, DiscView } from '../modules/music-session';
import { shellColor } from './color';
import { type Look, type Mode, modes, options, setLook, tick, useLook } from './look';
import { Press } from './Press';
import type { Music } from './useMusic';

/** The three designs as small pictures of themselves. */
export function ModeCards({ music }: { music: Music }) {
  const look = useLook();
  return (
    <View accessibilityRole="radiogroup" style={styles.cards}>
      {modes.map(({ value, label }) => {
        const on = look.mode === value;
        return (
          <View key={value} style={styles.cardSlot}>
            <Press label={`${label} mode`} onPress={() => setLook({ mode: value })} scale={0.96}>
              <View style={[styles.card, on && styles.cardOn]}>
                <Picture mode={value} music={music} />
              </View>
              <Text style={[styles.cardLabel, on && styles.cardLabelOn]}>{label}</Text>
            </Press>
          </View>
        );
      })}
    </View>
  );
}

function Picture({ mode, music }: { mode: Mode; music: Music }) {
  if (mode === 'disc') {
    return (
      <View style={[styles.picture, { backgroundColor: '#2c2c2e' }]}>
        <View style={styles.miniWell}>
          <DiscView artwork={null} colors={[]} finish="silver" style={styles.miniDisc} />
        </View>
        <View style={styles.miniTray}>
          {['rainbow', 'ocean', 'violet'].map((finish) => (
            <DiscView artwork={null} colors={[]} finish={finish} key={finish} style={styles.tinyDisc} />
          ))}
        </View>
      </View>
    );
  }
  if (mode === 'cassette') {
    return (
      <View style={[styles.picture, { backgroundColor: '#f7f1e4' }]}>
        <Text style={styles.miniHeading}>TRACKS</Text>
        <CassetteView
          progress={0.3}
          spinning={false}
          style={styles.miniTape}
          tint={shellColor(music.colors[0])}
          title=""
        />
        <View style={styles.miniDeck}>
          <View style={styles.miniKey} />
          <View style={[styles.miniKey, { backgroundColor: '#ad3806' }]} />
          <View style={styles.miniKey} />
        </View>
      </View>
    );
  }
  const tone = music.colors[2] ?? '#5c5f6b';
  return (
    <View style={[styles.picture, { backgroundColor: tone }]}>
      <Text style={styles.miniClock}>20:54</Text>
      <View style={[styles.miniCover, { backgroundColor: music.colors[0] ?? '#8a8fa0' }]} />
      <View style={styles.miniGlass} />
    </View>
  );
}

export function Options({ group }: { group: Mode | 'general' }) {
  const look = useLook();
  return (
    <View style={styles.options}>
      {options[group].map((option) => (
        <View key={option.key}>
          <Text style={styles.optionLabel}>{option.label}</Text>
          <View accessibilityRole="radiogroup" style={styles.choices}>
            {option.choices.map((choice) => {
              const on = look[option.key] === choice.value;
              return (
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  hitSlop={4}
                  key={choice.label}
                  onPress={() => {
                    tick();
                    setLook({ [option.key]: choice.value } as Partial<Look>);
                  }}
                  style={({ pressed }) => [styles.choice, on && styles.choiceOn, pressed && styles.choicePressed]}>
                  <Text style={[styles.choiceText, on && styles.choiceTextOn]}>{choice.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  cards: { flexDirection: 'row', gap: 12 },
  cardSlot: { flex: 1 },
  card: { borderRadius: 18, borderWidth: 2, borderColor: 'transparent', padding: 3 },
  cardOn: { borderColor: '#fff' },
  cardLabel: { color: '#a5a5ad', fontSize: 14, textAlign: 'center', marginTop: 8 },
  cardLabelOn: { color: '#fff', fontWeight: '600' },
  picture: { height: 168, borderRadius: 13, overflow: 'hidden', alignItems: 'center' },
  miniClock: { fontFamily: 'Tanker', color: '#fff', fontSize: 31, marginTop: 9 },
  miniCover: { width: 66, height: 66, borderRadius: 6, marginTop: 1, borderWidth: 1.5, borderColor: '#a0a0a0' },
  miniGlass: {
    position: 'absolute',
    bottom: 13,
    width: 72,
    height: 28,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.6)',
    backgroundColor: 'rgba(255,255,255,0.2)',
  },
  miniWell: { marginTop: 13, padding: 6, borderRadius: 9, backgroundColor: '#151518' },
  miniDisc: { width: 64, height: 64 },
  miniTray: {
    position: 'absolute',
    bottom: 13,
    flexDirection: 'row',
    gap: 5,
    padding: 7,
    borderRadius: 8,
    backgroundColor: '#151517',
  },
  tinyDisc: { width: 17, height: 17 },
  miniHeading: { fontFamily: 'Doto', fontSize: 17, color: '#2b2622', marginTop: 15, marginBottom: 10 },
  miniTape: { width: 74, height: 47 },
  miniDeck: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: '#bab9b2',
  },
  miniKey: { width: 15, height: 17, borderRadius: 3, backgroundColor: '#1f1e1c' },
  options: { gap: 18 },
  optionLabel: { color: '#a5a5ad', fontSize: 14, marginBottom: 9 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    height: 40,
    paddingHorizontal: 15,
    borderRadius: 20,
    justifyContent: 'center',
    backgroundColor: '#2b2b30',
  },
  choiceOn: { backgroundColor: '#fff' },
  choicePressed: { opacity: 0.7 },
  // Same weight and size in both states, so choosing one never moves the others.
  choiceText: { color: '#e4e4e8', fontSize: 14, fontWeight: '600' },
  choiceTextOn: { color: '#141416' },
});
