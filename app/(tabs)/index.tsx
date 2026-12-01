import { ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { appName, Btn, C, Card, Row, T } from '../../src/ui';

const Top = ({ title, items, fmt }: { title: string; items: WG.Count[]; fmt: (k: string) => string }) => (
  <Card>
    <T bold>{title}</T>
    {items.length === 0 ? (
      <T color={C.mute} style={{ marginTop: 8 }}>No detections yet</T>
    ) : (
      items.map((i) => (
        <Row key={i.k} style={{ justifyContent: 'space-between', marginTop: 8 }}>
          <T>{fmt(i.k)}</T>
          <T color={C.mute}>{i.n}</T>
        </Row>
      ))
    )}
  </Card>
);

export default function Dashboard() {
  const [en] = useWG(WG.isEnabled);
  const [notifOk] = useWG(WG.areNotificationsEnabled);
  const [st] = useWG(WG.getStats);
  const [cfg, refreshCfg] = useWG(WG.getSettings);
  const [rules] = useWG(WG.getRules, 0);
  const activeRules = rules.filter((r) => r.enabled).length;
  const paused = cfg.pausedUntil > Date.now();
  const on = en && cfg.monitoring && !paused;
  const max = Math.max(1, ...st.daily.map((d) => d.count));
  const until = new Date(cfg.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const label = !en
    ? 'Service disabled'
    : paused
    ? `Paused until ${until}`
    : cfg.monitoring
    ? 'Monitoring active'
    : 'Monitoring off';
  const color = on ? C.ok : en ? C.warn : C.bad;
  const cells: [string, number][] = [
    ['Today', st.today],
    ['Last 7 days', st.week],
    ['Total', st.total],
    ['Failed removals', st.failed],
  ];

  const act = (fn: () => void) => () => {
    fn();
    refreshCfg();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row>
            <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: color }} />
            <T size={18} bold>{label}</T>
          </Row>
          <T color={C.mute} size={12}>{activeRules} active {activeRules === 1 ? 'rule' : 'rules'}</T>
        </Row>
        {!en ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            <T color={C.mute} size={12}>
              On Android 13+, open App Info (⋮ menu) and allow restricted settings before enabling the Accessibility Service.
            </T>
            <Btn title="1. Allow restricted settings" kind="ghost" onPress={WG.openAppInfo} />
            <Btn title="2. Enable WordGuard service" onPress={WG.openAccessibility} />
            <Btn title="3. Disable battery optimization" kind="ghost" onPress={WG.openBattery} />
          </View>
        ) : paused || !cfg.monitoring ? (
          <Btn
            style={{ marginTop: 12 }}
            title="Resume monitoring"
            onPress={act(() => {
              WG.pause(0);
              WG.setSetting('monitoring', true);
            })}
          />
        ) : (
          <Row style={{ marginTop: 12 }}>
            <Btn style={{ flex: 1 }} kind="ghost" title="Pause 15m" onPress={act(() => WG.pause(15))} />
            <Btn style={{ flex: 1 }} kind="ghost" title="Pause 1h" onPress={act(() => WG.pause(60))} />
            <Btn style={{ flex: 1 }} kind="ghost" title="Turn off" onPress={act(() => WG.setSetting('monitoring', false))} />
          </Row>
        )}
      </Card>

      {cfg.notify && !notifOk ? (
        <Card style={{ borderColor: C.warn }}>
          <T bold color={C.warn}>Notifications disabled</T>
          <T color={C.mute} size={12} style={{ marginTop: 4 }}>
            Enable notifications in App Info to receive word detection alerts.
          </T>
          <Btn style={{ marginTop: 10 }} kind="ghost" title="Open App Info" onPress={WG.openAppInfo} />
        </Card>
      ) : null}

      {rules.length === 0 ? (
        <Card style={{ borderColor: C.accent }}>
          <T bold>No word rules yet</T>
          <T color={C.mute} size={12} style={{ marginTop: 4 }}>
            Add words you want WordGuard to alert on or restrict while typing.
          </T>
          <Btn style={{ marginTop: 10 }} title="Add your first rule" onPress={() => router.push('/rules')} />
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        {cells.map(([k, v]) => (
          <Card key={k} style={{ width: '48%', marginBottom: 0 }}>
            <T color={C.mute}>{k}</T>
            <T size={28} bold>{v}</T>
          </Card>
        ))}
      </View>

      <Card>
        <T bold>Last 7 days</T>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between', height: 110, marginTop: 12 }}>
          {st.daily.map((d) => (
            <View key={d.ts} style={{ alignItems: 'center', flex: 1, gap: 4 }}>
              <T size={11} color={C.mute}>{d.count}</T>
              <View style={{ width: 14, height: 4 + (d.count / max) * 60, borderRadius: 4, backgroundColor: C.accent }} />
              <T size={11} color={C.mute}>{'SMTWTFS'[new Date(d.ts).getDay()]}</T>
            </View>
          ))}
        </Row>
      </Card>

      <Top title="Top words" items={st.words} fmt={(k) => k} />
      <Top title="Top apps" items={st.apps.slice(0, 5)} fmt={appName} />
    </ScrollView>
  );
}
