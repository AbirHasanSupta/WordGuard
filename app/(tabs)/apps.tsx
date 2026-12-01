import { useState } from 'react';
import { FlatList, Pressable, Switch, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { installedApps, loadApps } from '../../src/apps';
import { Btn, C, Row, T, Tag } from '../../src/ui';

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

  const data = installedApps().filter(
    (a) =>
      (kind === 'all' || (kind === 'system') === a.system) &&
      a.name.toLowerCase().includes(q.trim().toLowerCase())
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
        <View style={{ gap: 12, marginBottom: 12 }}>
          <TextInput
            value={q}
            onChangeText={setQ}
            placeholder="Search apps"
            placeholderTextColor={C.mute}
            autoCapitalize="none"
            style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: C.text }}
          />
          <Row>
            <Tag label="All" active={kind === 'all'} onPress={() => setKind('all')} />
            <Tag label="Installed" active={kind === 'user'} onPress={() => setKind('user')} />
            <Tag label="System" active={kind === 'system'} onPress={() => setKind('system')} />
          </Row>
          <Row>
            <Btn style={{ flex: 1 }} kind="ghost" title="All apps on" onPress={() => all(true)} />
            <Btn style={{ flex: 1 }} kind="ghost" title="All apps off" onPress={() => all(false)} />
          </Row>
          <T color={C.mute} size={12}>
            {data.length} apps. Pull down to refresh the list. Tap an app to manage its words.
          </T>
        </View>
      }
      renderItem={({ item: a }) => {
        const on = WG.isAppOn(cfg, a.pkg);
        const ao = cfg.alertOnly.includes(a.pkg);
        const n = rules.filter((r) => r.enabled && (r.apps.length === 0 || r.apps.includes(a.pkg))).length;
        const d = st.apps.find((x) => x.k === a.pkg)?.n ?? 0;
        return (
          <Pressable
            onPress={() => router.push({ pathname: '/detail/[pkg]', params: { pkg: a.pkg } })}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              paddingVertical: 12,
              borderBottomWidth: 1,
              borderBottomColor: C.line,
              opacity: on ? 1 : 0.55,
            }}
          >
            <View style={{ flex: 1 }}>
              <T bold>{a.name}</T>
              <T color={C.mute} size={12}>
                {n} words, {d} detections{ao ? ', alert only' : ''}
              </T>
            </View>
            <Switch
              value={on}
              onValueChange={(v) => {
                WG.setAppEnabled(a.pkg, v);
                refresh();
              }}
            />
          </Pressable>
        );
      }}
    />
  );
}
