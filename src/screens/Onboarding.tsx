import { type ReactNode, useEffect, useState } from 'react';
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
  const [greyed, setGreyed] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const locked = !setup.overlayAccess && (setup.overlayLocked || greyed);
  const first = locked ? 2 : 1;
  return (
    <ScrollView contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={styles.heading}>
        Turn it on, step by step
      </Text>
      {locked ? (
        <Step
          action="Open App info"
          body="Android locks the next switch for apps downloaded from a website. You unlock it once."
          number={1}
          onPress={() => {
            setUnlocking(true);
            MusicSession.openAppInfo();
          }}
          quiet={unlocking}
          steps={[
            'Tap “Open App info” below.',
            'Tap the three dots in the top corner.',
            'Tap “Allow restricted settings” and confirm with your PIN or fingerprint.',
            'Come back here.',
          ]}
          tip="No three dots? Try the switch in step 2 once, even though it is grey. Then come back to this step."
          title="Unlock the switch">
          <DotsPicture />
        </Step>
      ) : null}
      <Step
        action="Open settings"
        body="Lets the player open over your lock screen when the screen turns off and music is playing."
        done={setup.overlayAccess}
        number={first}
        onPress={() => MusicSession.openOverlayAccess()}
        quiet={locked && !unlocking}
        steps={['Tap “Open settings” below.', 'Choose Music Max in the list.', 'Turn on the switch, then come back here.']}
        tip={locked ? 'Is the switch grey? Finish step 1 first.' : undefined}
        title="Display over other apps"
      />
      {setup.overlayAccess || locked ? null : (
        <Text accessibilityRole="button" onPress={() => setGreyed(true)} style={styles.link}>
          The switch is greyed out
        </Text>
      )}
      {spotify ? (
        <Step
          action="Open Spotify"
          body="Lets Spotify tell Music Max which song is playing."
          done={setup.spotifySharing}
          number={first + 1}
          onPress={() => MusicSession.openPlayer('spotify')}
          quiet={!setup.overlayAccess}
          steps={['Tap “Open Spotify” below, then open its settings.', 'Turn on “Device Broadcast Status”.', 'Play a song, then come back here.']}
          title="Spotify’s song details"
        />
      ) : null}
    </ScrollView>
  );
}

type StepProps = {
  number: number;
  title: string;
  body: string;
  steps: string[];
  tip?: string;
  action: string;
  done?: boolean;
  /** Not the thing to do next. */
  quiet?: boolean;
  onPress: () => void;
  children?: ReactNode;
};

function Step({ number, title, body, steps, tip, action, done, quiet, onPress, children }: StepProps) {
  return (
    <View style={styles.permission}>
      <View style={styles.permissionTop}>
        <Text style={styles.permissionTitle}>
          {number}. {title}
        </Text>
        {done ? (
          <View style={styles.done}>
            <GlyphView name="check" style={styles.check} tint={color.good} />
            <Text style={styles.doneText}>On</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.permissionBody}>{body}</Text>
      {done ? null : (
        <>
          {children}
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View key={step} style={styles.step}>
                <Text style={styles.stepMark}>{String.fromCharCode(97 + index)}</Text>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
          {tip ? <Text style={styles.tip}>{tip}</Text> : null}
          <Button label={action} onPress={onPress} quiet={quiet} />
        </>
      )}
    </View>
  );
}

/** The top of Android's App info page, with the three dots ringed. */
function DotsPicture() {
  return (
    <View
      accessibilityLabel="The three dots are in the top right corner of the App info page"
      accessibilityRole="image"
      accessible
      style={styles.picture}>
      <Text style={styles.pictureTitle}>App info</Text>
      <View style={styles.ring}>
        {[0, 1, 2].map((dot) => (
          <View key={dot} style={styles.ringDot} />
        ))}
      </View>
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
  permissionTitle: { flexShrink: 1, color: color.ink, fontSize: 18, fontWeight: '700' },
  permissionBody: { color: color.soft, fontSize: 15, lineHeight: 22 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  check: { width: 18, height: 18 },
  doneText: { color: color.good, fontSize: 15, fontWeight: '700' },
  steps: { gap: 10 },
  step: { flexDirection: 'row', gap: 12 },
  stepMark: { width: 24, height: 24, borderRadius: 12, overflow: 'hidden', backgroundColor: color.raised, color: color.ink, fontSize: 13, fontWeight: '700', lineHeight: 24, textAlign: 'center' },
  stepText: { flex: 1, color: color.ink, fontSize: 15.5, lineHeight: 23 },
  tip: { color: color.soft, fontSize: 14, lineHeight: 20 },
  picture: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60, paddingLeft: 18, paddingRight: 10, borderRadius: 14, backgroundColor: color.base },
  pictureTitle: { color: color.soft, fontSize: 16 },
  ring: { width: 42, height: 42, borderRadius: 21, borderWidth: 2, borderColor: '#c3b1ff', alignItems: 'center', justifyContent: 'center', gap: 3 },
  ringDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: color.ink },
  link: { color: '#c3b1ff', fontSize: 15, fontWeight: '600', textAlign: 'center', paddingVertical: 12 },
  footer: { gap: 18, paddingHorizontal: 24, paddingTop: 12, paddingBottom: 44 },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 7 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#454152' },
  dotOn: { width: 22, backgroundColor: '#fff' },
});
