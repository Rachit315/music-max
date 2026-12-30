import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import MusicSession, { type PlayerInfo, type SetupState } from '../../modules/music-session';
import { Options } from '../Customize';
import { resetLook } from '../look';
import { color, Header, LinkRow, Section, Toggle } from '../ui';
import type { Route } from './routes';

type Props = {
  setup: SetupState;
  players: PlayerInfo[];
  refresh: () => void;
  go: (route: Route) => void;
  onBack: () => void;
};

// Kept while Privacy or Credits is open, so coming back lands on the same row.
let scrolled = 0;

export function Settings({ setup, players, refresh, go, onBack }: Props) {
  const [asked, setAsked] = useState(false);
  const [start] = useState(() => scrolled);
  const leave = () => {
    scrolled = 0;
    onBack();
  };
  const status = (on: boolean) => ({ value: on ? 'On' : 'Turn on', valueColor: on ? color.good : color.warn });

  return (
    <View style={styles.screen}>
      <Header onBack={leave} title="Settings" />
      <ScrollView
        contentContainerStyle={styles.content}
        contentOffset={{ x: 0, y: start }}
        onScroll={(event) => {
          scrolled = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={64}>
        <Section>
          <Toggle
            detail="Opens when the screen turns off while music is playing"
            last
            on={setup.enabled}
            onChange={(on) => {
              MusicSession.setEnabled(on);
              refresh();
            }}
            title="Show on lock screen"
          />
        </Section>

        <Section title="Music apps">
          {players.map((player, index) => (
            <Toggle
              detail={player.installed ? undefined : 'Not installed'}
              disabled={!player.installed}
              key={player.id}
              last={index === players.length - 1}
              on={player.enabled && player.installed}
              onChange={(on) => {
                MusicSession.setPlayerEnabled(player.id, on);
                refresh();
              }}
              title={player.title}
            />
          ))}
        </Section>

        <Section title="All designs">
          <View style={styles.options}>
            <Options group="general" />
          </View>
        </Section>

        <Section title="Permissions">
          <LinkRow
            detail="Opens the player over your lock screen"
            last
            onPress={() => (setup.overlayAccess ? MusicSession.openOverlayAccess() : go('setup'))}
            title="Display over other apps"
            {...status(setup.overlayAccess)}
          />
        </Section>

        <Section title="Spotify">
          <LinkRow
            detail="“Device Broadcast Status” in Spotify’s settings"
            last
            onPress={() => MusicSession.openPlayer('spotify')}
            title="Song details"
            value={setup.spotifySharing ? 'Received' : 'Turn on'}
            valueColor={setup.spotifySharing ? color.good : color.warn}
          />
        </Section>

        <Section title="About">
          <LinkRow onPress={() => go('privacy')} title="Privacy" />
          <LinkRow onPress={() => go('credits')} title="Credits and licences" />
          <LinkRow
            onPress={() => {
              if (asked) resetLook();
              setAsked(!asked);
            }}
            title={asked ? 'Tap again to reset every design' : 'Reset designs'}
          />
          <LinkRow last onPress={() => MusicSession.openAppInfo()} title="Version" value={MusicSession.getVersion()} />
        </Section>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 42, backgroundColor: color.base },
  content: { padding: 22, paddingBottom: 60, gap: 26 },
  options: { paddingVertical: 18 },
});
