import { PermissionsAndroid, Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { appName, Badge, Btn, C, Card, ProgressBar, Row, SectionHeader, T } from '../../src/ui';

const Top = ({ title, items, fmt }: { title: string; items: WG.Count[]; fmt: (k: string) => string }) => {
  const topMax = Math.max(1, ...items.map((x) => x.n));
  return (
    <Card>
      <T size={15} bold style={{ marginBottom: 4 }}>{title}</T>
      {items.length === 0 ? (
        <T color={C.mute} size={13} style={{ marginTop: 6 }}>No detections recorded yet.</T>
      ) : (
        items.map((i) => (
          <View key={i.k} style={{ marginTop: 10 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T semi numberOfLines={1} style={{ flex: 1 }}>{fmt(i.k)}</T>
              <T color={C.mute} size={13}>{i.n}</T>
            </Row>
            <ProgressBar value={i.n} max={topMax} />
          </View>
        ))
      )}
    </Card>
  );
};

const CheckStep = ({
  num,
  title,
  desc,
  done,
  actionLabel,
  onPress,
}: {
  num: number;
  title: string;
  desc: string;
  done: boolean;
  actionLabel: string;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    style={({ pressed }) => ({
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: C.cardAlt,
      borderRadius: 12,
      padding: 12,
      borderWidth: 1,
      borderColor: done ? C.okSoft : C.line,
      opacity: pressed ? 0.78 : 1,
    })}
  >
    <View
      style={{
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: done ? C.okSoft : C.accentSoft,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {done ? (
        <Ionicons name="checkmark" size={16} color={C.ok} />
      ) : (
        <T size={13} bold color={C.accent}>{num}</T>
      )}
    </View>
    <View style={{ flex: 1 }}>
      <T semi color={done ? C.ok : C.text}>{title}</T>
      <T size={12} color={C.mute}>{desc}</T>
    </View>
    <Badge label={done ? 'Ready' : actionLabel} tone={done ? 'ok' : 'accent'} />
  </Pressable>
);

export default function Dashboard() {
  const [en, refreshEn] = useWG(WG.isEnabled);
  const [conn, refreshConn] = useWG(WG.isServiceConnected);
  const [notifOk, refreshNotif] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [st] = useWG(WG.getStats);
  const [cfg, refreshCfg] = useWG(WG.getSettings);
  const [rules] = useWG(WG.getRules, 0);

  const activeRules = rules.filter((r) => r.enabled).length;
  const paused = cfg.pausedUntil > Date.now();
  const live = en && conn;
  const on = live && cfg.monitoring && !paused;
  const max = Math.max(1, ...st.daily.map((d) => d.count));
  const until = new Date(cfg.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const label = !en
    ? 'Setup required'
    : !conn
    ? 'Service disconnected'
    : paused
    ? `Paused until ${until}`
    : cfg.monitoring
    ? 'Protection active'
    : 'Monitoring paused';
  const subLabel = !en
    ? 'Enable Accessibility Service to monitor typing'
    : !conn
    ? 'Android stopped the background service — toggle it in Accessibility'
    : paused
    ? 'Word detection is temporarily paused'
    : cfg.monitoring
    ? `Watching ${activeRules} active ${activeRules === 1 ? 'rule' : 'rules'} (${cfg.delayMs}ms response)`
    : 'Master protection switch is turned off';

  const toneColor = on ? C.ok : !en || !conn ? C.bad : C.warn;
  const toneBg = on ? C.okSoft : !en || !conn ? C.badSoft : C.warnSoft;
  const heroIcon: keyof typeof Ionicons.glyphMap = on
    ? 'shield-checkmark'
    : !en || !conn
    ? 'warning'
    : 'pause-circle';

  const cells: { label: string; value: number; icon: keyof typeof Ionicons.glyphMap; color: string }[] = [
    { label: 'Today', value: st.today, icon: 'today-outline', color: C.accent },
    { label: 'Last 7 days', value: st.week, icon: 'calendar-outline', color: C.ok },
    { label: 'Total caught', value: st.total, icon: 'shield-outline', color: C.text },
    { label: 'Failed removals', value: st.failed, icon: 'alert-circle-outline', color: st.failed > 0 ? C.bad : C.mute },
  ];

  const act = (fn: () => void) => () => {
    fn();
    refreshCfg();
  };

  const requestNotif = async () => {
    if (Platform.OS === 'android' && Number(Platform.Version) >= 33) {
      try {
        const res = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (res !== PermissionsAndroid.RESULTS.GRANTED) WG.openAppInfo();
      } catch {
        WG.openAppInfo();
      }
    } else {
      WG.openAppInfo();
    }
    refreshNotif();
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }}>
      <Card style={{ borderColor: on ? C.okSoft : !live ? C.badSoft : C.warnSoft }}>
        <Row style={{ gap: 12 }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 12,
              backgroundColor: toneBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name={heroIcon} size={22} color={toneColor} />
          </View>
          <View style={{ flex: 1 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={18} bold>{label}</T>
              <Badge label={on ? 'LIVE' : !live ? 'OFF' : 'PAUSED'} tone={on ? 'ok' : !live ? 'bad' : 'warn'} />
            </Row>
            <T size={12} color={C.mute} style={{ marginTop: 2 }}>{subLabel}</T>
          </View>
        </Row>

        {en && !conn ? (
          <View style={{ gap: 8, marginTop: 14 }}>
            <Btn
              icon="refresh"
              title="Reconnect Accessibility Service"
              onPress={() => {
                WG.openAccessibility();
                refreshEn();
                refreshConn();
              }}
            />
            {!battOk ? (
              <Btn
                kind="secondary"
                icon="battery-charging-outline"
                title="Set battery to Unrestricted (prevents restart stop)"
                onPress={WG.openBattery}
              />
            ) : null}
          </View>
        ) : !en ? null : paused || !cfg.monitoring ? (
          <Btn
            style={{ marginTop: 14 }}
            icon="play"
            title="Resume protection"
            onPress={act(() => {
              WG.pause(0);
              WG.setSetting('monitoring', true);
            })}
          />
        ) : (
          <Row style={{ marginTop: 14 }}>
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="pause-outline" title="15m" onPress={act(() => WG.pause(15))} />
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="pause-outline" title="1h" onPress={act(() => WG.pause(60))} />
            <Btn style={{ flex: 1 }} size="sm" kind="ghost" icon="power-outline" title="Turn off" onPress={act(() => WG.setSetting('monitoring', false))} />
          </Row>
        )}
      </Card>

      {!live || !notifOk || !battOk ? (
        <View style={{ marginBottom: 12 }}>
          <SectionHeader title="Permission & Reliability Checklist" />
          <Card style={{ gap: 8 }}>
            {!en ? (
              <CheckStep
                num={1}
                title="Allow Restricted Settings"
                desc="Android 13+ sideloads: App Info → ⋮ menu → Allow restricted settings"
                done={false}
                actionLabel="Open"
                onPress={WG.openAppInfo}
              />
            ) : null}
            <CheckStep
              num={!en ? 2 : 1}
              title="Accessibility Service"
              desc={en && !conn ? 'Service disconnected — toggle off & on' : 'Reads & filters matched words on-device'}
              done={live}
              actionLabel={en && !conn ? 'Reconnect' : 'Enable'}
              onPress={WG.openAccessibility}
            />
            <CheckStep
              num={!en ? 3 : 2}
              title="Notifications"
              desc="Required for real-time word detection alerts"
              done={notifOk}
              actionLabel="Allow"
              onPress={requestNotif}
            />
            <CheckStep
              num={!en ? 4 : 3}
              title="Unrestricted Battery"
              desc="Keeps WordGuard running reliably after restarts"
              done={battOk}
              actionLabel="Fix"
              onPress={WG.openBattery}
            />
          </Card>
        </View>
      ) : null}

      {rules.length === 0 ? (
        <Card style={{ borderColor: C.accentSoft }}>
          <Row style={{ gap: 12 }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: C.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="add-circle-outline" size={22} color={C.accent} />
            </View>
            <View style={{ flex: 1 }}>
              <T bold>Add your first word rule</T>
              <T size={12} color={C.mute}>Create words to alert on or auto-remove while typing.</T>
            </View>
          </Row>
          <Btn style={{ marginTop: 12 }} icon="arrow-forward" title="Go to Rules" onPress={() => router.push('/rules')} />
        </Card>
      ) : null}

      <SectionHeader title="Overview" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
        {cells.map((c) => (
          <Card key={c.label} style={{ width: '48%', marginBottom: 0 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={12} color={C.mute}>{c.label}</T>
              <Ionicons name={c.icon} size={16} color={c.color} />
            </Row>
            <T size={28} bold style={{ marginTop: 6 }}>{c.value}</T>
          </Card>
        ))}
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={15} bold>Last 7 days</T>
          <T size={12} color={C.mute}>{st.week} detections</T>
        </Row>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between', height: 118, marginTop: 12 }}>
          {st.daily.map((d, idx) => {
            const isToday = idx === st.daily.length - 1;
            return (
              <View key={d.ts} style={{ alignItems: 'center', flex: 1, gap: 5 }}>
                <T size={11} color={isToday ? C.text : C.mute} semi={isToday}>{d.count}</T>
                <View
                  style={{
                    width: 16,
                    height: 6 + (d.count / max) * 62,
                    borderRadius: 6,
                    backgroundColor: isToday ? C.accent : d.count > 0 ? C.accentSoft : C.cardAlt,
                    borderWidth: isToday ? 0 : 1,
                    borderColor: d.count > 0 ? C.accent : C.line,
                  }}
                />
                <T size={11} color={isToday ? C.accent : C.mute} bold={isToday}>
                  {'SMTWTFS'[new Date(d.ts).getDay()]}
                </T>
              </View>
            );
          })}
        </Row>
      </Card>

      <Top title="Top words" items={st.words} fmt={(k) => k} />
      <Top title="Top apps" items={st.apps.slice(0, 5)} fmt={appName} />
    </ScrollView>
  );
}
