import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import * as WG from '../modules/wordguard';
import { loadApps } from '../src/apps';
import { LockProvider } from '../src/LockContext';
import { ToastProvider } from '../src/ToastContext';
import { C } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
    try {
      WG.ensureBackgroundService();
    } catch {}
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        try {
          WG.ensureBackgroundService();
        } catch {}
      }
    });
    loadApps().finally(() => {
      setReady(true);
      SplashScreen.hideAsync().catch(() => {});
    });
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
    }
    return () => sub.remove();
  }, []);

  if (!ready) return null;

  return (
    <ToastProvider>
      <LockProvider>
        <StatusBar style="light" />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: C.bg },
            animation: 'fade_from_bottom',
          }}
        >
          <Stack.Screen
            name="detail/[pkg]"
            options={{
              headerShown: true,
              headerStyle: { backgroundColor: C.bg },
              headerTintColor: C.text,
              headerTitleStyle: { color: C.text, fontWeight: '700', fontSize: 18 },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: C.bg },
            }}
          />
        </Stack>
      </LockProvider>
    </ToastProvider>
  );
}
