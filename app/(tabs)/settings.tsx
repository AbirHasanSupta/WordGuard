import { useState } from 'react';
import { Alert, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { Btn, C, Card, Row, T } from '../../src/ui';

type Key = Exclude<keyof WG.Settings, 'pausedUntil'>;

const rows: { k: Key; t: string; d: string }[] = [
  { k: 'monitoring', t: 'Monitoring', d: 'Master switch for all apps' },
  { k: 'notify', t: 'Notifications', d: 'Show a notification on detection' },
  { k: 'vibrate', t: 'Vibration', d: 'Vibrate on detection' },
  { k: 'variations', t: 'Word variations', d: 'Also match endings like -ing, -ed, -s, -er' },
  { k: 'cutFallback', t: 'Cut fallback', d: 'If direct removal fails, select and cut the word. Overwrites clipboard.' },
];

export default function Settings() {
  const [cfg, refresh] = useWG(WG.getSettings, 0);
  const [en] = useWG(WG.isEnabled);
  const [notifOk] = useWG(WG.areNotificationsEnabled);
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
      Alert.alert(`Imported ${n} rules`);
    } catch {
      Alert.alert('Invalid import text');
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Card>
        {rows.map((r, i) => (
          <Row key={r.k} style={{ justifyContent: 'space-between', marginTop: i ? 14 : 0 }}>
            <View style={{ flex: 1 }}>
              <T bold>{r.t}</T>
              <T color={C.mute} size={12}>{r.d}</T>
            </View>
            <Switch
              value={cfg[r.k]}
              onValueChange={(v) => {
                WG.setSetting(r.k, v);
                refresh();
              }}
            />
          </Row>
        ))}
      </Card>

      <Card>
        <T bold>Setup</T>
        <T color={en ? C.ok : C.bad} style={{ marginTop: 4 }}>
          Accessibility service {en ? 'enabled' : 'disabled'}
        </T>
        <T color={notifOk ? C.ok : C.warn} style={{ marginTop: 2 }}>
          Notifications {notifOk ? 'allowed' : 'blocked in system settings'}
        </T>
        <View style={{ gap: 8, marginTop: 12 }}>
          <Btn kind="ghost" title="Allow restricted settings" onPress={WG.openAppInfo} />
          <Btn kind="ghost" title="Accessibility settings" onPress={WG.openAccessibility} />
          <Btn kind="ghost" title="Battery optimization" onPress={WG.openBattery} />
        </View>
      </Card>

      <Card>
        <T bold>Backup rules</T>
        <Btn style={{ marginTop: 12 }} kind="ghost" title="Export rules" onPress={exportRules} />
        <TextInput
          value={imp}
          onChangeText={setImp}
          placeholder="Paste exported rules here"
          placeholderTextColor={C.mute}
          multiline
          style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, padding: 12, color: C.text, marginTop: 12, minHeight: 70 }}
        />
        <Btn style={{ marginTop: 8 }} kind="ghost" title="Import rules" onPress={importRules} />
      </Card>

      <Card>
        <T bold>Privacy</T>
        <T color={C.mute} style={{ marginTop: 4 }}>
          Everything runs on this device. Typed text is never sent anywhere or saved. Only the matched rule word, app and time are recorded.
        </T>
        <T color={C.mute} size={12} style={{ marginTop: 8 }}>
          WordGuard v{version}
        </T>
      </Card>
    </ScrollView>
  );
}
