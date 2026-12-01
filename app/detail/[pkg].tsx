import { ScrollView, Switch, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { appName } from '../../src/apps';
import RuleManager from '../../src/RuleManager';
import { C, Card, Row, T } from '../../src/ui';

export default function Detail() {
  const params = useLocalSearchParams<{ pkg: string | string[] }>();
  const pkg = Array.isArray(params.pkg) ? (params.pkg[0] ?? '') : (params.pkg ?? '');
  const [cfg, refresh] = useWG(WG.getApps, 0);
  const on = WG.isAppOn(cfg, pkg);
  const ao = cfg.alertOnly.includes(pkg);

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: appName(pkg) }} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <T bold>Monitor {appName(pkg)}</T>
            <T color={C.mute} size={12}>{pkg}</T>
          </View>
          <Switch
            value={on}
            onValueChange={(v) => {
              WG.setAppEnabled(pkg, v);
              refresh();
            }}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <View style={{ flex: 1 }}>
            <T>Alert only</T>
            <T color={C.mute} size={12}>Never delete text in this app</T>
          </View>
          <Switch
            value={ao}
            onValueChange={(v) => {
              WG.setAlertOnly(pkg, v);
              refresh();
            }}
          />
        </Row>
      </Card>
      <RuleManager scope={pkg} />
    </ScrollView>
  );
}
