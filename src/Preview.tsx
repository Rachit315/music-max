import { StyleSheet, useWindowDimensions, View } from 'react-native';

import type { Look, Mode } from './look';
import { AlbumMode } from './modes/AlbumMode';
import { CassetteMode } from './modes/CassetteMode';
import { DiscMode } from './modes/DiscMode';
import type { Music } from './useMusic';

const screens = { album: AlbumMode, disc: DiscMode, cassette: CassetteMode };
const ignore = () => {};

type Props = { music: Music; look: Look; mode?: Mode; width: number };

/** The real player at a smaller size, not a picture of it, so every option shows at once. */
export function Preview({ music, look, mode = look.mode as Mode, width }: Props) {
  const screen = useWindowDimensions();
  const scale = width / screen.width;
  const Screen = screens[mode] ?? AlbumMode;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
      style={[styles.phone, { width: width + 12, height: screen.height * scale + 12, borderRadius: 50 * scale + 6 }]}>
      <View style={[styles.glass, { width, height: screen.height * scale, borderRadius: 50 * scale }]}>
        <View
          style={{
            width: screen.width,
            height: screen.height,
            transform: [{ scale }],
            transformOrigin: 'top left',
          }}>
          <Screen
            height={screen.height}
            key={mode}
            look={look}
            music={music}
            openSheet={ignore}
            preview
            width={screen.width}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  phone: { padding: 6, backgroundColor: '#000', borderWidth: 1, borderColor: '#3a3843' },
  glass: { overflow: 'hidden', backgroundColor: '#000' },
});
