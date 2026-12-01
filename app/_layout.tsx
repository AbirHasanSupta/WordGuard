import { useEffect, useState } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { loadApps } from '../src/apps';
import { C } from '../src/ui';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function Root() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    loadApps().finally(() => {
      setReady(true);
      SplashScreen.hideAsync().catch(() => {});
    });
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => {});
    }
  }, []);

  if (!ready) return null;

  return (
    <>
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
    </>
  );
}
