import { registerRootComponent } from 'expo';
import { AppRegistry } from 'react-native';

import App from './App';
import { LockScreen } from './src/LockScreen';

registerRootComponent(App);

// Shown by LockActivity in modules/music-session.
AppRegistry.registerComponent('LockScreen', () => LockScreen);
