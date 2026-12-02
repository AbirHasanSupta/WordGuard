import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C, Tone } from './ui';

type ToastData = {
  message: string;
  tone: Tone;
  icon: keyof typeof Ionicons.glyphMap;
};

type ToastCtxValue = {
  showToast: (message: string, tone?: 'ok' | 'warn' | 'bad' | 'accent') => void;
};

const ToastCtx = createContext<ToastCtxValue>({ showToast: () => {} });

export const useToast = () => useContext(ToastCtx);

const iconByTone: Record<'ok' | 'warn' | 'bad' | 'accent', keyof typeof Ionicons.glyphMap> = {
  ok: 'checkmark-circle',
  warn: 'alert-circle',
  bad: 'close-circle',
  accent: 'information-circle',
};

const colorByTone: Record<'ok' | 'warn' | 'bad' | 'accent', string> = {
  ok: C.ok,
  warn: C.warn,
  bad: C.bad,
  accent: C.accent,
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastData | null>(null);
  const anim = useRef(new Animated.Value(0)).current;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  const showToast = useCallback(
    (message: string, tone: 'ok' | 'warn' | 'bad' | 'accent' = 'ok') => {
      if (timer.current) clearTimeout(timer.current);
      setToast({ message, tone, icon: iconByTone[tone] });
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        useNativeDriver: true,
        speed: 22,
        bounciness: 6,
      }).start();
      timer.current = setTimeout(() => {
        Animated.timing(anim, {
          toValue: 0,
          duration: 180,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) setToast(null);
        });
      }, 2400);
    },
    [anim]
  );

  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [-18, 0] });

  return (
    <ToastCtx.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: Math.max(14, insets.top + 8),
            left: 16,
            right: 16,
            alignItems: 'center',
            zIndex: 9999,
          }}
        >
          <Animated.View
            style={{
              opacity: anim,
              transform: [{ translateY }],
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
              backgroundColor: C.cardAlt,
              borderWidth: 1,
              borderColor: C.lineStrong,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 10,
              maxWidth: '100%',
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 6 },
              shadowOpacity: 0.38,
              shadowRadius: 12,
              elevation: 8,
            }}
          >
            <Ionicons
              name={toast.icon}
              size={17}
              color={colorByTone[toast.tone as 'ok' | 'warn' | 'bad' | 'accent'] ?? C.ok}
            />
            <Text numberOfLines={2} style={{ color: C.text, fontSize: 13, fontWeight: '600', flexShrink: 1 }}>
              {toast.message}
            </Text>
          </Animated.View>
        </View>
      ) : null}
    </ToastCtx.Provider>
  );
}
