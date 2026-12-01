import { useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { Badge, Btn, C, Card, Chip, Row, T } from '../../src/ui';

type Key = Exclude<keyof WG.Settings, 'pausedUntil' | 'delayMs'>;

const toggles: { k: Key; t: string; d: string }[] = [
  { k: 'monitoring', t: 'Protection enabled', d: 'Master switch for all apps' },
  { k: 'keepAlive', t: 'Background keep-alive', d: 'Stay active when closed from Recents' },
  { k: 'variations', t: 'Word variations', d: 'Match -ing, -ed, -s, -er endings' },
  { k: 'cutFallback', t: 'Cut fallback', d: 'Use cut if direct edit fails' },
  { k: 'notify', t: 'Notifications', d: 'Alert when a word matches' },
  { k: 'vibrate', t: 'Vibration', d: 'Vibrate on match' },
];

const speeds: { label: string; ms: number }[] = [
  { label: 'Instant (60ms)', ms: 60 },
  { label: 'Fast (90ms)', ms: 90 },
  { label: 'Relaxed (180ms)', ms: 180 },
];

export default function Settings() {
  const [cfg, refresh] = useWG(WG.getSettings, 0);
  const [en] = useWG(WG.isEnabled);
  const [conn] = useWG(WG.isServiceConnected);
  const [notifOk] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [imp, setImp] = useState('');
  const version = Constants.expoConfig?.version ?? '1.0.0';

  const exportRules = () =>
    Share.share({ message: JSON.stringify(WG.getRules().map(({ id, ...r }) => r)) });

  const importRules = () => {
    try {
      const data = JSON.parse(imp);
      if (!Array.isArray(data)) throw new Error();
      const have = new Set(WG.getRules().map((r) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',')));
      let n = 0;
      for (const x of data) {
        if (!x || typeof x.word !== 'string' || !x.word.trim()) continue;
        const apps: string[] = Array.isArray(x.apps) ? x.apps : [];
        const k = x.word.trim().toLowerCase() + '|' + [...apps].sort().join(',');
        if (have.has(k)) continue;
        have.add(k);
        WG.saveRule({
          word: x.word.trim(),
          apps,
          mode: ['alert', 'restrict', 'both'].includes(x.mode) ? x.mode : 'both',
          misspell: !!x.misspell,
          variants: Array.isArray(x.variants) ? x.variants : [],
          enabled: x.enabled !== false,
        });
        n++;
      }
      setImp('');
      Alert.alert(`Imported ${n} ${n === 1 ? 'rule' : 'rules'}`);
    } catch {
      Alert.alert('Invalid JSON');
    }
  };

  const permRows: { label: string; status: string; tone: 'ok' | 'warn' | 'bad' | 'accent'; onPress: () => void }[] = [
    {
      label: 'Accessibility Service',
      status: en && conn ? 'Connected' : en ? 'Disconnected' : 'Off',
      tone: en && conn ? 'ok' : en ? 'warn' : 'bad',
      onPress: WG.openAccessibility,
    },
    {
      label: 'Notifications',
      status: notifOk ? 'Allowed' : 'Blocked',
      tone: notifOk ? 'ok' : 'warn',
      onPress: WG.openAppInfo,
    },
    {
      label: 'Battery',
      status: battOk ? 'Unrestricted' : 'Optimized',
      tone: battOk ? 'ok' : 'warn',
      onPress: WG.openBattery,
    },
    {
      label: 'App Info & Restricted Settings',
      status: 'Open',
      tone: 'accent',
      onPress: WG.openAppInfo,
    },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
      <Card>
        {toggles.map((r, idx) => (
          <Row key={r.k} style={{ justifyContent: 'space-between', marginTop: idx ? 12 : 0 }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T semi>{r.t}</T>
              <T color={C.mute} size={12}>{r.d}</T>
            </View>
            <Switch
              value={cfg[r.k]}
              trackColor={{ false: C.line, true: C.accentSoft }}
              thumbColor={cfg[r.k] ? C.accent : C.mute}
              onValueChange={(v) => {
                WG.setSetting(r.k, v);
                refresh();
              }}
            />
          </Row>
        ))}

        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />
        <T semi style={{ marginBottom: 8 }}>Typing response speed</T>
        <Row>
          {speeds.map((p) => (
            <Chip
              key={p.ms}
              label={p.label}
              active={cfg.delayMs === p.ms}
              onPress={() => {
                WG.setDelayMs(p.ms);
                refresh();
              }}
            />
          ))}
        </Row>
      </Card>

      <Card style={{ gap: 2, paddingVertical: 8 }}>
        {permRows.map((p, idx) => (
          <Pressable
            key={p.label}
            onPress={p.onPress}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingVertical: 11,
              borderTopWidth: idx ? 1 : 0,
              borderTopColor: C.line,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <T semi>{p.label}</T>
            <Row style={{ gap: 6 }}>
              <Badge label={p.status} tone={p.tone} />
              <Ionicons name="chevron-forward" size={16} color={C.mute} />
            </Row>
          </Pressable>
        ))}
      </Card>

      <Card>
        <T semi>Backup & Restore</T>
        <Row style={{ marginTop: 10 }}>
          <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="share-outline" title="Export rules" onPress={exportRules} />
        </Row>
        <TextInput
          value={imp}
          onChangeText={setImp}
          placeholder="Paste exported JSON..."
          placeholderTextColor={C.mute}
          multiline
          style={{
            backgroundColor: C.cardAlt,
            borderWidth: 1,
            borderColor: C.line,
            borderRadius: 10,
            padding: 10,
            color: C.text,
            marginTop: 10,
            minHeight: 62,
            textAlignVertical: 'top',
          }}
        />
        <Btn style={{ marginTop: 8 }} size="sm" kind="secondary" icon="download-outline" title="Import rules" onPress={importRules} />
      </Card>

      <T color={C.mute} size={12} style={{ textAlign: 'center', marginTop: 4 }}>
        WordGuard v{version} · Runs 100% on-device
      </T>
    </ScrollView>
  );
}
