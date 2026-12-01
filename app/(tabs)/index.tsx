import { useState } from 'react';
import { Alert, PermissionsAndroid, Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { useLock } from '../../src/LockContext';
import { useWG } from '../../src/useWG';
import { appName, Badge, Btn, C, Card, Input, ProgressBar, Row, T } from '../../src/ui';

export default function Dashboard() {
  const { requireUnlock } = useLock();
  const [en] = useWG(WG.isEnabled);
  const [conn] = useWG(WG.isServiceConnected);
  const [notifOk, refreshNotif] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [st] = useWG(WG.getStats);
  const [cfg, refreshCfg] = useWG(WG.getSettings);
  const [rules, refreshRules] = useWG(WG.getRules, 0);
  const [quick, setQuick] = useState('');
  const [justAdded, setJustAdded] = useState('');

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
    : 'Protection off';

  const toneColor = on ? C.ok : !live ? C.bad : C.warn;
  const toneBg = on ? C.okSoft : !live ? C.badSoft : C.warnSoft;

  const act = (fn: () => void) => () => {
    fn();
    refreshCfg();
  };

  const quickAdd = () => {
    const word = quick.trim();
    if (!word) return;
    if (rules.some((r) => r.apps.length === 0 && r.word.toLowerCase() === word.toLowerCase())) {
      Alert.alert('Already added', `"${word}" is already in your rules.`);
      return;
    }
    WG.saveRule({
      word,
      mode: 'both',
      misspell: true,
      variants: [],
      apps: [],
      enabled: true,
    });
    setQuick('');
    setJustAdded(word);
    setTimeout(() => setJustAdded((cur) => (cur === word ? '' : cur)), 2000);
    refreshRules();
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

  const topWordsMax = Math.max(1, ...st.words.map((x) => x.n));
  const topApps = st.apps.slice(0, 4);
  const topAppsMax = Math.max(1, ...topApps.map((x) => x.n));

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
      <Card style={{ borderColor: on ? C.okSoft : !live ? C.badSoft : C.warnSoft }}>
        <Row style={{ gap: 12 }}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: 11,
              backgroundColor: toneBg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons
              name={on ? 'shield-checkmark' : !live ? 'warning' : 'pause-circle'}
              size={20}
              color={toneColor}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={17} bold>{label}</T>
              <Pressable onPress={() => router.push('/rules')}>
                <Badge label={`${activeRules} rules`} tone={on ? 'ok' : 'mute'} />
              </Pressable>
            </Row>
            <T size={12} color={C.mute} style={{ marginTop: 2 }}>
              {live
                ? on
                  ? `${cfg.replaceAction === 'mask' ? 'Masking' : 'Filtering'} typing (${cfg.delayMs}ms)`
                  : 'Tap below to resume'
                : en
                ? 'Toggle WordGuard off & on in Accessibility'
                : 'Enable Accessibility Service to begin'}
            </T>
          </View>
        </Row>

        {!live ? (
          <View style={{ gap: 8, marginTop: 12 }}>
            <Btn
              icon="accessibility-outline"
              title={en ? 'Reconnect Accessibility' : 'Enable Accessibility Service'}
              onPress={WG.openAccessibility}
            />
            {!en ? (
              <Pressable onPress={WG.openAppInfo} style={{ alignSelf: 'center', paddingVertical: 4 }}>
                <T size={12} color={C.accent}>Greyed out? Open App Info → ⋮ → Allow restricted settings</T>
              </Pressable>
            ) : null}
          </View>
        ) : paused || !cfg.monitoring ? (
          <Btn
            style={{ marginTop: 12 }}
            icon="play"
            title="Resume"
            onPress={act(() => {
              WG.pause(0);
              WG.setSetting('monitoring', true);
            })}
          />
        ) : (
          <Row style={{ marginTop: 12 }}>
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" title="Pause 15m" onPress={() => requireUnlock(act(() => WG.pause(15)))} />
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" title="Pause 1h" onPress={() => requireUnlock(act(() => WG.pause(60)))} />
            <Btn style={{ flex: 1 }} size="sm" kind="ghost" title="Turn off" onPress={() => requireUnlock(act(() => WG.setSetting('monitoring', false)))} />
          </Row>
        )}

        {!notifOk || !battOk ? (
          <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {!notifOk ? (
              <Btn size="sm" kind="secondary" icon="notifications-outline" title="Allow notifications" onPress={requestNotif} />
            ) : null}
            {!battOk ? (
              <Btn size="sm" kind="secondary" icon="battery-charging-outline" title="Unrestrict battery" onPress={WG.openBattery} />
            ) : null}
          </Row>
        ) : null}
      </Card>

      <Card style={{ padding: 12 }}>
        <Row>
          <Input
            value={quick}
            onChangeText={setQuick}
            placeholder="Quick add blocked word..."
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={quickAdd}
            returnKeyType="done"
            style={{ flex: 1 }}
          />
          <Btn icon="add" title="Add" onPress={quickAdd} style={{ opacity: quick.trim() ? 1 : 0.45 }} />
        </Row>
        {justAdded ? (
          <T size={12} color={C.ok} style={{ marginTop: 6 }}>✓ Added &quot;{justAdded}&quot; (restrict &amp; alert)</T>
        ) : null}
      </Card>

      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        {[
          ['Today', st.today],
          ['7 Days', st.week],
          ['Total', st.total],
          ['Failed', st.failed],
        ].map(([k, v]) => (
          <Pressable key={String(k)} onPress={() => router.push('/history')} style={{ flex: 1 }}>
            <Card style={{ marginBottom: 0, padding: 12, alignItems: 'center' }}>
              <T size={20} bold color={k === 'Failed' && Number(v) > 0 ? C.bad : C.text}>{v}</T>
              <T size={11} color={C.mute} style={{ marginTop: 2 }}>{k}</T>
            </Card>
          </Pressable>
        ))}
      </View>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={14} bold>Last 7 days</T>
          <T size={12} color={C.mute}>{st.week} total</T>
        </Row>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between', height: 98, marginTop: 10 }}>
          {st.daily.map((d, idx) => {
            const isToday = idx === st.daily.length - 1;
            return (
              <View key={d.ts} style={{ alignItems: 'center', flex: 1, gap: 4 }}>
                <T size={10} color={isToday ? C.text : C.mute}>{d.count}</T>
                <View
                  style={{
                    width: 14,
                    height: 4 + (d.count / max) * 52,
                    borderRadius: 5,
                    backgroundColor: isToday ? C.accent : d.count > 0 ? C.accentSoft : C.cardAlt,
                    borderWidth: isToday ? 0 : 1,
                    borderColor: d.count > 0 ? C.accent : C.line,
                  }}
                />
                <T size={10} color={isToday ? C.accent : C.mute} bold={isToday}>
                  {'SMTWTFS'[new Date(d.ts).getDay()]}
                </T>
              </View>
            );
          })}
        </Row>
      </Card>

      {st.words.length > 0 ? (
        <Card>
          <T size={14} bold style={{ marginBottom: 4 }}>Top words</T>
          {st.words.map((i) => (
            <View key={i.k} style={{ marginTop: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T semi>{i.k}</T>
                <T size={12} color={C.mute}>{i.n}</T>
              </Row>
              <ProgressBar value={i.n} max={topWordsMax} />
            </View>
          ))}
        </Card>
      ) : null}

      {topApps.length > 0 ? (
        <Card>
          <T size={14} bold style={{ marginBottom: 4 }}>Top apps</T>
          {topApps.map((i) => (
            <View key={i.k} style={{ marginTop: 8 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T semi numberOfLines={1} style={{ flex: 1 }}>{appName(i.k)}</T>
                <T size={12} color={C.mute}>{i.n}</T>
              </Row>
              <ProgressBar value={i.n} max={topAppsMax} />
            </View>
          ))}
        </Card>
      ) : null}
    </ScrollView>
  );
}
