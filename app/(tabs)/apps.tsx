import { useEffect, useState } from 'react';
import { FlatList, Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { useLock } from '../../src/LockContext';
import { useWG } from '../../src/useWG';
import { installedApps, loadApps } from '../../src/apps';
import { Badge, Btn, C, Card, EmptyState, Input, Row, T, Tag } from '../../src/ui';

export default function Apps() {
  const { requireUnlock } = useLock();
  const [cfg, refresh] = useWG(WG.getApps, 0);
  const [rules] = useWG(WG.getRules, 0);
  const [st] = useWG(WG.getStats);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<'all' | 'user' | 'system'>('all');
  const [busy, setBusy] = useState(false);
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

  const all = (v: boolean) => {
    const run = () => {
      WG.setAllApps(v);
      refresh();
    };
    if (!v) requireUnlock(run);
    else run();
  };

  const appsList = installedApps();
  const needle = q.trim().toLowerCase();
  const data = appsList.filter(
    (a) =>
      (kind === 'all' || (kind === 'system') === a.system) &&
      (!needle || a.name.toLowerCase().includes(needle) || a.pkg.toLowerCase().includes(needle))
  );

  return (
    <FlatList
      data={data}
      keyExtractor={(a) => a.pkg}
      refreshing={busy}
      onRefresh={reload}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16, paddingBottom: 28 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 12 }}>
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Search apps..."
            icon="search"
            autoCapitalize="none"
          />
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Tag label="All" active={kind === 'all'} onPress={() => setKind('all')} />
              <Tag label="Installed" active={kind === 'user'} onPress={() => setKind('user')} />
              <Tag label="System" active={kind === 'system'} onPress={() => setKind('system')} />
            </Row>
            <Row style={{ gap: 6 }}>
              <Btn size="sm" kind="secondary" title="All on" onPress={() => all(true)} />
              <Btn size="sm" kind="secondary" title="All off" onPress={() => all(false)} />
            </Row>
          </Row>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="apps-outline"
          title="No apps found"
          subtitle="Pull down to refresh or clear search."
        />
      }
      renderItem={({ item: a }) => {
        const on = WG.isAppOn(cfg, a.pkg);
        const ao = cfg.alertOnly.includes(a.pkg);
        const n = rules.filter((r) => r.enabled && (r.apps.length === 0 || r.apps.includes(a.pkg))).length;
        const d = st.apps.find((x) => x.k === a.pkg)?.n ?? 0;
        const initial = (a.name.trim()[0] ?? '?').toUpperCase();
        return (
          <Card style={{ marginBottom: 8, padding: 11, opacity: on ? 1 : 0.58 }}>
            <Pressable
              onPress={() => router.push({ pathname: '/detail/[pkg]', params: { pkg: a.pkg } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 9,
                  backgroundColor: on ? C.accentSoft : C.cardAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={14} bold color={on ? C.accent : C.mute}>{initial}</T>
              </View>
              <View style={{ flex: 1 }}>
                <Row>
                  <T semi numberOfLines={1} style={{ flexShrink: 1 }}>{a.name}</T>
                  {ao ? <Badge label="Alert only" tone="warn" /> : null}
                </Row>
                <T color={C.mute} size={12}>{n} rules · {d} hits</T>
              </View>
              <Switch
                value={on}
                trackColor={{ false: C.line, true: C.accentSoft }}
                thumbColor={on ? C.accent : C.mute}
                onValueChange={(v) => {
                  const run = () => {
                    WG.setAppEnabled(a.pkg, v);
                    refresh();
                  };
                  if (!v) requireUnlock(run);
                  else run();
                }}
              />
              <Ionicons name="chevron-forward" size={16} color={C.mute} />
            </Pressable>
          </Card>
        );
      }}
    />
  );
}
