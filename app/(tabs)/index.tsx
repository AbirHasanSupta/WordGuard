import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, PermissionsAndroid, Platform, Pressable, ScrollView, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { AppAvatar } from '../../src/AppAvatar';
import { useLock } from '../../src/LockContext';
import { useToast } from '../../src/ToastContext';
import { useWG } from '../../src/useWG';
import {
  appName,
  Badge,
  Btn,
  C,
  Card,
  IconCircle,
  Input,
  ProgressBar,
  Row,
  ScalePressable,
  SectionHeader,
  SegmentedControl,
  T,
  Tone,
} from '../../src/ui';

const DAY_LABELS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export default function Dashboard() {
  const { requireUnlock } = useLock();
  const { showToast } = useToast();
  const [en] = useWG(WG.isEnabled);
  const [conn] = useWG(WG.isServiceConnected);
  const [notifOk, refreshNotif] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [st] = useWG(WG.getStats);
  const [cfg, refreshCfg] = useWG(WG.getSettings);
  const [rules, refreshRules] = useWG(WG.getRules, 0);
  const [quick, setQuick] = useState('');
  const [quickMode, setQuickMode] = useState<WG.Mode>('both');

  const pulse = useRef(new Animated.Value(0)).current;

  const activeRules = rules.filter((r) => r.enabled).length;
  const paused = cfg.pausedUntil > Date.now();
  const live = en && conn;
  const on = live && cfg.monitoring && !paused;
  const maxDaily = Math.max(1, ...st.daily.map((d) => d.count));
  const until = new Date(cfg.pausedUntil).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  useEffect(() => {
    if (!on) {
      pulse.stopAnimation();
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1800,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true, isInteraction: false }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [on, pulse]);

  const statusTitle = !en
    ? 'Setup Required'
    : !conn
    ? 'Service Disconnected'
    : paused
    ? `Paused until ${until}`
    : cfg.monitoring
    ? 'Protection Active'
    : 'Protection Paused';

  const statusSubtitle = live
    ? on
      ? `${cfg.replaceAction === 'mask' ? `Masking "${cfg.replaceText}"` : 'Auto-deleting matches'} · ${cfg.delayMs}ms response`
      : paused
      ? 'Typing is not being filtered while paused'
      : 'Monitoring is currently turned off'
    : en
    ? 'Toggle WordGuard off & back on in Android Accessibility'
    : 'Enable Accessibility Service to protect your typing';

  const statusTone: Tone = on ? 'ok' : !live ? 'bad' : 'warn';
  const statusColor = on ? C.ok : !live ? C.bad : C.warn;
  const statusBg = on ? C.okSoft : !live ? C.badSoft : C.warnSoft;
  const statusBorder = on ? C.okBorder : !live ? C.badBorder : C.warnBorder;

  const act = (fn: () => void, toastMsg?: string) => () => {
    fn();
    refreshCfg();
    if (toastMsg) showToast(toastMsg, 'accent');
  };

  const quickAdd = () => {
    const word = quick.trim();
    if (!word) return;
    if (rules.some((r) => r.apps.length === 0 && r.word.toLowerCase() === word.toLowerCase())) {
      showToast(`"${word}" is already in global rules`, 'warn');
      return;
    }
    requireUnlock(() => {
      WG.saveRule({
        word,
        mode: quickMode,
        misspell: true,
        variants: [],
        apps: [],
        enabled: true,
      });
      setQuick('');
      refreshRules();
      showToast(`Added "${word}" (${quickMode})`, 'ok');
    });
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

  const needsAttention = !live || !notifOk || !battOk;
  const topWordsMax = Math.max(1, ...st.words.map((x) => x.n));
  const topApps = st.apps.slice(0, 4);
  const topAppsMax = Math.max(1, ...topApps.map((x) => x.n));

  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.55] });
  const pulseOpacity = pulse.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.45, 0.12, 0] });

  const metrics: {
    label: string;
    value: number;
    icon: keyof typeof Ionicons.glyphMap;
    tone: Tone;
    statusParam?: string;
  }[] = [
    { label: 'Caught Today', value: st.today, icon: 'today-outline', tone: 'accent' },
    { label: 'Last 7 Days', value: st.week, icon: 'trending-up-outline', tone: 'violet' },
    { label: 'All-Time Total', value: st.total, icon: 'layers-outline', tone: 'ok' },
    {
      label: 'Failed Actions',
      value: st.failed,
      icon: 'alert-circle-outline',
      tone: st.failed > 0 ? 'bad' : 'mute',
      statusParam: st.failed > 0 ? 'failed' : undefined,
    },
  ];

  return (
    <ScrollView
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Protection Card */}
      <Card
        variant="elevated"
        style={{
          borderColor: statusBorder,
          padding: 18,
          marginBottom: 14,
        }}
      >
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
          <Row style={{ flex: 1, gap: 14 }}>
            <View style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
              {on ? (
                <Animated.View
                  style={{
                    position: 'absolute',
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    backgroundColor: C.ok,
                    transform: [{ scale: pulseScale }],
                    opacity: pulseOpacity,
                  }}
                />
              ) : null}
              <View
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 16,
                  backgroundColor: statusBg,
                  borderWidth: 1,
                  borderColor: statusBorder,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons
                  name={on ? 'shield-checkmark' : !live ? 'warning' : 'pause'}
                  size={22}
                  color={statusColor}
                />
              </View>
            </View>

            <View style={{ flex: 1 }}>
              <T size={18} bold>{statusTitle}</T>
              <T size={12.5} color={C.textSecondary} style={{ marginTop: 3, lineHeight: 17 }}>
                {statusSubtitle}
              </T>
            </View>
          </Row>
        </Row>

        <Row style={{ marginTop: 14, flexWrap: 'wrap', gap: 8 }}>
          <Badge
            dot
            label={on ? 'Live Engine' : !live ? 'Offline' : 'Standby'}
            tone={statusTone}
          />
          <ScalePressable onPress={() => router.push('/rules')}>
            <Badge
              icon="list-outline"
              label={`${activeRules} active ${activeRules === 1 ? 'rule' : 'rules'}`}
              tone="accent"
            />
          </ScalePressable>
          <Badge
            icon="hardware-chip-outline"
            label="On-device"
            tone="mute"
          />
        </Row>

        {!live ? (
          <View style={{ gap: 8, marginTop: 14 }}>
            <Btn
              icon="accessibility-outline"
              title={en ? 'Reconnect Accessibility Service' : 'Enable Accessibility Service'}
              onPress={WG.openAccessibility}
            />
            {!en ? (
              <ScalePressable onPress={WG.openAppInfo}>
                <View
                  style={{
                    backgroundColor: C.bg,
                    borderWidth: 1,
                    borderColor: C.line,
                    borderRadius: 12,
                    padding: 10,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                  }}
                >
                  <Ionicons name="help-circle-outline" size={16} color={C.accent} />
                  <T size={12} color={C.textSecondary} style={{ flex: 1, lineHeight: 16 }}>
                    Toggle greyed out? Open <T size={12} bold color={C.accent}>App Info → ⋮ → Allow restricted settings</T>.
                  </T>
                  <Ionicons name="open-outline" size={14} color={C.mute} />
                </View>
              </ScalePressable>
            ) : null}
          </View>
        ) : paused || !cfg.monitoring ? (
          <Btn
            style={{ marginTop: 14 }}
            icon="play"
            title="Resume Protection"
            onPress={act(() => {
              WG.pause(0);
              WG.setSetting('monitoring', true);
            }, 'Protection resumed')}
          />
        ) : (
          <Row style={{ marginTop: 14, gap: 6 }}>
            <Btn
              style={{ flex: 1.15 }}
              size="sm"
              kind="secondary"
              icon="timer-outline"
              title="Pause 15m"
              onPress={() => requireUnlock(act(() => WG.pause(15), 'Paused for 15 minutes'))}
            />
            <Btn
              style={{ flex: 1.15 }}
              size="sm"
              kind="secondary"
              icon="hourglass-outline"
              title="Pause 1h"
              onPress={() => requireUnlock(act(() => WG.pause(60), 'Paused for 1 hour'))}
            />
            <Btn
              size="sm"
              kind="ghost"
              icon="power-outline"
              title="Off"
              onPress={() => requireUnlock(act(() => WG.setSetting('monitoring', false), 'Protection turned off'))}
            />
          </Row>
        )}
      </Card>

      {/* Permission & Health Checklist when needed */}
      {needsAttention ? (
        <View style={{ marginBottom: 4 }}>
          <SectionHeader title="System Readiness" subtitle="Recommended for uninterrupted protection" />
          <Card style={{ padding: 12, gap: 10 }}>
            {!notifOk ? (
              <Row style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1, gap: 10 }}>
                  <IconCircle icon="notifications-outline" tone="warn" size={34} iconSize={16} />
                  <View style={{ flex: 1 }}>
                    <T size={13.5} semi>Alert Notifications</T>
                    <T size={11.5} color={C.mute}>Required to notify on matched words</T>
                  </View>
                </Row>
                <Btn size="xs" kind="secondary" title="Allow" onPress={requestNotif} />
              </Row>
            ) : null}
            {!battOk ? (
              <Row
                style={{
                  justifyContent: 'space-between',
                  paddingTop: !notifOk ? 10 : 0,
                  borderTopWidth: !notifOk ? 1 : 0,
                  borderTopColor: C.line,
                }}
              >
                <Row style={{ flex: 1, gap: 10 }}>
                  <IconCircle icon="battery-charging-outline" tone="warn" size={34} iconSize={16} />
                  <View style={{ flex: 1 }}>
                    <T size={13.5} semi>Unrestricted Battery</T>
                    <T size={11.5} color={C.mute}>Prevents Android from pausing background guard</T>
                  </View>
                </Row>
                <Btn size="xs" kind="secondary" title="Optimize" onPress={WG.openBattery} />
              </Row>
            ) : null}
          </Card>
        </View>
      ) : null}

      {/* Quick-Add Rule Card */}
      <SectionHeader title="Quick Block" subtitle="Creates a global rule with misspelling detection" />
      <Card style={{ padding: 14, gap: 10 }}>
        <Row style={{ gap: 8 }}>
          <Input
            value={quick}
            onChangeText={setQuick}
            placeholder="Type a word or phrase to block..."
            icon="shield-outline"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={quickAdd}
            returnKeyType="done"
            style={{ flex: 1 }}
          />
          <Btn
            icon="add"
            title="Add"
            disabled={!quick.trim()}
            onPress={quickAdd}
          />
        </Row>
        <SegmentedControl
          value={quickMode}
          onChange={setQuickMode}
          equalWidth={false}
          options={[
            { label: 'Alert & Restrict', value: 'both', icon: 'shield-checkmark-outline' },
            { label: 'Restrict', value: 'restrict', icon: 'ban-outline' },
            { label: 'Alert', value: 'alert', icon: 'notifications-outline' },
          ]}
        />
      </Card>

      {/* 2x2 Bento Metric Grid */}
      <SectionHeader
        title="Overview"
        right={
          <Pressable onPress={() => router.push({ pathname: '/history', params: { status: 'all', q: '' } })}>
            <T size={12} semi color={C.accent}>View log →</T>
          </Pressable>
        }
      />
      <View style={{ gap: 10, marginBottom: 14 }}>
        {[metrics.slice(0, 2), metrics.slice(2, 4)].map((pair, rIdx) => (
          <Row key={rIdx} style={{ gap: 10 }}>
            {pair.map((m) => (
              <ScalePressable
                key={m.label}
                style={{ flex: 1 }}
                onPress={() =>
                  router.push({
                    pathname: '/history',
                    params: { status: m.statusParam ?? 'all', q: '' },
                  })
                }
              >
                <Card style={{ marginBottom: 0, padding: 14 }}>
                  <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                    <IconCircle icon={m.icon} tone={m.tone} size={32} iconSize={15} />
                    <Ionicons name="chevron-forward" size={14} color={C.dim} />
                  </Row>
                  <T size={24} bold tabular color={m.tone === 'bad' && m.value > 0 ? C.bad : C.text}>
                    {m.value}
                  </T>
                  <T size={12} color={C.mute} style={{ marginTop: 2 }}>{m.label}</T>
                </Card>
              </ScalePressable>
            ))}
          </Row>
        ))}
      </View>

      {/* 7-Day Activity Chart */}
      <SectionHeader title="7-Day Trend" right={<T size={12} color={C.mute} tabular>{st.week} detections</T>} />
      <Card>
        <Row style={{ alignItems: 'flex-end', justifyContent: 'space-between', height: 118, paddingTop: 8 }}>
          {st.daily.map((d, idx) => {
            const isToday = idx === st.daily.length - 1;
            const barH = d.count > 0 ? Math.max(10, Math.round((d.count / maxDaily) * 68)) : 4;
            const dayIdx = new Date(d.ts).getDay();
            return (
              <View key={d.ts} style={{ alignItems: 'center', flex: 1, gap: 6 }}>
                <T size={10.5} tabular color={isToday ? C.text : d.count > 0 ? C.textSecondary : C.dim} semi={isToday}>
                  {d.count}
                </T>
                <View
                  style={{
                    width: 18,
                    height: 68,
                    borderRadius: 6,
                    backgroundColor: C.bg,
                    borderWidth: 1,
                    borderColor: C.line,
                    justifyContent: 'flex-end',
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: '100%',
                      height: barH,
                      borderRadius: 5,
                      backgroundColor: isToday ? C.accent : d.count > 0 ? 'rgba(79,139,255,0.48)' : C.surface3,
                    }}
                  />
                </View>
                <T size={11} color={isToday ? C.accent : C.mute} bold={isToday}>
                  {DAY_LABELS[dayIdx]}
                </T>
              </View>
            );
          })}
        </Row>
        {st.week === 0 ? (
          <T size={12} color={C.dim} style={{ textAlign: 'center', marginTop: 10 }}>
            No detections logged in the past 7 days
          </T>
        ) : null}
      </Card>

      {/* Top Words */}
      {st.words.length > 0 ? (
        <>
          <SectionHeader
            title="Top Triggered Words"
            right={
              <Pressable onPress={() => router.push('/rules')}>
                <T size={12} semi color={C.accent}>Manage rules →</T>
              </Pressable>
            }
          />
          <Card style={{ gap: 12 }}>
            {st.words.map((i, idx) => (
              <ScalePressable
                key={i.k}
                onPress={() => router.push({ pathname: '/history', params: { status: 'all', q: i.k } })}
              >
                <View>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row style={{ flex: 1, gap: 8 }}>
                      <View
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 7,
                          backgroundColor: C.cardAlt,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <T size={11} bold color={C.mute} tabular>{idx + 1}</T>
                      </View>
                      <T semi numberOfLines={1} style={{ flexShrink: 1 }}>{i.k}</T>
                    </Row>
                    <T size={12.5} semi tabular color={C.textSecondary}>{i.n}</T>
                  </Row>
                  <ProgressBar value={i.n} max={topWordsMax} color={idx === 0 ? C.accent : 'rgba(79,139,255,0.65)'} />
                </View>
              </ScalePressable>
            ))}
          </Card>
        </>
      ) : null}

      {/* Top Apps */}
      {topApps.length > 0 ? (
        <>
          <SectionHeader
            title="Most Active Apps"
            right={
              <Pressable onPress={() => router.push('/apps')}>
                <T size={12} semi color={C.accent}>All apps →</T>
              </Pressable>
            }
          />
          <Card style={{ gap: 12 }}>
            {topApps.map((i) => (
              <ScalePressable
                key={i.k}
                onPress={() => router.push({ pathname: '/detail/[pkg]', params: { pkg: i.k } })}
              >
                <View>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row style={{ flex: 1, gap: 10 }}>
                      <AppAvatar name={appName(i.k)} pkg={i.k} size={28} />
                      <T semi numberOfLines={1} style={{ flex: 1 }}>{appName(i.k)}</T>
                    </Row>
                    <Row style={{ gap: 4 }}>
                      <T size={12.5} semi tabular color={C.textSecondary}>{i.n}</T>
                      <Ionicons name="chevron-forward" size={14} color={C.dim} />
                    </Row>
                  </Row>
                  <ProgressBar value={i.n} max={topAppsMax} color={C.violet} />
                </View>
              </ScalePressable>
            ))}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}
