import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as LocalAuthentication from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { useToast } from './ToastContext';
import { Btn, C, IconCircle, Row, ScalePressable, T } from './ui';

type PinMode = 'verify' | 'setup' | null;

type LockCtxValue = {
  unlocked: boolean;
  lockEnabled: boolean;
  refreshLock: () => void;
  requireUnlock: (onSuccess?: () => void) => void;
  openPinSetup: (onSuccess?: () => void) => void;
  lockNow: () => void;
};

const LockCtx = createContext<LockCtxValue>({
  unlocked: false,
  lockEnabled: false,
  refreshLock: () => {},
  requireUnlock: (fn) => fn?.(),
  openPinSetup: () => {},
  lockNow: () => {},
});

export const useLock = () => useContext(LockCtx);

const KEYS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['bio', '0', 'del'],
] as const;

export function LockProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [unlocked, setUnlocked] = useState(false);
  const [lockEnabled, setLockEnabled] = useState(() => WG.getSettings().lockEnabled);
  const [mode, setMode] = useState<PinMode>(null);
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [err, setErr] = useState('');
  const [bioAvailable, setBioAvailable] = useState(false);
  const pendingCb = useRef<(() => void) | undefined>(undefined);
  const authenticating = useRef(false);
  const inflightRef = useRef<Promise<{ ok: boolean; error?: string }> | null>(null);
  const unlockedRef = useRef(unlocked);
  const modeRef = useRef<PinMode>(mode);
  const shake = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    unlockedRef.current = unlocked;
  }, [unlocked]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const checkBio = useCallback(async (): Promise<boolean> => {
    try {
      const hasHw = await LocalAuthentication.hasHardwareAsync();
      const enrolled = hasHw && (await LocalAuthentication.isEnrolledAsync());
      setBioAvailable(enrolled);
      return enrolled;
    } catch {
      setBioAvailable(false);
      return false;
    }
  }, []);

  const triggerShake = useCallback(() => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 7, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -7, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 40, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  const refreshLock = useCallback(() => {
    setLockEnabled(WG.getSettings().lockEnabled);
  }, []);

  useEffect(() => {
    checkBio();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshLock();
        checkBio();
      }
      if (state === 'background' && !authenticating.current) {
        unlockedRef.current = false;
        modeRef.current = null;
        setUnlocked(false);
        setMode(null);
        setPin('');
        setFirstPin('');
        setErr('');
        pendingCb.current = undefined;
      }
    });
    return () => sub.remove();
  }, [refreshLock, checkBio]);

  const closeModal = () => {
    modeRef.current = null;
    setMode(null);
    setPin('');
    setFirstPin('');
    setErr('');
    pendingCb.current = undefined;
  };

  const completeSuccess = (toastMsg?: string) => {
    const cb = pendingCb.current;
    unlockedRef.current = true;
    modeRef.current = null;
    setUnlocked(true);
    setMode(null);
    setPin('');
    setFirstPin('');
    setErr('');
    pendingCb.current = undefined;
    if (toastMsg) showToast(toastMsg, 'ok');
    cb?.();
  };

  const tryBiometric = useCallback(
    (hasPinFallback: boolean): Promise<{ ok: boolean; error?: string }> => {
      if (authenticating.current && inflightRef.current) {
        return inflightRef.current;
      }
      authenticating.current = true;
      const run = (async (): Promise<{ ok: boolean; error?: string }> => {
        try {
          // Let navigation/resume transitions settle before checking & attaching BiometricPrompt.
          await new Promise((r) => setTimeout(r, 80));
          if (AppState.currentState !== 'active') {
            return { ok: false, error: 'backgrounded' };
          }
          const enrolled = await checkBio();
          if (!enrolled) {
            return { ok: false, error: 'not_enrolled' };
          }
          if (AppState.currentState !== 'active') {
            return { ok: false, error: 'backgrounded' };
          }

          const opts: LocalAuthentication.LocalAuthenticationOptions = {
            promptMessage: 'Unlock WordGuard',
            cancelLabel: hasPinFallback ? 'Use PIN' : 'Cancel',
            disableDeviceFallback: hasPinFallback,
          };
          let res = await LocalAuthentication.authenticateAsync(opts);
          if (
            !res.success &&
            (res.error === 'app_cancel' || res.error === 'system_cancel') &&
            AppState.currentState === 'active'
          ) {
            await new Promise((r) => setTimeout(r, 180));
            if (AppState.currentState === 'active') {
              res = await LocalAuthentication.authenticateAsync(opts);
            }
          }
          if (res.success) {
            return { ok: true };
          }
          return { ok: false, error: res.error };
        } catch {
          return { ok: false, error: 'unknown' };
        } finally {
          authenticating.current = false;
          inflightRef.current = null;
        }
      })();
      inflightRef.current = run;
      return run;
    },
    [checkBio]
  );

  const openPinSetup = useCallback((onSuccess?: () => void) => {
    pendingCb.current = onSuccess;
    setFirstPin('');
    setPin('');
    setErr('');
    modeRef.current = 'setup';
    setMode('setup');
  }, []);

  const requireUnlock = useCallback(
    async (onSuccess?: () => void) => {
      if (authenticating.current && inflightRef.current) {
        if (onSuccess) pendingCb.current = onSuccess;
        while (authenticating.current && inflightRef.current) {
          await inflightRef.current;
        }
        if (unlockedRef.current || modeRef.current !== null || AppState.currentState !== 'active') {
          return;
        }
      } else {
        pendingCb.current = onSuccess;
      }

      const cfg = WG.getSettings();
      if (!cfg.lockEnabled || unlockedRef.current) {
        const cb = pendingCb.current;
        pendingCb.current = undefined;
        cb?.();
        return;
      }
      if (AppState.currentState !== 'active') {
        pendingCb.current = undefined;
        return;
      }

      let bioError: string | undefined;

      if (cfg.lockBiometric) {
        const res = await tryBiometric(cfg.hasPin);
        if (res.ok) {
          const cb = pendingCb.current;
          pendingCb.current = undefined;
          unlockedRef.current = true;
          modeRef.current = null;
          setUnlocked(true);
          setMode(null);
          setErr('');
          cb?.();
          return;
        }
        bioError = res.error;
        if (AppState.currentState !== 'active') {
          pendingCb.current = undefined;
          unlockedRef.current = false;
          setUnlocked(false);
          return;
        }
      }

      if (cfg.hasPin) {
        setPin('');
        setErr(bioError === 'lockout' ? 'Biometrics locked out. Enter PIN.' : '');
        modeRef.current = 'verify';
        setMode('verify');
      } else {
        pendingCb.current = undefined;
      }
    },
    [tryBiometric]
  );

  const submitPin = (val = pin) => {
    const clean = val.trim();
    if (clean.length < 4) {
      setErr('Enter at least 4 digits');
      triggerShake();
      return;
    }
    if (mode === 'verify') {
      if (WG.verifyPin(clean)) {
        completeSuccess();
      } else {
        setErr('Incorrect PIN');
        setPin('');
        triggerShake();
      }
      return;
    }
    if (mode === 'setup') {
      if (!firstPin) {
        setFirstPin(clean);
        setPin('');
        setErr('');
      } else if (clean !== firstPin) {
        setErr('PINs did not match. Enter new PIN again.');
        setFirstPin('');
        setPin('');
        triggerShake();
      } else {
        WG.setPin(clean);
        completeSuccess('PIN saved');
      }
    }
  };

  const pressDigit = (d: string) => {
    setErr('');
    setPin((prev) => (prev.length < 8 ? prev + d : prev));
  };

  const pressBackspace = () => {
    setErr('');
    setPin((prev) => prev.slice(0, -1));
  };

  const dotCount = Math.max(4, Math.min(8, pin.length || 4));
  const cfg = WG.getSettings();
  const showBioKey = mode === 'verify' && cfg.lockBiometric && bioAvailable;

  return (
    <LockCtx.Provider
      value={{
        unlocked,
        lockEnabled,
        refreshLock,
        requireUnlock,
        openPinSetup,
        lockNow: () => {
          unlockedRef.current = false;
          setUnlocked(false);
          showToast('Vault locked', 'accent');
        },
      }}
    >
      {children}
      <Modal visible={mode !== null} transparent statusBarTranslucent animationType="slide" onRequestClose={closeModal}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <Pressable
            onPress={closeModal}
            style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(3,5,10,0.78)' }}
          />
          <View
            style={{
              backgroundColor: C.card,
              borderTopLeftRadius: 28,
              borderTopRightRadius: 28,
              borderTopWidth: 1,
              borderLeftWidth: 1,
              borderRightWidth: 1,
              borderColor: C.lineStrong,
              paddingHorizontal: 22,
              paddingTop: 12,
              paddingBottom: Math.max(20, insets.bottom + 12),
            }}
          >
            <View style={{ alignItems: 'center', marginBottom: 10 }}>
              <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: C.lineStrong }} />
            </View>

            <Row style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <Row style={{ gap: 10 }}>
                <IconCircle
                  icon={mode === 'setup' ? 'key-outline' : 'lock-closed-outline'}
                  tone="accent"
                  size={38}
                  iconSize={18}
                />
                <View>
                  <T size={17} bold>
                    {mode === 'verify'
                      ? 'Enter Security PIN'
                      : firstPin
                      ? 'Confirm Your PIN'
                      : 'Create Security PIN'}
                  </T>
                  <T size={12} color={C.mute}>
                    {mode === 'verify'
                      ? '4 to 8 digits required'
                      : firstPin
                      ? 'Re-enter the same digits to confirm'
                      : 'Choose 4 to 8 digits'}
                  </T>
                </View>
              </Row>
              <Pressable
                onPress={closeModal}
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

            <Animated.View
              style={{
                transform: [{ translateX: shake }],
                alignItems: 'center',
                paddingVertical: 14,
              }}
            >
              <Row style={{ gap: 12, justifyContent: 'center' }}>
                {Array.from({ length: dotCount }).map((_, idx) => {
                  const filled = idx < pin.length;
                  return (
                    <View
                      key={idx}
                      style={{
                        width: 15,
                        height: 15,
                        borderRadius: 8,
                        backgroundColor: filled ? (err ? C.bad : C.accent) : 'transparent',
                        borderWidth: 1.5,
                        borderColor: err ? C.bad : filled ? C.accent : C.lineStrong,
                      }}
                    />
                  );
                })}
              </Row>
              <View style={{ minHeight: 20, marginTop: 10, justifyContent: 'center' }}>
                {err ? (
                  <T size={12} color={C.bad} semi>{err}</T>
                ) : (
                  <T size={12} color={C.dim}>
                    {pin.length > 0 ? `${pin.length} digits entered` : 'Tap digits below'}
                  </T>
                )}
              </View>
            </Animated.View>

            <View style={{ gap: 10, marginTop: 4 }}>
              {KEYS.map((row, rIdx) => (
                <Row key={rIdx} style={{ gap: 10 }}>
                  {row.map((k) => {
                    if (k === 'bio') {
                      if (!showBioKey) {
                        return <View key={k} style={{ flex: 1, height: 54 }} />;
                      }
                      return (
                        <ScalePressable
                          key={k}
                          style={{ flex: 1 }}
                          onPress={async () => {
                            const res = await tryBiometric(true);
                            if (res.ok) {
                              completeSuccess();
                            } else if (AppState.currentState !== 'active') {
                              closeModal();
                            } else if (res.error === 'lockout') {
                              setErr('Biometrics locked out. Enter PIN.');
                            }
                          }}
                        >
                          <View
                            style={{
                              height: 54,
                              borderRadius: 16,
                              backgroundColor: C.accentSoft,
                              borderWidth: 1,
                              borderColor: C.accentBorder,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Ionicons name="finger-print" size={24} color={C.accent} />
                          </View>
                        </ScalePressable>
                      );
                    }
                    if (k === 'del') {
                      return (
                        <ScalePressable
                          key={k}
                          style={{ flex: 1 }}
                          onPress={pressBackspace}
                          disabled={pin.length === 0}
                        >
                          <View
                            style={{
                              height: 54,
                              borderRadius: 16,
                              backgroundColor: C.cardAlt,
                              borderWidth: 1,
                              borderColor: C.line,
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <Ionicons name="backspace-outline" size={22} color={C.textSecondary} />
                          </View>
                        </ScalePressable>
                      );
                    }
                    return (
                      <ScalePressable key={k} style={{ flex: 1 }} onPress={() => pressDigit(k)}>
                        <View
                          style={{
                            height: 54,
                            borderRadius: 16,
                            backgroundColor: C.cardAlt,
                            borderWidth: 1,
                            borderColor: C.line,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <T size={21} bold tabular>{k}</T>
                        </View>
                      </ScalePressable>
                    );
                  })}
                </Row>
              ))}
            </View>

            <Row style={{ marginTop: 14, gap: 10 }}>
              <Btn style={{ flex: 1 }} kind="secondary" title="Cancel" onPress={closeModal} />
              <Btn
                style={{ flex: 1.4 }}
                disabled={pin.trim().length < 4}
                icon={mode === 'setup' && !firstPin ? 'arrow-forward' : 'checkmark'}
                title={mode === 'setup' && !firstPin ? 'Continue' : mode === 'setup' ? 'Save PIN' : 'Unlock'}
                onPress={() => submitPin(pin)}
              />
            </Row>
          </View>
        </View>
      </Modal>
    </LockCtx.Provider>
  );
}
