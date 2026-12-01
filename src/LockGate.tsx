import { ReactNode, useCallback, useRef } from 'react';
import { View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { useWG } from './useWG';
import { useLock } from './LockContext';
import { Btn, C, Card, T } from './ui';

export default function LockGate({ children }: { children: ReactNode }) {
  const [cfg] = useWG(WG.getSettings, 0);
  const { unlocked, requireUnlock } = useLock();
  const prompted = useRef(false);

  const lockEnabled = WG.getSettings().lockEnabled;
  const locked = lockEnabled && !unlocked;

  useFocusEffect(
    useCallback(() => {
      if (locked && !prompted.current) {
        prompted.current = true;
        requireUnlock();
      }
      if (!locked) {
        prompted.current = false;
      }
      return () => {
        prompted.current = false;
      };
    }, [locked, requireUnlock])
  );

  if (!locked) return <>{children}</>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: 24 }}>
      <Card style={{ alignItems: 'center', paddingVertical: 28, gap: 10 }}>
        <View
          style={{
            width: 52,
            height: 52,
            borderRadius: 26,
            backgroundColor: C.accentSoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="lock-closed" size={24} color={C.accent} />
        </View>
        <T size={17} bold>Protected</T>
        <T size={13} color={C.mute} style={{ textAlign: 'center' }}>
          Unlock to view or edit rules and settings.
        </T>
        <Btn style={{ marginTop: 6, minWidth: 160 }} icon="key-outline" title="Unlock" onPress={() => requireUnlock()} />
      </Card>
    </View>
  );
}
