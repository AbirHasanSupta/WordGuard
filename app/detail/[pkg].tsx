import { ComponentRef, useRef } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WG from '../../modules/wordguard';
import LockGate from '../../src/LockGate';
import { useWG } from '../../src/useWG';
import { appName } from '../../src/apps';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Card, Row, T } from '../../src/ui';

export default function Detail() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const params = useLocalSearchParams<{ pkg: string | string[] }>();
  const pkg = Array.isArray(params.pkg) ? (params.pkg[0] ?? '') : (params.pkg ?? '');
  const insets = useSafeAreaInsets();
  const [cfg, refresh] = useWG(WG.getApps, 0);
  const on = WG.isAppOn(cfg, pkg);
  const ao = cfg.alertOnly.includes(pkg);

  return (
    <LockGate>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ padding: 16, paddingBottom: Math.max(24, insets.bottom + 12) }}
        keyboardShouldPersistTaps="handled"
      >
        <Stack.Screen options={{ title: appName(pkg) }} />
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Row>
                <T size={16} bold>Monitor {appName(pkg)}</T>
                <Badge label={on ? 'Active' : 'Off'} tone={on ? 'ok' : 'mute'} />
              </Row>
              <T color={C.mute} size={12} numberOfLines={1} style={{ marginTop: 2 }}>{pkg}</T>
            </View>
            <Switch
              value={on}
              trackColor={{ false: C.line, true: C.accentSoft }}
              thumbColor={on ? C.accent : C.mute}
              onValueChange={(v) => {
                WG.setAppEnabled(pkg, v);
                refresh();
              }}
            />
          </Row>
          <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} />
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T semi>Alert only</T>
              <T color={C.mute} size={12}>Notify without deleting text</T>
            </View>
            <Switch
              value={ao}
              trackColor={{ false: C.line, true: C.warnSoft }}
              thumbColor={ao ? C.warn : C.mute}
              onValueChange={(v) => {
                WG.setAlertOnly(pkg, v);
                refresh();
              }}
            />
          </Row>
        </Card>
        <RuleManager scope={pkg} onEditStart={() => scrollRef.current?.scrollTo({ y: 0, animated: true })} />
      </ScrollView>
    </LockGate>
  );
}
