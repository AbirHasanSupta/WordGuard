import { ReactNode } from 'react';
import { Pressable, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export const C = {
  bg: '#0B0F17',
  card: '#131924',
  cardAlt: '#1A2232',
  line: '#232D3F',
  text: '#F3F6FC',
  mute: '#8D99AE',
  accent: '#3B82F6',
  accentSoft: 'rgba(59,130,246,0.14)',
  ok: '#10B981',
  okSoft: 'rgba(16,185,129,0.14)',
  bad: '#EF4444',
  badSoft: 'rgba(239,68,68,0.14)',
  warn: '#F59E0B',
  warnSoft: 'rgba(245,158,11,0.14)',
};

export { appName } from './apps';

export const Card = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View
    style={[
      {
        backgroundColor: C.card,
        borderColor: C.line,
        borderWidth: 1,
        borderRadius: 14,
        padding: 16,
        marginBottom: 12,
      },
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
  semi,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  semi?: boolean;
  style?: TextStyle;
  numberOfLines?: number;
}) => (
  <Text
    numberOfLines={numberOfLines}
    style={[{ fontSize: size, color, fontWeight: bold ? '700' : semi ? '600' : '400' }, style]}
  >
    {children}
  </Text>
);

export const SectionHeader = ({ title, right }: { title: string; right?: ReactNode }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, marginTop: 4 }}>
    <T size={12} color={C.mute} bold style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>
      {title}
    </T>
    {right}
  </View>
);

export const Row = ({ children, style }: { children: ReactNode; style?: ViewStyle }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>
);

export const Badge = ({
  label,
  tone = 'accent',
  icon,
}: {
  label: string;
  tone?: 'accent' | 'ok' | 'bad' | 'warn' | 'mute';
  icon?: keyof typeof Ionicons.glyphMap;
}) => {
  const palette = {
    accent: { fg: C.accent, bg: C.accentSoft },
    ok: { fg: C.ok, bg: C.okSoft },
    bad: { fg: C.bad, bg: C.badSoft },
    warn: { fg: C.warn, bg: C.warnSoft },
    mute: { fg: C.mute, bg: C.cardAlt },
  }[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        backgroundColor: palette.bg,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
      }}
    >
      {icon ? <Ionicons name={icon} size={12} color={palette.fg} /> : null}
      <Text style={{ color: palette.fg, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
};

export const Btn = ({
  title,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md';
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}) => {
  const bg =
    kind === 'primary'
      ? C.accent
      : kind === 'danger'
      ? C.badSoft
      : kind === 'secondary'
      ? C.cardAlt
      : 'transparent';
  const bd =
    kind === 'primary' ? C.accent : kind === 'danger' ? C.bad : C.line;
  const fg = kind === 'danger' ? C.bad : C.text;
  return (
    <Pressable
      onPress={() => onPress()}
      style={({ pressed }) => [
        {
          backgroundColor: bg,
          borderColor: bd,
          borderWidth: 1,
          borderRadius: 10,
          paddingVertical: size === 'sm' ? 7 : 11,
          paddingHorizontal: size === 'sm' ? 11 : 14,
          flexDirection: 'row',
          gap: 6,
          justifyContent: 'center',
          alignItems: 'center',
          opacity: pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={size === 'sm' ? 14 : 16} color={fg} /> : null}
      <Text style={{ color: fg, fontWeight: '600', fontSize: size === 'sm' ? 13 : 14 }}>{title}</Text>
    </Pressable>
  );
};

export const Chip = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => ({
      flex: 1,
      alignItems: 'center',
      paddingVertical: 9,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: active ? C.accent : C.line,
      backgroundColor: active ? C.accentSoft : C.cardAlt,
      opacity: pressed ? 0.75 : 1,
    })}
  >
    <Text style={{ color: active ? C.accent : C.text, fontWeight: '600', fontSize: 13 }}>{label}</Text>
  </Pressable>
);

export const Tag = ({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => ({
      paddingVertical: 6,
      paddingHorizontal: 12,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: active ? C.accent : C.line,
      backgroundColor: active ? C.accentSoft : C.cardAlt,
      opacity: pressed ? 0.75 : 1,
    })}
  >
    <Text style={{ color: active ? C.accent : C.mute, fontSize: 13, fontWeight: active ? '600' : '500' }}>{label}</Text>
  </Pressable>
);

export const Input = ({
  value,
  onChangeText,
  placeholder,
  icon,
  style,
  ...rest
}: TextInputProps & { icon?: keyof typeof Ionicons.glyphMap; style?: ViewStyle }) => (
  <View
    style={[
      {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: C.cardAlt,
        borderWidth: 1,
        borderColor: C.line,
        borderRadius: 10,
        paddingHorizontal: 12,
        gap: 8,
      },
      style,
    ]}
  >
    {icon ? <Ionicons name={icon} size={16} color={C.mute} /> : null}
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor={C.mute}
      style={{ flex: 1, paddingVertical: 10, color: C.text, fontSize: 14 }}
      {...rest}
    />
    {value && value.length > 0 && onChangeText ? (
      <Pressable onPress={() => onChangeText('')} hitSlop={8}>
        <Ionicons name="close-circle" size={16} color={C.mute} />
      </Pressable>
    ) : null}
  </View>
);

export const ProgressBar = ({ value, max, color = C.accent }: { value: number; max: number; color?: string }) => {
  const pct = max > 0 ? Math.min(100, Math.max(4, Math.round((value / max) * 100))) : 0;
  return (
    <View style={{ height: 6, backgroundColor: C.cardAlt, borderRadius: 999, overflow: 'hidden', marginTop: 6 }}>
      <View style={{ width: `${pct}%`, height: '100%', backgroundColor: color, borderRadius: 999 }} />
    </View>
  );
};

export const EmptyState = ({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  subtitle: string;
  action?: ReactNode;
}) => (
  <Card style={{ alignItems: 'center', paddingVertical: 28 }}>
    <View
      style={{
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: C.cardAlt,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
      }}
    >
      <Ionicons name={icon} size={22} color={C.mute} />
    </View>
    <T size={15} bold>{title}</T>
    <T size={13} color={C.mute} style={{ textAlign: 'center', marginTop: 4, lineHeight: 19 }}>
      {subtitle}
    </T>
    {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
  </Card>
);
