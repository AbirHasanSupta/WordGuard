import { ReactNode } from 'react';
import { Pressable, Text, TextStyle, View, ViewStyle } from 'react-native';

export const C = {
  bg: '#0e1116',
  card: '#171b22',
  line: '#272d38',
  text: '#eef1f6',
  mute: '#8a93a4',
  accent: '#3b82f6',
  ok: '#34d399',
  bad: '#f87171',
  warn: '#fbbf24',
};

export { appName } from './apps';

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View
    style={[
      { backgroundColor: C.card, borderColor: C.line, borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 12 },
      style,
    ]}
  >
    {children}
  </View>
);

export const T = ({
  children,
  size = 14,
  color = C.text,
  bold,
  style,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  style?: TextStyle;
}) => <Text style={[{ fontSize: size, color, fontWeight: bold ? '700' : '400' }, style]}>{children}</Text>;

export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>
);

export const Btn = ({
  title,
  onPress,
  kind = 'primary',
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  style?: ViewStyle;
}) => {
  const bg = kind === 'primary' ? C.accent : kind === 'danger' ? C.bad : 'transparent';
  const bd = kind === 'ghost' ? C.line : bg;
  return (
    <Pressable
      onPress={() => onPress()}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor: bd,
          borderWidth: 1,
          borderRadius: 10,
          paddingVertical: 11,
          paddingHorizontal: 14,
          alignItems: 'center',
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}
    >
      <Text style={{ color: C.text, fontWeight: '600' }}>{title}</Text>
    </Pressable>
  );
};

export const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={{
      flex: 1,
      alignItems: 'center',
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: active ? C.accent : C.line,
      backgroundColor: active ? C.accent : 'transparent',
    }}
  >
    <Text style={{ color: C.text, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);

export const Tag = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={{
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: active ? C.accent : C.line,
      backgroundColor: active ? C.accent : 'transparent',
    }}
  >
    <Text style={{ color: C.text, fontSize: 13 }}>{label}</Text>
  </Pressable>
);
