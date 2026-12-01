import { ColorValue } from 'react-native';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../../src/ui';

const icon =
  (name: keyof typeof Ionicons.glyphMap, offName: keyof typeof Ionicons.glyphMap) =>
  ({ focused, color, size }: { focused: boolean; color: ColorValue; size: number }) =>
    <Ionicons name={focused ? name : offName} size={size} color={color as string} />;

export default function Layout() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerTitleStyle: { color: C.text, fontWeight: '700', fontSize: 18 },
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: C.card,
          borderTopColor: C.line,
          height: 54 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.mute,
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: 'Home', tabBarIcon: icon('shield-checkmark', 'shield-checkmark-outline') }}
      />
      <Tabs.Screen
        name="apps"
        options={{ title: 'Apps', tabBarIcon: icon('apps', 'apps-outline') }}
      />
      <Tabs.Screen
        name="rules"
        options={{ title: 'Rules', tabBarIcon: icon('list', 'list-outline') }}
      />
      <Tabs.Screen
        name="history"
        options={{ title: 'History', tabBarIcon: icon('time', 'time-outline') }}
      />
      <Tabs.Screen
        name="settings"
        options={{ title: 'Settings', tabBarIcon: icon('settings', 'settings-outline') }}
      />
    </Tabs>
  );
}
