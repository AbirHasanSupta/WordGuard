import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, Share, Switch, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import LockGate from '../../src/LockGate';
import { useLock } from '../../src/LockContext';
import { useWG } from '../../src/useWG';
import { Badge, Btn, C, Card, Chip, Input, Row, T } from '../../src/ui';

const toggles: { k: WG.BoolSetting; t: string; d: string }[] = [
  { k: 'monitoring', t: 'Protection enabled', d: 'Master switch for all apps' },
  { k: 'keepAlive', t: 'Background keep-alive', d: 'Stay active when closed from Recents' },
  { k: 'variations', t: 'Word variations', d: 'Match -ing, -ed, -s, -er endings' },
  { k: 'cutFallback', t: 'Cut fallback', d: 'Use cut if direct edit fails' },
  { k: 'notify', t: 'Notifications', d: 'Alert when a word matches' },
  { k: 'vibrate', t: 'Vibration', d: 'Vibrate on match' },
];

const speeds: { label: string; ms: number }[] = [
  { label: 'Fast (140ms)', ms: 140 },
  { label: 'Balanced (220ms)', ms: 220 },
  { label: 'Relaxed (350ms)', ms: 350 },
];

const retentions: { label: string; days: number }[] = [
  { label: 'Keep all', days: 0 },
  { label: '30 days', days: 30 },
  { label: '7 days', days: 7 },
];

export default function Settings() {
  const { openPinSetup, lockNow } = useLock();
  const [cfg, refresh] = useWG(WG.getSettings, 0);
  const [en] = useWG(WG.isEnabled);
  const [conn] = useWG(WG.isServiceConnected);
  const [notifOk] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [maskInput, setMaskInput] = useState(cfg.replaceText);
  const [imp, setImp] = useState('');
  const version = Constants.expoConfig?.version ?? '1.1.0';

  useEffect(() => {
    setMaskInput(cfg.replaceText);
  }, [cfg.replaceText]);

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

  const toggleLock = (v: boolean) => {
    if (v) {
      if (!cfg.hasPin) {
        openPinSetup(() => {
          WG.setSetting('lockEnabled', true);
          refresh();
        });
      } else {
        WG.setSetting('lockEnabled', true);
        refresh();
      }
    } else {
      WG.setSetting('lockEnabled', false);
      refresh();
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

  const maskHits = cfg.replaceAction === 'mask' && maskInput.trim() ? WG.testText(maskInput) : [];

  return (
    <LockGate>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
        <Card>
          {toggles.map((r, idx) => (
            <Row key={r.k} style={{ justifyContent: 'space-between', marginTop: idx ? 12 : 0 }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <T semi>{r.t}</T>
                <T color={C.mute} size={12}>{r.d}</T>
              </View>
              <Switch
                value={Boolean(cfg[r.k])}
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
          <T semi style={{ marginBottom: 8 }}>When a word is restricted</T>
          <Row>
            <Chip
              label="Delete word"
              active={cfg.replaceAction === 'delete'}
              onPress={() => {
                WG.setStringSetting('replaceAction', 'delete');
                refresh();
              }}
            />
            <Chip
              label="Mask / Replace"
              active={cfg.replaceAction === 'mask'}
              onPress={() => {
                WG.setStringSetting('replaceAction', 'mask');
                refresh();
              }}
            />
          </Row>
          {cfg.replaceAction === 'mask' ? (
            <View style={{ marginTop: 10 }}>
              <Input
                value={maskInput}
                onChangeText={(txt) => {
                  setMaskInput(txt);
                  if (txt.length > 0) WG.setStringSetting('replaceText', txt);
                }}
                onEndEditing={() => {
                  const next = maskInput.trim() ? maskInput : '****';
                  setMaskInput(next);
                  WG.setStringSetting('replaceText', next);
                  refresh();
                }}
                placeholder="****"
                maxLength={32}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {maskHits.length > 0 ? (
                <T size={11} color={C.warn} style={{ marginTop: 4 }}>
                  Note: replacement matches rule &quot;{maskHits[0]}&quot;.
                </T>
              ) : (
                <T size={11} color={C.mute} style={{ marginTop: 4 }}>
                  Replaces restricted words with &quot;{maskInput || '****'}&quot; instead of deleting.
                </T>
              )}
            </View>
          ) : null}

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

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T semi>Save detection history</T>
              <T color={C.mute} size={12}>Turn off to never log matched words</T>
            </View>
            <Switch
              value={cfg.logHistory}
              trackColor={{ false: C.line, true: C.accentSoft }}
              thumbColor={cfg.logHistory ? C.accent : C.mute}
              onValueChange={(v) => {
                WG.setSetting('logHistory', v);
                refresh();
              }}
            />
          </Row>
          {cfg.logHistory ? (
            <View style={{ marginTop: 12 }}>
              <T size={12} color={C.mute} style={{ marginBottom: 6 }}>Auto-delete older than</T>
              <Row>
                {retentions.map((r) => (
                  <Chip
                    key={r.days}
                    label={r.label}
                    active={cfg.historyRetentionDays === r.days}
                    onPress={() => {
                      WG.setIntSetting('historyRetentionDays', r.days);
                      refresh();
                    }}
                  />
                ))}
              </Row>
            </View>
          ) : null}
        </Card>

        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, paddingRight: 10 }}>
              <T semi>Lock Rules &amp; Settings</T>
              <T color={C.mute} size={12}>Require PIN or fingerprint to pause or edit rules</T>
            </View>
            <Switch
              value={cfg.lockEnabled}
              trackColor={{ false: C.line, true: C.accentSoft }}
              thumbColor={cfg.lockEnabled ? C.accent : C.mute}
              onValueChange={toggleLock}
            />
          </Row>
          {cfg.lockEnabled ? (
            <View style={{ marginTop: 12, gap: 10 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T semi>Fingerprint / Biometrics</T>
                <Switch
                  value={cfg.lockBiometric}
                  trackColor={{ false: C.line, true: C.accentSoft }}
                  thumbColor={cfg.lockBiometric ? C.accent : C.mute}
                  onValueChange={(v) => {
                    WG.setSetting('lockBiometric', v);
                    refresh();
                  }}
                />
              </Row>
              <Row>
                <Btn
                  style={{ flex: 1 }}
                  size="sm"
                  kind="secondary"
                  icon="key-outline"
                  title={cfg.hasPin ? 'Change PIN' : 'Set PIN'}
                  onPress={() => openPinSetup(() => refresh())}
                />
                <Btn
                  size="sm"
                  kind="secondary"
                  icon="lock-closed-outline"
                  title="Lock now"
                  onPress={lockNow}
                />
              </Row>
            </View>
          ) : null}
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
          <T semi>Backup &amp; Restore</T>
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
    </LockGate>
  );
}
