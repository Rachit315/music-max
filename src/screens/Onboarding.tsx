import { type ComponentRef, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import MusicSession, { GlyphView, type PlayerInfo, type SetupState } from '../../modules/music-session';
import { ModeCards } from '../Customize';
import { useDemo } from '../demo';
import { type Mode, modes, setLook, useLook } from '../look';
import { Preview } from '../Preview';
import { Button, color, Logo } from '../ui';

const order: Mode[] = ['album', 'disc', 'cassette'];

/** Three steps: what it is, what it needs and why, and which design to start with. */
type Props = { setup: SetupState; players: PlayerInfo[]; onDone: () => void };

export function Onboarding({ setup, players, onDone }: Props) {
  const look = useLook();
  // Someone coming back to finish needs the switches, not the introduction again.
  const [step, setStep] = useState(look.onboarded ? 1 : 0);
  const spotify = players.some((player) => player.id === 'spotify' && player.installed && player.enabled);
  const ready = setup.overlayAccess && (!spotify || setup.spotifySharing);

  useEffect(() => {
    if (!step) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setStep(step - 1);
      return true;
    });
    return () => back.remove();
  }, [step]);

  return (
    <View style={styles.screen}>
      {step === 0 ? <Welcome /> : step === 1 ? <Access setup={setup} spotify={spotify} /> : <Choose />}
      <View style={styles.footer}>
        <View accessibilityLabel={`Step ${step + 1} of 3`} style={styles.dots}>
          {[0, 1, 2].map((dot) => (
            <View key={dot} style={[styles.dot, dot === step && styles.dotOn]} />
          ))}
        </View>
        <Button
          label={step === 0 ? 'Set it up' : step === 1 ? (ready ? 'Continue' : 'Turn these on later') : 'Start using Music Max'}
          onPress={() => (step < 2 ? setStep(step + 1) : onDone())}
          quiet={step === 1 && !ready}
        />
      </View>
    </View>
  );
}

function Welcome() {
  const look = useLook();
  const { height } = useWindowDimensions();
  const [turn, setTurn] = useState(0);
  const music = useDemo(turn);

  // Every few seconds: a song change, then the next design.
  useEffect(() => {
    const timer = setInterval(() => setTurn((now) => now + 1), 2800);
    return () => clearInterval(timer);
  }, []);

  return (
    <View style={styles.welcome}>
      <Preview look={look} mode={order[Math.floor(turn / 2) % 3]} music={music} width={height * 0.21} />
      <View style={styles.words}>
        <Logo size={52} />
        <Text accessibilityRole="header" style={styles.title}>
          Music Max
        </Text>
        <Text style={styles.lead}>
          Your music on the lock screen, as moving artwork, a spinning disc or a cassette.
        </Text>
        <Text style={styles.small}>Works with Spotify and Apple Music. No account needed.</Text>
      </View>
    </View>
  );
}

function Access({ setup, spotify }: { setup: SetupState; spotify: boolean }) {
  const [help, setHelp] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    // The help opens below the fold on most phones, so bring its button into view.
    <ScrollView
      contentContainerStyle={styles.content}
      onContentSizeChange={() => help && scroll.current?.scrollToEnd()}
      ref={scroll}>
      <Text accessibilityRole="header" style={styles.heading}>
        {spotify ? 'Two switches to turn on' : 'One switch to turn on'}
      </Text>
      <Text style={styles.lead}>{spotify ? 'You turn these on yourself. Here is what each one does.' : 'Android asks you to turn this on yourself.'}</Text>
      <Permission
        body="Lets the player open by itself over your lock screen when the screen turns off and music is playing. If Android shows a list of apps, choose Music Max."
        done={setup.overlayAccess}
        onPress={() => MusicSession.openOverlayAccess()}
        title="Display over other apps"
      />
      {spotify ? (
        <Permission
          action="Open Spotify"
          body="Lets Spotify tell Music Max which song is playing. In Spotify’s settings, turn on “Device Broadcast Status”. Then play a song and come back."
          done={setup.spotifySharing}
          onPress={() => MusicSession.openPlayer('spotify')}
          title="Spotify’s song details"
        />
      ) : null}
      {setup.overlayAccess ? null : help ? (
        <View style={styles.help}>
          <Text style={styles.helpText}>
            Android can block “Display over other apps” for apps installed outside a store. To allow it, open App info, tap the three
            dots in the corner, choose “Allow restricted settings”, then come back and try again.
          </Text>
          <Button label="Open App info" onPress={() => MusicSession.openAppInfo()} quiet />
        </View>
      ) : (
        <Text accessibilityRole="button" onPress={() => setHelp(true)} style={styles.link}>
          The switch is greyed out
        </Text>
      )}
    </ScrollView>
  );
}

type PermissionProps = { title: string; body: string; action?: string; done: boolean; onPress: () => void };

function Permission({ title, body, action = 'Open settings', done, onPress }: PermissionProps) {
  return (
    <View style={styles.permission}>
      <View style={styles.permissionTop}>
        <Text style={styles.permissionTitle}>{title}</Text>
        {done ? (
          <View style={styles.done}>
            <GlyphView name="check" style={styles.check} tint={color.good} />
            <Text style={styles.doneText}>On</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.permissionBody}>{body}</Text>
      {done ? null : <Button label={action} onPress={onPress} />}
    </View>
  );
}

function Choose() {
  const look = useLook();
  const { height } = useWindowDimensions();
  const [turn, setTurn] = useState(0);
  const music = useDemo(turn);

  useEffect(() => {
    const timer = setInterval(() => setTurn((now) => now + 1), 4200);
    return () => clearInterval(timer);
  }, []);

  return (
    <ScrollView contentContainerStyle={[styles.content, styles.choose]}>
      <Text accessibilityRole="header" style={styles.heading}>
        Pick your first design
      </Text>
      <Preview look={look} music={music} width={height * 0.15} />
      <View style={styles.cards}>
        <ModeCards music={music} />
      </View>
      <Text style={styles.small}>
        {modes.find((mode) => mode.value === look.mode)?.about} You can switch at any time.
      </Text>
    </ScrollView>
  );
}

export const finishOnboarding = () => setLook({ onboarded: true });

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.base },
  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 26, paddingTop: 40 },
  words: { alignItems: 'center', gap: 10, paddingHorizontal: 34 },
  title: { color: color.ink, fontFamily: 'Tanker', fontSize: 50, lineHeight: 56 },
  lead: { color: '#d8d5e2', fontSize: 17, lineHeight: 25, textAlign: 'center' },
  small: { color: color.soft, fontSize: 14.5, lineHeight: 21, textAlign: 'center' },
  content: { flexGrow: 1, paddingTop: 72, paddingHorizontal: 24, paddingBottom: 20, gap: 18 },
  choose: { alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  cards: { alignSelf: 'stretch' },
  heading: { color: color.ink, fontFamily: 'Tanker', fontSize: 38, lineHeight: 44, textAlign: 'center' },
  permission: { gap: 14, padding: 20, borderRadius: 22, backgroundColor: color.card },
  permissionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  permissionTitle: { color: color.ink, fontSize: 18, fontWeight: '700' },
  permissionBody: { color: color.soft, fontSize: 15, lineHeight: 22 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { width: 18, height: 18 },
  doneText: { color: color.good, fontSize: 15, fontWeight: '700' },
  help: { gap: 14, paddingHorizontal: 4 },
  helpText: { color: color.soft, fontSize: 14.5, lineHeight: 21 },
  link: { color: '#c3b1ff', fontSize: 15, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
  footer: { gap: 18, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 44 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#454152' },
  dotOn: { width: 22, backgroundColor: '#fff' },
});
