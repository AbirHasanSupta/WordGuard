import { ReactNode, useCallback, useEffect, useRef } from 'react';
import { AppState, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { useWG } from './useWG';
import { useLock } from './LockContext';
import { Badge, Btn, C, Card, T } from './ui';

export default function LockGate({ children }: { children: ReactNode }) {
  const [cfg] = useWG(WG.getSettings, 0);
  const { unlocked, requireUnlock } = useLock();
  const prompted = useRef(false);
  const focusedRef = useRef(false);

  const locked = cfg.lockEnabled && !unlocked;

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') {
        prompted.current = false;
      } else if (state === 'active' && focusedRef.current && locked && !prompted.current) {
        prompted.current = true;
        requireUnlock();
      }
    });
    return () => sub.remove();
  }, [locked, requireUnlock]);

  useFocusEffect(
    useCallback(() => {
      focusedRef.current = true;
      if (locked && !prompted.current && AppState.currentState === 'active') {
        prompted.current = true;
        requireUnlock();
      }
      if (!locked) {
        prompted.current = false;
      }
      return () => {
        focusedRef.current = false;
        prompted.current = false;
      };
    }, [locked, requireUnlock])
  );

  if (!locked) return <>{children}</>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24 }}>
      <Card variant="elevated" style={{ alignItems: 'center', paddingVertical: 32, paddingHorizontal: 24, gap: 12 }}>
        <View
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            backgroundColor: C.accentSoft,
            borderWidth: 1,
            borderColor: C.accentBorder,
            alignItems: 'center',
            justifyContent: 'center',
            marginBottom: 4,
          }}
        >
          <View
            style={{
              width: 52,
              height: 52,
              borderRadius: 26,
              backgroundColor: C.card,
              borderWidth: 1,
              borderColor: C.accentBorder,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="shield-half" size={24} color={C.accent} />
          </View>
        </View>

        <Badge icon="lock-closed" label="Protected Vault" tone="accent" />
        <T size={20} bold style={{ marginTop: 2 }}>Authentication Required</T>
        <T size={13} color={C.mute} style={{ textAlign: 'center', lineHeight: 19 }}>
          Rules, per-app controls, and protection settings are locked to prevent accidental or unauthorized changes.
        </T>

        <Btn
          style={{ marginTop: 8, width: '100%' }}
          icon={cfg.lockBiometric ? 'finger-print' : 'key-outline'}
          title={cfg.lockBiometric ? 'Unlock with Biometrics / PIN' : 'Unlock with PIN'}
          onPress={() => requireUnlock()}
        />
      </Card>
    </View>
  );
}
