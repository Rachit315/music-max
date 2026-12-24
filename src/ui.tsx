import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, Switch, Text, View, type ViewStyle } from 'react-native';

import { GlyphView, type GlyphName } from '../modules/music-session';
import { tick } from './look';
import { Press } from './Press';

export const color = {
  base: '#0c0b11',
  card: '#1a1922',
  raised: '#282633',
  line: '#2a2834',
  ink: '#ffffff',
  soft: '#aeabbb',
  faint: '#837f92',
  good: '#5fd99a',
  warn: '#ffb35c',
};

const BARS = [
  [-0.26, -0.225, 0.225],
  [-0.13, -0.16, 0.085],
  [0, -0.055, 0.175],
  [0.13, -0.16, 0.085],
  [0.26, -0.225, 0.225],
];

/** The M, drawn from the same numbers as brand/logo.py. */
export function Logo({ size, tint = color.ink }: { size: number; tint?: string }) {
  const unit = size / 0.62;
  return (
    <View accessibilityLabel="Music Max" style={{ width: size, height: size * 0.75 }}>
      {BARS.map(([x, top, bottom]) => (
        <View
          key={x}
          style={{
            position: 'absolute',
            left: size / 2 + (x - 0.049) * unit,
            top: size * 0.375 + top * unit,
            width: 0.098 * unit,
            height: (bottom - top) * unit,
            borderRadius: 0.049 * unit,
            backgroundColor: tint,
          }}
        />
      ))}
    </View>
  );
}

type ButtonProps = { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle> };

export function Button({ label, onPress, quiet, disabled, style }: ButtonProps) {
  return (
    <View style={style}>
      <Press disabled={disabled} label={label} onPress={onPress} scale={0.97}>
        <View style={[styles.button, quiet && styles.buttonQuiet]}>
          <Text numberOfLines={1} style={[styles.buttonText, quiet && styles.buttonTextQuiet]}>
            {label}
          </Text>
        </View>
      </Press>
    </View>
  );
}

export function IconButton({ name, label, onPress }: { name: GlyphName; label: string; onPress: () => void }) {
  return (
    <Press label={label} onPress={onPress} style={styles.icon}>
      <GlyphView name={name} style={styles.glyph} tint={color.ink} />
    </Press>
  );
}

export function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <View style={styles.header}>
      <IconButton label="Back" name="back" onPress={onBack} />
      <Text accessibilityRole="header" style={styles.headerText}>
        {title}
      </Text>
    </View>
  );
}

export function Section({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      {title ? <Text style={styles.sectionTitle}>{title}</Text> : null}
      <View style={styles.card}>{children}</View>
    </View>
  );
}

type RowProps = { title: string; detail?: string; last?: boolean };

export function Toggle({ title, detail, last, on, disabled, onChange }: RowProps & {
  on: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <View style={[styles.row, last && styles.rowLast, disabled && styles.rowOff]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      <Switch
        accessibilityLabel={title}
        disabled={disabled}
        onValueChange={(next) => {
          tick();
          onChange(next);
        }}
        thumbColor="#ffffff"
        trackColor={{ false: '#474454', true: '#8b5cf6' }}
        value={on}
      />
    </View>
  );
}

export function LinkRow({ title, detail, last, value, valueColor, onPress }: RowProps & {
  value?: string;
  valueColor?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, last && styles.rowLast, pressed && styles.pressed]}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {detail ? <Text style={styles.rowDetail}>{detail}</Text> : null}
      </View>
      {value ? <Text style={[styles.rowValue, valueColor ? { color: valueColor } : null]}>{value}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 54,
    paddingHorizontal: 22,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  buttonQuiet: { backgroundColor: color.raised },
  buttonText: { color: '#0c0b11', fontSize: 16, fontWeight: '700' },
  buttonTextQuiet: { color: '#fff' },
  icon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  glyph: { width: 24, height: 24 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingLeft: 8, height: 56 },
  headerText: { color: color.ink, fontSize: 22, fontWeight: '700' },
  section: { gap: 10 },
  sectionTitle: { color: color.soft, fontSize: 14, fontWeight: '600', marginLeft: 4 },
  card: { borderRadius: 20, paddingHorizontal: 18, backgroundColor: color.card },
  row: {
    minHeight: 62,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderBottomWidth: 1,
    borderBottomColor: color.line,
  },
  rowLast: { borderBottomWidth: 0 },
  rowOff: { opacity: 0.5 },
  rowText: { flex: 1, gap: 3 },
  rowTitle: { color: color.ink, fontSize: 16, fontWeight: '500' },
  rowDetail: { color: color.soft, fontSize: 13.5, lineHeight: 19 },
  rowValue: { color: color.soft, fontSize: 14.5, fontWeight: '600' },
  pressed: { opacity: 0.6 },
});
