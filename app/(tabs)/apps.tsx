import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { AppAvatar } from '../../src/AppAvatar';
import { useLock } from '../../src/LockContext';
import { useToast } from '../../src/ToastContext';
import { useWG } from '../../src/useWG';
import { installedApps, loadApps } from '../../src/apps';
import {
  Badge,
  Btn,
  C,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Row,
  ScalePressable,
  SegmentedControl,
  T,
  ToggleSwitch,
} from '../../src/ui';

export default function Apps() {
  const { requireUnlock } = useLock();
  const { showToast } = useToast();
  const [cfg, refresh] = useWG(WG.getApps, 0);
  const [rules] = useWG(WG.getRules, 0);
  const [st] = useWG(WG.getStats);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'user' | 'system'>('all');
  const [busy, setBusy] = useState(false);
  const [confirmAllOff, setConfirmAllOff] = useState(false);
  const [, bump] = useState(0);

  const reload = async () => {
    setBusy(true);
    await loadApps();
    bump((x) => x + 1);
    setBusy(false);
  };

  useEffect(() => {
    if (installedApps().length === 0) reload();
  }, []);

  const appsList = installedApps();
  const needle = q.trim().toLowerCase();

  const data = useMemo(
    () =>
      appsList.filter(
        (a) =>
          (kind === 'all' || (kind === 'system') === a.system) &&
          (!needle || a.name.toLowerCase().includes(needle) || a.pkg.toLowerCase().includes(needle))
      ),
    [appsList, kind, needle]
  );

  const statsSummary = useMemo(() => {
    let monitored = 0;
    for (const a of appsList) {
      if (WG.isAppOn(cfg, a.pkg)) monitored++;
    }
    return { monitored, total: appsList.length, alertOnly: cfg.alertOnly.length };
  }, [appsList, cfg]);

  const setAll = (v: boolean) => {
    if (v) {
      WG.setAllApps(true);
      refresh();
      showToast('Enabled monitoring for all apps', 'ok');
    } else {
      requireUnlock(() => setConfirmAllOff(true));
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={data}
        keyExtractor={(a) => a.pkg}
        refreshing={busy}
        onRefresh={reload}
        initialNumToRender={16}
        maxToRenderPerBatch={16}
        windowSize={7}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ gap: 10, marginBottom: 14 }}>
            <Input
              value={q}
              onChangeText={setQ}
              placeholder="Search apps or package name..."
              icon="search"
              autoCapitalize="none"
            />
            <SegmentedControl
              value={kind}
              onChange={setKind}
              options={[
                { label: 'All Apps', value: 'all' },
                { label: 'Installed', value: 'user' },
                { label: 'System', value: 'system' },
              ]}
            />
            <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, paddingTop: 2 }}>
              <Row style={{ gap: 6, flexWrap: 'wrap' }}>
                <Badge
                  dot
                  label={`${statsSummary.monitored}/${statsSummary.total} monitored`}
                  tone={statsSummary.monitored > 0 ? 'ok' : 'mute'}
                />
                {statsSummary.alertOnly > 0 ? (
                  <Badge label={`${statsSummary.alertOnly} alert-only`} tone="warn" />
                ) : null}
              </Row>
              <Row style={{ gap: 6 }}>
                <Btn size="xs" kind="secondary" title="All on" onPress={() => setAll(true)} />
                <Btn size="xs" kind="ghost" title="All off" onPress={() => setAll(false)} />
              </Row>
            </Row>
          </View>
        }
        ListEmptyComponent={
          busy && appsList.length === 0 ? (
            <Card style={{ alignItems: 'center', paddingVertical: 36, gap: 12 }}>
              <ActivityIndicator size="small" color={C.accent} />
              <T size={13} color={C.mute}>Loading installed apps...</T>
            </Card>
          ) : (
            <EmptyState
              icon="apps-outline"
              title="No apps match"
              subtitle="Pull down to refresh your installed apps list or clear the active filters."
              action={
                q || kind !== 'all' ? (
                  <Btn
                    size="sm"
                    kind="secondary"
                    title="Reset filters"
                    onPress={() => {
                      setQ('');
                      setKind('all');
                    }}
                  />
                ) : undefined
              }
            />
          )
        }
        renderItem={({ item: a }) => {
          const on = WG.isAppOn(cfg, a.pkg);
          const ao = cfg.alertOnly.includes(a.pkg);
          const n = rules.filter((r) => r.enabled && (r.apps.length === 0 || r.apps.includes(a.pkg))).length;
          const d = st.apps.find((x) => x.k === a.pkg)?.n ?? 0;

          return (
            <ScalePressable
              scaleTo={0.985}
              onPress={() => router.push({ pathname: '/detail/[pkg]', params: { pkg: a.pkg } })}
            >
              <Card
                style={{
                  marginBottom: 8,
                  paddingVertical: 12,
                  paddingHorizontal: 13,
                  opacity: on ? 1 : 0.65,
                }}
              >
                <Row style={{ justifyContent: 'space-between', gap: 10 }}>
                  <Row style={{ flex: 1, gap: 11 }}>
                    <AppAvatar name={a.name} pkg={a.pkg} size={40} enabled={on} alertOnly={ao} showDot />
                    <View style={{ flex: 1 }}>
                      <Row style={{ gap: 6 }}>
                        <T size={14.5} semi numberOfLines={1} style={{ flexShrink: 1 }}>
                          {a.name}
                        </T>
                        {ao ? <Badge label="Alert only" tone="warn" /> : null}
                      </Row>
                      <T color={C.mute} size={11.5} numberOfLines={1} style={{ marginTop: 2 }}>
                        {n} {n === 1 ? 'rule' : 'rules'} · {d} {d === 1 ? 'hit' : 'hits'}
                      </T>
                    </View>
                  </Row>

                  <Row style={{ gap: 10 }}>
                    <ToggleSwitch
                      value={on}
                      tone={ao ? 'warn' : 'accent'}
                      onValueChange={(v) => {
                        const run = () => {
                          WG.setAppEnabled(a.pkg, v);
                          refresh();
                        };
                        if (!v) requireUnlock(run);
                        else run();
                      }}
                    />
                    <Ionicons name="chevron-forward" size={16} color={C.dim} />
                  </Row>
                </Row>
              </Card>
            </ScalePressable>
          );
        }}
      />

      <ConfirmModal
        visible={confirmAllOff}
        title="Disable All Apps?"
        message="WordGuard will stop monitoring typing across all installed and system apps until re-enabled."
        confirmLabel="Disable All"
        tone="danger"
        icon="power-outline"
        onCancel={() => setConfirmAllOff(false)}
        onConfirm={() => {
          WG.setAllApps(false);
          refresh();
          setConfirmAllOff(false);
          showToast('Monitoring disabled for all apps', 'warn');
        }}
      />
    </View>
  );
}
