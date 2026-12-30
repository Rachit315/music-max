import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, View } from 'react-native';

import MusicSession from './modules/music-session';
import { useLook } from './src/look';
import { Design } from './src/screens/Design';
import { Home } from './src/screens/Home';
import { finishOnboarding, Onboarding } from './src/screens/Onboarding';
import { Reading } from './src/screens/Reading';
import type { Route } from './src/screens/routes';
import { Settings } from './src/screens/Settings';
import { color } from './src/ui';

const read = () => ({ setup: MusicSession.getSetup(), players: MusicSession.getPlayers() });

export default function App() {
  const look = useLook();
  const [state, setState] = useState(read);
  const [stack, setStack] = useState<Route[]>(['home']);
  const refresh = useCallback(() => setState(read()), []);
  const route = look.onboarded ? stack[stack.length - 1] : 'setup';

  useEffect(() => {
    // Permissions and installed apps change outside this app, so look again on return.
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') refresh();
    });
    return () => subscription.remove();
  }, [refresh]);

  const go = (next: Route) => {
    refresh();
    setStack((now) => [...now, next]);
  };
  const back = useCallback(() => setStack((now) => (now.length > 1 ? now.slice(0, -1) : now)), []);

  useEffect(() => {
    if (stack.length < 2) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      back();
      return true;
    });
    return () => subscription.remove();
  }, [back, stack.length]);

  return (
    <View style={{ flex: 1, backgroundColor: color.base }}>
      <StatusBar style="light" />
      {route === 'setup' ? (
        <Onboarding
          onDone={() => {
            finishOnboarding();
            refresh();
            setStack(['home']);
          }}
          players={state.players}
          setup={state.setup}
        />
      ) : route === 'design' ? (
        <Design onBack={back} />
      ) : route === 'settings' ? (
        <Settings go={go} onBack={back} players={state.players} refresh={refresh} setup={state.setup} />
      ) : route === 'privacy' || route === 'credits' ? (
        <Reading onBack={back} page={route} />
      ) : (
        <Home go={go} players={state.players} setup={state.setup} />
      )}
    </View>
  );
}
