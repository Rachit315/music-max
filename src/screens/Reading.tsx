import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { color, Header } from '../ui';
import { credits, privacy } from './words';

/** Privacy and credits: plain pages of text that work without a connection. */
export function Reading({ page, onBack }: { page: 'privacy' | 'credits'; onBack: () => void }) {
  const { title, parts } = page === 'privacy' ? privacy : credits;
  return (
    <View style={styles.screen}>
      <Header onBack={onBack} title={title} />
      <ScrollView contentContainerStyle={styles.content}>
        {parts.map(({ heading, body }) => (
          <View key={heading} style={styles.part}>
            <Text accessibilityRole="header" style={styles.heading}>
              {heading}
            </Text>
            <Text selectable style={styles.body}>
              {body}
            </Text>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 42, backgroundColor: color.base },
  content: { padding: 22, paddingBottom: 60, gap: 24 },
  part: { gap: 6 },
  heading: { color: color.ink, fontSize: 17, fontWeight: '700' },
  body: { color: '#c9c6d4', fontSize: 15, lineHeight: 23 },
});
