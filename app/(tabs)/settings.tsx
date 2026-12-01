import { useState } from 'react';
import { Alert, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { Badge, Btn, C, Card, Chip, Row, SectionHeader, T } from '../../src/ui';

type Key = Exclude<keyof WG.Settings, 'pausedUntil' | 'delayMs'>;

const protectionRows: { k: Key; t: string; d: string }[] = [
  { k: 'monitoring', t: 'Master protection', d: 'Enable or pause WordGuard across all apps' },
  { k: 'keepAlive', t: 'Background service & notification', d: 'Keeps WordGuard running in background even when closed from Recents' },
  { k: 'variations', t: 'Word variations', d: 'Also match endings like -ing, -ed, -s, -er' },
  { k: 'cutFallback', t: 'Cut fallback', d: 'If direct removal fails, select and cut text (uses clipboard)' },
];

const alertRows: { k: Key; t: string; d: string }[] = [
  { k: 'notify', t: 'Notifications', d: 'Show an alert notification when a rule triggers' },
  { k: 'vibrate', t: 'Vibration', d: 'Haptic pulse when a restricted word is caught' },
];

const speedPresets: { label: string; ms: number; hint: string }[] = [
  { label: 'Instant (60ms)', ms: 60, hint: 'Fastest block before Send — best for strict restriction.' },
  { label: 'Fast (90ms)', ms: 90, hint: 'Recommended balance of speed and smooth typing.' },
  { label: 'Relaxed (180ms)', ms: 180, hint: 'Extra typing buffer for short root words.' },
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
      Alert.alert('Import complete', `Added ${n} new ${n === 1 ? 'rule' : 'rules'}.`);
    } catch {
      Alert.alert('Invalid import text', 'Please paste a valid JSON array exported from WordGuard.');
    }
  };

  const renderToggle = (r: { k: Key; t: string; d: string }, idx: number) => (
    <Row key={r.k} style={{ justifyContent: 'space-between', marginTop: idx ? 14 : 0 }}>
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
  );

  const activePreset = speedPresets.find((p) => p.ms === cfg.delayMs) ?? speedPresets[1];

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <SectionHeader title="Protection & Speed" />
      <Card>
        {protectionRows.map(renderToggle)}
        <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />
        <T semi>Restriction speed</T>
        <T size={12} color={C.mute} style={{ marginTop: 2 }}>
          Completed words (after space, paste, or button tap) remove in 0ms. This sets the delay for words typed right at the cursor:
        </T>
        <Row style={{ marginTop: 10 }}>
          {speedPresets.map((p) => (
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
        <T size={12} color={C.mute} style={{ marginTop: 6 }}>{activePreset.hint}</T>
      </Card>

      <SectionHeader title="Alerts" />
      <Card>{alertRows.map(renderToggle)}</Card>

      <SectionHeader title="Permissions & System Health" />
      <Card style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <T semi>Accessibility Service</T>
          <Badge
            label={en && conn ? 'Connected' : en ? 'Disconnected' : 'Disabled'}
            tone={en && conn ? 'ok' : en ? 'warn' : 'bad'}
          />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T semi>Notifications</T>
          <Badge label={notifOk ? 'Allowed' : 'Blocked'} tone={notifOk ? 'ok' : 'warn'} />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <T semi>Battery Optimization</T>
          <Badge label={battOk ? 'Unrestricted' : 'Optimized'} tone={battOk ? 'ok' : 'warn'} />
        </Row>
        <View style={{ gap: 8, marginTop: 4 }}>
          <Btn size="sm" kind="secondary" icon="shield-outline" title="Allow restricted settings (App Info)" onPress={WG.openAppInfo} />
          <Btn size="sm" kind="secondary" icon="accessibility-outline" title="Accessibility settings" onPress={WG.openAccessibility} />
          <Btn size="sm" kind="secondary" icon="battery-charging-outline" title="Battery optimization settings" onPress={WG.openBattery} />
        </View>
        <View style={{ backgroundColor: C.cardAlt, borderRadius: 10, padding: 10, marginTop: 4 }}>
          <T size={12} bold color={C.text}>About Android sideload & Play Protect prompts</T>
          <T size={12} color={C.mute} style={{ marginTop: 3, lineHeight: 17 }}>
            Because WordGuard uses Android&apos;s Accessibility Service to read typed text locally, Android 13+ blocks accessibility toggles on sideloaded APKs until you open App Info → ⋮ menu → &quot;Allow restricted settings&quot;, and set Battery to Unrestricted so the service keeps running after device restarts.
          </T>
        </View>
      </Card>

      <SectionHeader title="Backup & Restore" />
      <Card>
        <Btn kind="secondary" icon="share-outline" title="Export rules JSON" onPress={exportRules} />
        <TextInput
          value={imp}
          onChangeText={setImp}
          placeholder="Paste exported rules JSON here..."
          placeholderTextColor={C.mute}
          multiline
          style={{
            backgroundColor: C.cardAlt,
            borderWidth: 1,
            borderColor: C.line,
            borderRadius: 10,
            padding: 12,
            color: C.text,
            marginTop: 12,
            minHeight: 74,
            textAlignVertical: 'top',
          }}
        />
        <Btn style={{ marginTop: 8 }} kind="secondary" icon="download-outline" title="Import rules" onPress={importRules} />
      </Card>

      <SectionHeader title="Privacy & About" />
      <Card>
        <T semi>100% On-Device Privacy</T>
        <T color={C.mute} size={13} style={{ marginTop: 4, lineHeight: 19 }}>
          Everything runs locally on your device. Typed text is never sent anywhere or saved. Only the matched rule word, app package, action, and timestamp are recorded.
        </T>
        <T color={C.mute} size={12} style={{ marginTop: 10 }}>
          WordGuard v{version}
        </T>
      </Card>
    </ScrollView>
  );
}
