import { useEffect, useState } from 'react';
import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as WG from '../modules/wordguard';
import { loadApps } from '../src/apps';
import { LockProvider } from '../src/LockContext';
import { C } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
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
    <LockProvider>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen
          name="detail/[pkg]"
          options={{
            headerShown: true,
            headerStyle: { backgroundColor: C.bg },
            headerTintColor: C.text,
            headerShadowVisible: false,
            contentStyle: { backgroundColor: C.bg },
          }}
        />
      </Stack>
    </LockProvider>
  );
}
