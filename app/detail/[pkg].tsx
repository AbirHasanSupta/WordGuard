import { ScrollView, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as WG from '../../modules/wordguard';
import { AppAvatar } from '../../src/AppAvatar';
import LockGate from '../../src/LockGate';
import { useWG } from '../../src/useWG';
import { appName } from '../../src/apps';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Card, IconCircle, Row, SectionHeader, T, ToggleSwitch } from '../../src/ui';

export default function Detail() {
  const params = useLocalSearchParams<{ pkg: string | string[] }>();
  const pkg = Array.isArray(params.pkg) ? (params.pkg[0] ?? '') : (params.pkg ?? '');
  const insets = useSafeAreaInsets();
  const [cfg, refresh] = useWG(WG.getApps, 0);
  const [rules, refreshRules] = useWG(WG.getRules, 0);
  const [st] = useWG(WG.getStats);

  const on = WG.isAppOn(cfg, pkg);
  const ao = cfg.alertOnly.includes(pkg);
  const name = appName(pkg);
  const scopedCount = rules.filter((r) => r.enabled && r.apps.includes(pkg)).length;
  const globalCount = rules.filter((r) => r.enabled && r.apps.length === 0).length;
  const hits = st.apps.find((x) => x.k === pkg)?.n ?? 0;

  return (
    <>
      <Stack.Screen options={{ title: name }} />
      <LockGate>
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: Math.max(28, insets.bottom + 16) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >

        {/* App Identity & Summary Card */}
        <Card variant="elevated" style={{ padding: 16 }}>
          <Row style={{ gap: 14 }}>
            <AppAvatar name={name} pkg={pkg} size={52} enabled={on} alertOnly={ao} showDot />
            <View style={{ flex: 1 }}>
              <Row style={{ justifyContent: 'space-between', gap: 8 }}>
                <T size={18} bold numberOfLines={1} style={{ flexShrink: 1 }}>{name}</T>
                <Badge
                  dot
                  label={!on ? 'Off' : ao ? 'Alert Only' : 'Protected'}
                  tone={!on ? 'mute' : ao ? 'warn' : 'ok'}
                />
              </Row>
              <T color={C.mute} size={12} numberOfLines={1} style={{ marginTop: 2 }}>{pkg}</T>
              <Row style={{ marginTop: 10, gap: 8, flexWrap: 'wrap' }}>
                <Badge label={`${hits} ${hits === 1 ? 'hit' : 'hits'}`} tone="accent" />
                <Badge label={`${scopedCount} app + ${globalCount} global rules`} tone="mute" />
              </Row>
            </View>
          </Row>
        </Card>

        {/* Per-App Protection Controls */}
        <SectionHeader title="App Controls" />
        <Card style={{ paddingVertical: 6 }}>
          <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }}>
            <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
              <IconCircle icon="shield-checkmark-outline" tone={on ? 'ok' : 'mute'} size={36} iconSize={17} />
              <View style={{ flex: 1 }}>
                <T semi>Monitor typing</T>
                <T color={C.mute} size={12}>Scan text typed or pasted in {name}</T>
              </View>
            </Row>
            <ToggleSwitch
              value={on}
              tone="ok"
              onValueChange={(v) => {
                WG.setAppEnabled(pkg, v);
                refresh();
              }}
            />
          </Row>

          <View style={{ height: 1, backgroundColor: C.line }} />

          <Row style={{ justifyContent: 'space-between', paddingVertical: 10 }}>
            <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
              <IconCircle icon="notifications-outline" tone={ao ? 'warn' : 'mute'} size={36} iconSize={17} />
              <View style={{ flex: 1 }}>
                <T semi>Alert-only mode</T>
                <T color={C.mute} size={12}>Notify on match without deleting or masking text</T>
              </View>
            </Row>
            <ToggleSwitch
              value={ao}
              tone="warn"
              onValueChange={(v) => {
                WG.setAlertOnly(pkg, v);
                refresh();
              }}
            />
          </Row>
        </Card>

        <RuleManager scope={pkg} onRulesChange={refreshRules} />
      </ScrollView>
    </LockGate>
    </>
  );
}
