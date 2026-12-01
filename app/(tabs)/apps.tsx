import { useState } from 'react';
import { FlatList, Pressable, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { installedApps, loadApps } from '../../src/apps';
import { Badge, Btn, C, Card, EmptyState, Input, Row, T, Tag } from '../../src/ui';

export default function Apps() {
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

  const all = (v: boolean) => {
    WG.setAllApps(v);
    refresh();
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
      contentContainerStyle={{ padding: 16 }}
      ListHeaderComponent={
        <View style={{ gap: 10, marginBottom: 12 }}>
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Search apps or package name"
            icon="search"
            autoCapitalize="none"
          />
          <Row>
            <Tag label={`All (${appsList.length})`} active={kind === 'all'} onPress={() => setKind('all')} />
            <Tag
              label={`Installed (${appsList.filter((a) => !a.system).length})`}
              active={kind === 'user'}
              onPress={() => setKind('user')}
            />
            <Tag
              label={`System (${appsList.filter((a) => a.system).length})`}
              active={kind === 'system'}
              onPress={() => setKind('system')}
            />
          </Row>
          <Row>
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="checkmark-done-outline" title="Enable all" onPress={() => all(true)} />
            <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="close-circle-outline" title="Disable all" onPress={() => all(false)} />
          </Row>
          <T color={C.mute} size={12}>
            Showing {data.length} apps. Pull down to refresh. Tap an app for per-app rules.
          </T>
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="apps-outline"
          title="No apps found"
          subtitle="Try clearing your search filter or pull down to refresh installed apps."
        />
      }
      renderItem={({ item: a }) => {
        const on = WG.isAppOn(cfg, a.pkg);
        const ao = cfg.alertOnly.includes(a.pkg);
        const n = rules.filter((r) => r.enabled && (r.apps.length === 0 || r.apps.includes(a.pkg))).length;
        const d = st.apps.find((x) => x.k === a.pkg)?.n ?? 0;
        const initial = (a.name.trim()[0] ?? '?').toUpperCase();
        return (
          <Card style={{ marginBottom: 8, padding: 12, opacity: on ? 1 : 0.6 }}>
            <Pressable
              onPress={() => router.push({ pathname: '/detail/[pkg]', params: { pkg: a.pkg } })}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 10,
                  backgroundColor: on ? C.accentSoft : C.cardAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={16} bold color={on ? C.accent : C.mute}>{initial}</T>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Row>
                  <T semi numberOfLines={1} style={{ flexShrink: 1 }}>{a.name}</T>
                  {ao ? <Badge label="Alert only" tone="warn" /> : null}
                </Row>
                <T color={C.mute} size={12}>
                  {n} {n === 1 ? 'rule' : 'rules'} · {d} {d === 1 ? 'detection' : 'detections'}
                </T>
              </View>
              <Switch
                value={on}
                trackColor={{ false: C.line, true: C.accentSoft }}
                thumbColor={on ? C.accent : C.mute}
                onValueChange={(v) => {
                  WG.setAppEnabled(a.pkg, v);
                  refresh();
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
