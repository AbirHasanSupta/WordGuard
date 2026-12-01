import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Modal, Pressable, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { Btn, C, Card, Input, Row, T } from './ui';

type PinMode = 'verify' | 'setup' | null;

type LockCtxValue = {
  unlocked: boolean;
  requireUnlock: (onSuccess?: () => void) => void;
  openPinSetup: (onSuccess?: () => void) => void;
  lockNow: () => void;
};

const LockCtx = createContext<LockCtxValue>({
  unlocked: false,
  requireUnlock: (fn) => fn?.(),
  openPinSetup: () => {},
  lockNow: () => {},
});

export const useLock = () => useContext(LockCtx);

export function LockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [mode, setMode] = useState<PinMode>(null);
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [err, setErr] = useState('');
  const pendingCb = useRef<(() => void) | undefined>(undefined);
  const authenticating = useRef(false);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background' && !authenticating.current) {
        setUnlocked(false);
        setMode(null);
        setPin('');
        setFirstPin('');
        setErr('');
      }
    });
    return () => sub.remove();
  }, []);

  const closeModal = () => {
    setMode(null);
    setPin('');
    setFirstPin('');
    setErr('');
    pendingCb.current = undefined;
  };

  const completeSuccess = () => {
    const cb = pendingCb.current;
    setUnlocked(true);
    setMode(null);
    setPin('');
    setFirstPin('');
    setErr('');
    pendingCb.current = undefined;
    cb?.();
  };

  const openPinSetup = useCallback((onSuccess?: () => void) => {
    pendingCb.current = onSuccess;
    setFirstPin('');
    setPin('');
    setErr('');
    setMode('setup');
  }, []);

  const requireUnlock = useCallback(
    async (onSuccess?: () => void) => {
      const cfg = WG.getSettings();
      if (!cfg.lockEnabled || unlocked) {
        onSuccess?.();
        return;
      }

      if (cfg.lockBiometric) {
        authenticating.current = true;
        try {
          const hasHw = await LocalAuthentication.hasHardwareAsync();
          const enrolled = hasHw && (await LocalAuthentication.isEnrolledAsync());
          if (enrolled) {
            const res = await LocalAuthentication.authenticateAsync({
              promptMessage: 'Unlock WordGuard',
              cancelLabel: cfg.hasPin ? 'Use PIN' : 'Cancel',
              disableDeviceFallback: cfg.hasPin,
            });
            if (res.success) {
              setUnlocked(true);
              onSuccess?.();
              return;
            }
          }
        } catch {
        } finally {
          authenticating.current = false;
        }
      }

      if (cfg.hasPin) {
        pendingCb.current = onSuccess;
        setPin('');
        setErr('');
        setMode('verify');
      }
    },
    [unlocked]
  );

  const submitPin = () => {
    const clean = pin.trim();
    if (clean.length < 4) {
      setErr('Enter at least 4 digits');
      return;
    }
    if (mode === 'verify') {
      if (WG.verifyPin(clean)) {
        completeSuccess();
      } else {
        setErr('Incorrect PIN');
        setPin('');
      }
      return;
    }
    if (mode === 'setup') {
      if (!firstPin) {
        setFirstPin(clean);
        setPin('');
        setErr('');
      } else if (clean !== firstPin) {
        setErr('PINs do not match, try again');
        setFirstPin('');
        setPin('');
      } else {
        WG.setPin(clean);
        completeSuccess();
      }
    }
  };

  return (
    <LockCtx.Provider value={{ unlocked, requireUnlock, openPinSetup, lockNow: () => setUnlocked(false) }}>
      {children}
      <Modal visible={mode !== null} transparent animationType="fade" onRequestClose={closeModal}>
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.72)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <Card style={{ padding: 20 }}>
            <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
              <Row>
                <Ionicons name="lock-closed" size={18} color={C.accent} />
                <T size={16} bold>
                  {mode === 'verify'
                    ? 'Enter PIN'
                    : firstPin
                    ? 'Confirm PIN'
                    : 'Set 4+ digit PIN'}
                </T>
              </Row>
              <Pressable onPress={closeModal} hitSlop={10}>
                <Ionicons name="close" size={20} color={C.mute} />
              </Pressable>
            </Row>

            <Input
              value={pin}
              onChangeText={(t) => {
                setPin(t.replace(/[^0-9]/g, ''));
                setErr('');
              }}
              placeholder="••••"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={8}
              autoFocus
              onSubmitEditing={submitPin}
            />
            {err ? <T size={12} color={C.bad} style={{ marginTop: 6 }}>{err}</T> : null}

            <Row style={{ marginTop: 14 }}>
              <Btn style={{ flex: 1 }} kind="secondary" title="Cancel" onPress={closeModal} />
              <Btn
                style={{ flex: 1, opacity: pin.trim().length >= 4 ? 1 : 0.45 }}
                title={mode === 'setup' && !firstPin ? 'Next' : 'Confirm'}
                onPress={submitPin}
              />
            </Row>
          </Card>
        </View>
      </Modal>
    </LockCtx.Provider>
  );
}
