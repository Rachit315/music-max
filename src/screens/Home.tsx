import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import MusicSession, { type PlayerInfo, type SetupState } from '../../modules/music-session';
import { ModeCards } from '../Customize';
import { useDemo } from '../demo';
import { type Mode, modes, useLook } from '../look';
import { Preview } from '../Preview';
import { Button, color, IconButton, Logo } from '../ui';
import { useMusic } from '../useMusic';
import type { Route } from './routes';

type Props = { setup: SetupState; players: PlayerInfo[]; go: (route: Route) => void };

export function Home({ setup, players, go }: Props) {
  const live = useMusic();
  const look = useLook();
  const { height } = useWindowDimensions();
  const [turn, setTurn] = useState(0);
  const demo = useDemo(turn);
  const music = live.active ? live : demo;
  const mode = modes.find((item) => item.value === (look.mode as Mode)) ?? modes[0];
  const ready = setup.overlayAccess;

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <View style={styles.top}>
        <Logo size={34} />
        <Text accessibilityRole="header" style={styles.brand}>
          Music Max
        </Text>
        <IconButton label="Settings" name="settings" onPress={() => go('settings')} />
      </View>

      {ready ? <Source live={live} players={players} sharing={setup.spotifySharing} /> : <Unfinished go={go} />}

      <View style={styles.hero}>
        <Pressable
          accessibilityLabel={live.active ? 'Preview' : 'Preview. Tap to see a song change.'}
          onPress={() => setTurn(turn + 1)}>
          <Preview look={look} music={music} width={height * 0.225} />
        </Pressable>
        <Text style={styles.name}>{mode.label}</Text>
        <Text style={styles.about}>{mode.about}</Text>
      </View>

      <View style={styles.actions}>
        <Button label="Customize" onPress={() => go('design')} style={styles.action} />
        <Button label="Full screen" onPress={() => MusicSession.openLockScreen()} quiet style={styles.action} />
      </View>

      <Text style={styles.section}>Designs</Text>
      <ModeCards music={music} />
    </ScrollView>
  );
}

function Unfinished({ go }: { go: (route: Route) => void }) {
  return (
    <View style={styles.unfinished}>
      <Text style={styles.unfinishedTitle}>Finish setting up</Text>
      <Text style={styles.unfinishedText}>Music Max can’t show on your lock screen until “Display over other apps” is on.</Text>
      <Button label="Continue setup" onPress={() => go('setup')} />
    </View>
  );
}

type SourceProps = { live: ReturnType<typeof useMusic>; players: PlayerInfo[]; sharing: boolean };

function Source({ live, players, sharing }: SourceProps) {
  const from = players.find((player) => player.id === live.player);
  if (live.active) {
    return (
      <View style={styles.source}>
        <View style={[styles.light, live.playing && styles.lightOn]} />
        <Text numberOfLines={1} style={styles.sourceText}>
          {live.playing ? 'Playing' : 'Paused'} in {from?.title ?? 'your music app'}: {live.title}
        </Text>
      </View>
    );
  }
  const usable = players.filter((player) => player.installed && player.enabled);
  const silent = !sharing && usable.some((player) => player.id === 'spotify');
  return (
    <View style={styles.sourceEmpty}>
      <Text style={styles.sourceHint}>
        {silent
          ? 'For Spotify, turn on “Device Broadcast Status” in its settings, then play a song.'
          : usable.length
          ? 'Play a song, then lock your phone.'
          : 'Install Spotify or Apple Music to get started.'}
      </Text>
      <View style={styles.open}>
        {usable.map((player) => (
          <Pressable
            accessibilityRole="button"
            key={player.id}
            onPress={() => MusicSession.openPlayer(player.id)}
            style={({ pressed }) => [styles.openChip, pressed && styles.pressed]}>
            <Text style={styles.openText}>Open {player.title}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.base },
  content: { paddingTop: 50, paddingHorizontal: 22, paddingBottom: 56, gap: 20 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, marginRight: -10 },
  brand: { flex: 1, color: color.ink, fontFamily: 'Tanker', fontSize: 30 },
  source: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  light: { width: 8, height: 8, borderRadius: 4, backgroundColor: color.faint },
  lightOn: { backgroundColor: color.good },
  sourceText: { flexShrink: 1, color: color.soft, fontSize: 14.5 },
  sourceEmpty: { alignItems: 'center', gap: 12 },
  sourceHint: { color: color.soft, fontSize: 15, textAlign: 'center' },
  open: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  openChip: { height: 44, paddingHorizontal: 17, borderRadius: 22, justifyContent: 'center', backgroundColor: color.raised },
  openText: { color: color.ink, fontSize: 14, fontWeight: '600' },
  pressed: { opacity: 0.6 },
  unfinished: { gap: 10, padding: 20, borderRadius: 22, backgroundColor: color.card },
  unfinishedTitle: { color: color.ink, fontSize: 18, fontWeight: '700' },
  unfinishedText: { color: color.soft, fontSize: 15, lineHeight: 22, marginBottom: 6 },
  hero: { alignItems: 'center' },
  name: { color: color.ink, fontFamily: 'Tanker', fontSize: 40, lineHeight: 46, marginTop: 18 },
  about: { color: color.soft, fontSize: 15, lineHeight: 21, textAlign: 'center', marginTop: 2, paddingHorizontal: 16 },
  actions: { flexDirection: 'row', gap: 12 },
  action: { flex: 1 },
  section: { color: color.soft, fontSize: 14, fontWeight: '600', marginTop: 10, marginBottom: -8 },
});
