import { ReactNode, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleProp,
  Text,
  TextInput,
  TextInputProps,
  TextStyle,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export const C = {
  bg: '#07090E',
  card: '#0E131D',
  cardAlt: '#151C2A',
  surface3: '#1C2537',
  line: 'rgba(255,255,255,0.075)',
  lineStrong: 'rgba(255,255,255,0.14)',
  highlight: 'rgba(255,255,255,0.04)',
  text: '#F5F7FA',
  textSecondary: '#B2BDD0',
  mute: '#7B889E',
  dim: '#4B5568',
  accent: '#4F8BFF',
  accentSoft: 'rgba(79,139,255,0.15)',
  accentBorder: 'rgba(79,139,255,0.36)',
  violet: '#9D7BFF',
  violetSoft: 'rgba(157,123,255,0.15)',
  ok: '#22C58B',
  okSoft: 'rgba(34,197,139,0.14)',
  okBorder: 'rgba(34,197,139,0.32)',
  bad: '#F45B69',
  badSoft: 'rgba(244,91,105,0.14)',
  badBorder: 'rgba(244,91,105,0.32)',
  warn: '#F5A524',
  warnSoft: 'rgba(245,165,36,0.14)',
  warnBorder: 'rgba(245,165,36,0.32)',
};

export { appName } from './apps';

export const ScalePressable = ({
  children,
  onPress,
  onLongPress,
  disabled,
  style,
  scaleTo = 0.975,
  hitSlop,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  hitSlop?: number;
}) => {
  const scale = useRef(new Animated.Value(1)).current;

  const animate = (toValue: number) => {
    Animated.spring(scale, {
      toValue,
      useNativeDriver: true,
      speed: 38,
      bounciness: 4,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale }] }, style]}>
      <Pressable
        disabled={disabled}
        onPress={onPress}
        onLongPress={onLongPress}
        hitSlop={hitSlop}
        onPressIn={() => !disabled && animate(scaleTo)}
        onPressOut={() => animate(1)}
        style={({ pressed }) => ({ opacity: disabled ? 0.5 : pressed ? 0.92 : 1 })}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
};

export const Card = ({
  children,
  style,
  variant = 'default',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  variant?: 'default' | 'elevated' | 'subtle';
}) => {
  const bg =
    variant === 'elevated' ? C.cardAlt : variant === 'subtle' ? 'rgba(14,19,29,0.65)' : C.card;
  const borderColor = variant === 'elevated' ? C.lineStrong : C.line;

  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderColor,
          borderWidth: 1,
          borderRadius: 18,
          padding: 16,
          marginBottom: 12,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
};

export const T = ({
  children,
  size = 14,
  color = C.text,
  bold,
  semi,
  tabular,
  style,
  numberOfLines,
}: {
  children: ReactNode;
  size?: number;
  color?: string;
  bold?: boolean;
  semi?: boolean;
  tabular?: boolean;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
}) => (
  <Text
    numberOfLines={numberOfLines}
    style={[
      {
        fontSize: size,
        color,
        fontWeight: bold ? '700' : semi ? '600' : '400',
        letterSpacing: bold && size >= 18 ? -0.3 : 0,
        fontVariant: tabular ? ['tabular-nums'] : undefined,
      },
      style,
    ]}
  >
    {children}
  </Text>
);

export const SectionHeader = ({
  title,
  subtitle,
  right,
  style,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => (
  <View
    style={[
      {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
        marginTop: 6,
        paddingHorizontal: 2,
      },
      style,
    ]}
  >
    <View style={{ flex: 1, paddingRight: 8 }}>
      <T size={11} color={C.mute} bold style={{ textTransform: 'uppercase', letterSpacing: 1 }}>
        {title}
      </T>
      {subtitle ? (
        <T size={12} color={C.dim} style={{ marginTop: 2 }}>
          {subtitle}
        </T>
      ) : null}
    </View>
    {right}
  </View>
);

export const Row = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 8 }, style]}>{children}</View>
);

export type Tone = 'accent' | 'ok' | 'bad' | 'warn' | 'mute' | 'violet';

const toneMap: Record<Tone, { fg: string; bg: string; bd: string }> = {
  accent: { fg: C.accent, bg: C.accentSoft, bd: C.accentBorder },
  ok: { fg: C.ok, bg: C.okSoft, bd: C.okBorder },
  bad: { fg: C.bad, bg: C.badSoft, bd: C.badBorder },
  warn: { fg: C.warn, bg: C.warnSoft, bd: C.warnBorder },
  violet: { fg: C.violet, bg: C.violetSoft, bd: 'rgba(157,123,255,0.34)' },
  mute: { fg: C.textSecondary, bg: C.surface3, bd: C.line },
};

export const Badge = ({
  label,
  tone = 'accent',
  icon,
  dot,
}: {
  label: string;
  tone?: Tone;
  icon?: keyof typeof Ionicons.glyphMap;
  dot?: boolean;
}) => {
  const palette = toneMap[tone];
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: palette.bg,
        borderColor: palette.bd,
        borderWidth: 1,
        paddingHorizontal: 9,
        paddingVertical: 4,
        borderRadius: 999,
      }}
    >
      {dot ? (
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: palette.fg }} />
      ) : icon ? (
        <Ionicons name={icon} size={12} color={palette.fg} />
      ) : null}
      <Text style={{ color: palette.fg, fontSize: 11, fontWeight: '600' }}>{label}</Text>
    </View>
  );
};

export const IconCircle = ({
  icon,
  tone = 'accent',
  size = 40,
  iconSize = 18,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tone?: Tone;
  size?: number;
  iconSize?: number;
}) => {
  const palette = toneMap[tone];
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.34,
        backgroundColor: palette.bg,
        borderWidth: 1,
        borderColor: palette.bd,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Ionicons name={icon} size={iconSize} color={palette.fg} />
    </View>
  );
};

export const Btn = ({
  title,
  onPress,
  kind = 'primary',
  size = 'md',
  icon,
  disabled,
  style,
}: {
  title: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'ok';
  size?: 'xs' | 'sm' | 'md';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) => {
  const bg =
    kind === 'primary'
      ? C.accent
      : kind === 'ok'
      ? C.okSoft
      : kind === 'danger'
      ? C.badSoft
      : kind === 'secondary'
      ? C.cardAlt
      : 'transparent';
  const bd =
    kind === 'primary'
      ? C.accent
      : kind === 'ok'
      ? C.okBorder
      : kind === 'danger'
      ? C.badBorder
      : kind === 'secondary'
      ? C.lineStrong
      : C.line;
  const fg =
    kind === 'primary'
      ? '#FFFFFF'
      : kind === 'ok'
      ? C.ok
      : kind === 'danger'
      ? C.bad
      : C.text;

  const py = size === 'xs' ? 6 : size === 'sm' ? 8 : 12;
  const px = size === 'xs' ? 10 : size === 'sm' ? 10 : 16;
  const fontSize = size === 'xs' ? 12 : size === 'sm' ? 13 : 14;
  const iconSz = size === 'xs' ? 13 : size === 'sm' ? 15 : 17;

  return (
    <ScalePressable onPress={onPress} disabled={disabled} style={style}>
      <View
        style={{
          backgroundColor: bg,
          borderColor: bd,
          borderWidth: 1,
          borderRadius: size === 'xs' ? 10 : 12,
          paddingVertical: py,
          paddingHorizontal: px,
          flexDirection: 'row',
          gap: 6,
          justifyContent: 'center',
          alignItems: 'center',
        }}
      >
        {icon ? <Ionicons name={icon} size={iconSz} color={fg} /> : null}
        <Text style={{ color: fg, fontWeight: '600', fontSize, flexShrink: 1 }}>{title}</Text>
      </View>
    </ScalePressable>
  );
};

export const ToggleSwitch = ({
  value,
  onValueChange,
  tone = 'accent',
  disabled,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  tone?: 'accent' | 'ok' | 'warn';
  disabled?: boolean;
}) => {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: value ? 1 : 0,
      duration: 180,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [value, anim]);

  const activeColor = tone === 'ok' ? C.ok : tone === 'warn' ? C.warn : C.accent;
  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [2, 22] });

  return (
    <Pressable
      disabled={disabled}
      onPress={() => onValueChange(!value)}
      hitSlop={8}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled }}
      style={{
        width: 46,
        height: 26,
        borderRadius: 999,
        backgroundColor: C.surface3,
        borderWidth: 1,
        borderColor: value ? activeColor : C.lineStrong,
        justifyContent: 'center',
        overflow: 'hidden',
        opacity: disabled ? 0.45 : 1,
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          inset: 0,
          backgroundColor: activeColor,
          opacity: anim,
        }}
      />
      <Animated.View
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          backgroundColor: '#FFFFFF',
          transform: [{ translateX }],
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.28,
          shadowRadius: 2,
          elevation: 2,
        }}
      />
    </Pressable>
  );
};

export const Chip = ({
  label,
  active,
  onPress,
  icon,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) => (
  <ScalePressable onPress={onPress} style={{ flex: 1 }}>
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingVertical: 10,
        paddingHorizontal: 8,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: active ? C.accentBorder : C.line,
        backgroundColor: active ? C.accentSoft : C.cardAlt,
      }}
    >
      {icon ? <Ionicons name={icon} size={14} color={active ? C.accent : C.mute} /> : null}
      <Text style={{ color: active ? C.accent : C.textSecondary, fontWeight: '600', fontSize: 12.5 }}>
        {label}
      </Text>
    </View>
  </ScalePressable>
);

export const SegmentedControl = <T extends string>({
  options,
  value,
  onChange,
  equalWidth = true,
}: {
  options: { label: string; hint?: string; value: T; icon?: keyof typeof Ionicons.glyphMap }[];
  value: T;
  onChange: (v: T) => void;
  equalWidth?: boolean;
}) => (
  <View
    style={{
      flexDirection: 'row',
      backgroundColor: C.bg,
      borderRadius: 13,
      padding: 3,
      borderWidth: 1,
      borderColor: C.line,
      gap: 3,
    }}
  >
    {options.map((opt) => {
      const active = opt.value === value;
      return (
        <Pressable
          key={opt.value}
          onPress={() => onChange(opt.value)}
          style={{
            ...(equalWidth ? { flex: 1 } : { flexGrow: 1, flexShrink: 1 }),
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 5,
            paddingVertical: opt.hint ? 6 : 8,
            paddingHorizontal: equalWidth ? 6 : 8,
            borderRadius: 10,
            backgroundColor: active ? C.cardAlt : 'transparent',
            borderWidth: 1,
            borderColor: active ? C.lineStrong : 'transparent',
            overflow: 'hidden',
          }}
        >
          {opt.icon ? (
            <Ionicons name={opt.icon} size={14} color={active ? C.accent : C.mute} />
          ) : null}
          {opt.hint ? (
            <View style={{ alignItems: 'center', flexShrink: 1 }}>
              <Text
                numberOfLines={1}
                ellipsizeMode="tail"
                style={{
                  color: active ? C.text : C.mute,
                  fontSize: 12.5,
                  fontWeight: active ? '600' : '500',
                }}
              >
                {opt.label}
              </Text>
              <Text
                numberOfLines={1}
                style={{
                  color: active ? C.accent : C.dim,
                  fontSize: 10.5,
                  fontWeight: '600',
                  marginTop: 1,
                }}
              >
                {opt.hint}
              </Text>
            </View>
          ) : (
            <Text
              numberOfLines={1}
              ellipsizeMode="tail"
              style={{
                flexShrink: 1,
                color: active ? C.text : C.mute,
                fontSize: 12.5,
                fontWeight: active ? '600' : '500',
              }}
            >
              {opt.label}
            </Text>
          )}
        </Pressable>
      );
    })}
  </View>
);

export const Tag = ({
  label,
  active,
  onPress,
  icon,
  count,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  count?: number;
}) => (
  <ScalePressable onPress={onPress}>
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingVertical: 7,
        paddingHorizontal: 12,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: active ? C.accentBorder : C.line,
        backgroundColor: active ? C.accentSoft : C.cardAlt,
      }}
    >
      {icon ? <Ionicons name={icon} size={13} color={active ? C.accent : C.mute} /> : null}
      <Text style={{ color: active ? C.accent : C.textSecondary, fontSize: 12.5, fontWeight: active ? '600' : '500' }}>
        {label}
      </Text>
      {count !== undefined ? (
        <Text style={{ color: active ? C.accent : C.mute, fontSize: 11, fontWeight: '600' }}>
          {count}
        </Text>
      ) : null}
    </View>
  </ScalePressable>
);

export const Input = ({
  value,
  onChangeText,
  placeholder,
  icon,
  right,
  style,
  ...rest
}: TextInputProps & {
  icon?: keyof typeof Ionicons.glyphMap;
  right?: ReactNode;
  style?: StyleProp<ViewStyle>;
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: C.cardAlt,
          borderWidth: 1,
          borderColor: focused ? C.accentBorder : C.line,
          borderRadius: 12,
          paddingHorizontal: 12,
          gap: 8,
        },
        style,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={focused ? C.accent : C.mute} /> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.dim}
        selectionColor={C.accent}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={{ flex: 1, paddingVertical: 11, color: C.text, fontSize: 14 }}
        {...rest}
      />
      {value && value.length > 0 && onChangeText ? (
        <Pressable onPress={() => onChangeText('')} hitSlop={8}>
          <Ionicons name="close-circle" size={16} color={C.mute} />
        </Pressable>
      ) : null}
      {right}
    </View>
  );
};

export const ProgressBar = ({ value, max, color = C.accent }: { value: number; max: number; color?: string }) => {
  const pct = max > 0 ? Math.min(100, Math.max(4, Math.round((value / max) * 100))) : 0;
  return (
    <View style={{ height: 6, backgroundColor: C.surface3, borderRadius: 999, overflow: 'hidden', marginTop: 6 }}>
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
  <Card style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 20 }}>
    <View
      style={{
        width: 52,
        height: 52,
        borderRadius: 18,
        backgroundColor: C.cardAlt,
        borderWidth: 1,
        borderColor: C.line,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
      }}
    >
      <Ionicons name={icon} size={24} color={C.mute} />
    </View>
    <T size={15} bold>{title}</T>
    <T size={13} color={C.mute} style={{ textAlign: 'center', marginTop: 5, lineHeight: 19 }}>
      {subtitle}
    </T>
    {action ? <View style={{ marginTop: 16 }}>{action}</View> : null}
  </Card>
);

export const BottomSheet = ({
  visible,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) => {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <Pressable
          onPress={onClose}
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(3,5,10,0.74)',
          }}
        />
        <View
          style={{
            backgroundColor: C.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            borderTopWidth: 1,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: C.lineStrong,
            maxHeight: '88%',
            paddingBottom: Math.max(16, insets.bottom + 8),
          }}
        >
          <View style={{ alignItems: 'center', paddingTop: 10, paddingBottom: 4 }}>
            <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: C.lineStrong }} />
          </View>
          <Row
            style={{
              justifyContent: 'space-between',
              paddingHorizontal: 20,
              paddingVertical: 10,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
            }}
          >
            <View style={{ flex: 1, paddingRight: 12 }}>
              <T size={17} bold>{title}</T>
              {subtitle ? (
                <T size={12} color={C.mute} style={{ marginTop: 2 }}>{subtitle}</T>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={{
                width: 32,
                height: 32,
                borderRadius: 16,
                backgroundColor: C.cardAlt,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="close" size={18} color={C.textSecondary} />
            </Pressable>
          </Row>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ padding: 20, paddingBottom: footer ? 12 : 20 }}
          >
            {children}
          </ScrollView>

          {footer ? (
            <View
              style={{
                paddingHorizontal: 20,
                paddingTop: 12,
                borderTopWidth: 1,
                borderTopColor: C.line,
              }}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export const ConfirmModal = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  icon = 'alert-circle-outline',
  onConfirm,
  onCancel,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'accent' | 'warn';
  icon?: keyof typeof Ionicons.glyphMap;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onCancel}>
    <View
      style={{
        flex: 1,
        backgroundColor: 'rgba(3,5,10,0.78)',
        justifyContent: 'center',
        padding: 24,
      }}
    >
      <Pressable onPress={onCancel} style={{ position: 'absolute', inset: 0 }} />
      <Card variant="elevated" style={{ padding: 20, marginBottom: 0 }}>
        <View style={{ alignItems: 'center', marginBottom: 14 }}>
          <IconCircle
            icon={icon}
            tone={tone === 'danger' ? 'bad' : tone}
            size={48}
            iconSize={22}
          />
        </View>
        <T size={17} bold style={{ textAlign: 'center' }}>{title}</T>
        <T size={13} color={C.mute} style={{ textAlign: 'center', marginTop: 6, lineHeight: 19 }}>
          {message}
        </T>
        <Row style={{ marginTop: 18, gap: 10 }}>
          <Btn style={{ flex: 1 }} kind="secondary" title={cancelLabel} onPress={onCancel} />
          <Btn
            style={{ flex: 1 }}
            kind={tone === 'danger' ? 'danger' : 'primary'}
            title={confirmLabel}
            onPress={onConfirm}
          />
        </Row>
      </Card>
    </View>
  </Modal>
);
