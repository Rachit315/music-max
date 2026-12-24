import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { Options } from '../Customize';
import { useDemo } from '../demo';
import { type Mode, modes, setLook, tick, useLook } from '../look';
import { Preview } from '../Preview';
import { color, Header } from '../ui';

/** The preview stays in view while the options under it scroll. */
export function Design({ onBack }: { onBack: () => void }) {
  const look = useLook();
  const { height } = useWindowDimensions();
  const [turn, setTurn] = useState(0);
  const music = useDemo(turn);
  const mode = look.mode as Mode;

  return (
    <View style={styles.screen}>
      <Header onBack={onBack} title="Customize" />
      <Pressable
        accessibilityLabel="Preview. Tap to see a song change."
        onPress={() => setTurn(turn + 1)}
        style={styles.stage}>
        <Preview look={look} music={music} width={height * 0.185} />
        <Text style={styles.tip}>Tap to change song</Text>
      </Pressable>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {modes.map((item) => {
          const on = item.value === mode;
          return (
            <Pressable
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              key={item.value}
              onPress={() => {
                tick();
                setLook({ mode: item.value });
              }}
              style={[styles.tab, on && styles.tabOn]}>
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <ScrollView contentContainerStyle={styles.content} key={mode}>
        <Options group={mode} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 42, backgroundColor: color.base },
  stage: { alignItems: 'center', gap: 8, paddingBottom: 12 },
  tip: { color: color.soft, fontSize: 13 },
  tabs: { flexDirection: 'row', marginHorizontal: 22, padding: 4, borderRadius: 24, backgroundColor: color.card },
  tab: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: color.raised },
  tabText: { color: color.soft, fontSize: 15, fontWeight: '600' },
  tabTextOn: { color: color.ink },
  content: { padding: 22, paddingBottom: 60 },
});
