import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import LockGate from '../../src/LockGate';
import { useLock } from '../../src/LockContext';
import { useToast } from '../../src/ToastContext';
import { useWG } from '../../src/useWG';
import {
  Badge,
  BottomSheet,
  Btn,
  C,
  Card,
  IconCircle,
  Input,
  Row,
  ScalePressable,
  SectionHeader,
  SegmentedControl,
  T,
  ToggleSwitch,
  Tone,
} from '../../src/ui';

type ToggleDef = {
  k: WG.BoolSetting;
  t: string;
  d: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone?: 'accent' | 'ok' | 'warn';
};

const engineToggles: ToggleDef[] = [
  {
    k: 'monitoring',
    t: 'Protection enabled',
    d: 'Master switch for real-time scanning across apps',
    icon: 'shield-checkmark-outline',
    tone: 'ok',
  },
  {
    k: 'keepAlive',
    t: 'Background keep-alive',
    d: 'Stay active even when swiped away from Recents',
    icon: 'infinite-outline',
  },
];

const behaviorToggles: ToggleDef[] = [
  {
    k: 'variations',
    t: 'Word variations',
    d: 'Automatically match -ing, -ed, -s, and -er suffixes',
    icon: 'sparkles-outline',
  },
  {
    k: 'cutFallback',
    t: 'Clipboard cut fallback',
    d: 'Use system cut action if direct text replacement fails',
    icon: 'cut-outline',
  },
];

const alertToggles: ToggleDef[] = [
  {
    k: 'notify',
    t: 'Match notifications',
    d: 'Show a local notification when a rule triggers',
    icon: 'notifications-outline',
  },
  {
    k: 'vibrate',
    t: 'Haptic vibration',
    d: 'Vibrate briefly when a match is detected',
    icon: 'phone-portrait-outline',
  },
];

const speeds: { label: string; hint: string; value: string; ms: number }[] = [
  { label: 'Fast', hint: '140ms', value: '140', ms: 140 },
  { label: 'Balanced', hint: '220ms', value: '220', ms: 220 },
  { label: 'Relaxed', hint: '350ms', value: '350', ms: 350 },
];

const retentions: { label: string; value: string; days: number }[] = [
  { label: 'Keep all', value: '0', days: 0 },
  { label: '30 days', value: '30', days: 30 },
  { label: '7 days', value: '7', days: 7 },
];

export default function Settings() {
  const { openPinSetup, lockNow, refreshLock } = useLock();
  const { showToast } = useToast();
  const [cfg, refresh] = useWG(WG.getSettings, 0);
  const [en] = useWG(WG.isEnabled);
  const [conn] = useWG(WG.isServiceConnected);
  const [notifOk] = useWG(WG.areNotificationsEnabled);
  const [battOk] = useWG(WG.isBatteryUnrestricted);
  const [maskInput, setMaskInput] = useState(cfg.replaceText);
  const [importOpen, setImportOpen] = useState(false);
  const [imp, setImp] = useState('');
  const version = Constants.expoConfig?.version ?? '2.0.0';

  useEffect(() => {
    setMaskInput(cfg.replaceText);
  }, [cfg.replaceText]);

  const exportRules = () => {
    const exported = WG.getRules().map(({ id, ...r }) => r);
    if (exported.length === 0) {
      showToast('No rules to export yet', 'warn');
      return;
    }
    Share.share({ message: JSON.stringify(exported, null, 2) });
  };

  const importPreview = useMemo(() => {
    if (!imp.trim()) return { status: 'empty' as const, valid: 0, dupes: 0, parsed: [] as WG.Rule[] };
    try {
      const data = JSON.parse(imp);
      if (!Array.isArray(data)) return { status: 'invalid' as const, valid: 0, dupes: 0, parsed: [] as WG.Rule[] };
      const have = new Set(WG.getRules().map((r) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',')));
      const parsed: WG.Rule[] = [];
      let dupes = 0;
      for (const x of data) {
        if (!x || typeof x.word !== 'string' || !x.word.trim()) continue;
        const apps: string[] = Array.isArray(x.apps) ? x.apps : [];
        const k = x.word.trim().toLowerCase() + '|' + [...apps].sort().join(',');
        if (have.has(k)) {
          dupes++;
          continue;
        }
        have.add(k);
        parsed.push({
          word: x.word.trim(),
          apps,
          mode: ['alert', 'restrict', 'both'].includes(x.mode) ? x.mode : 'both',
          misspell: !!x.misspell,
          variants: Array.isArray(x.variants) ? x.variants : [],
          enabled: x.enabled !== false,
        });
      }
      return { status: 'valid' as const, valid: parsed.length, dupes, parsed };
    } catch {
      return { status: 'invalid' as const, valid: 0, dupes: 0, parsed: [] as WG.Rule[] };
    }
  }, [imp]);

  const commitImport = () => {
    if (importPreview.status !== 'valid' || importPreview.valid === 0) return;
    for (const rule of importPreview.parsed) {
      WG.saveRule(rule);
    }
    const n = importPreview.valid;
    setImp('');
    setImportOpen(false);
    showToast(`Imported ${n} ${n === 1 ? 'rule' : 'rules'}`, 'ok');
  };

  const toggleLock = (v: boolean) => {
    if (v) {
      if (!cfg.hasPin) {
        openPinSetup(() => {
          WG.setSetting('lockEnabled', true);
          refreshLock();
          refresh();
        });
      } else {
        WG.setSetting('lockEnabled', true);
        refreshLock();
        refresh();
        showToast('Security lock enabled', 'ok');
      }
    } else {
      WG.setSetting('lockEnabled', false);
      refreshLock();
      refresh();
      showToast('Security lock disabled', 'warn');
    }
  };

  const permRows: {
    label: string;
    subtitle: string;
    status: string;
    tone: Tone;
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
  }[] = [
    {
      label: 'Accessibility Service',
      subtitle: 'Reads and filters active text fields',
      status: en && conn ? 'Connected' : en ? 'Disconnected' : 'Off',
      tone: en && conn ? 'ok' : en ? 'warn' : 'bad',
      icon: 'accessibility-outline',
      onPress: WG.openAccessibility,
    },
    {
      label: 'Notifications',
      subtitle: 'Required for match alerts & status',
      status: notifOk ? 'Allowed' : 'Blocked',
      tone: notifOk ? 'ok' : 'warn',
      icon: 'notifications-outline',
      onPress: WG.openAppInfo,
    },
    {
      label: 'Battery Optimization',
      subtitle: 'Keep background service unrestricted',
      status: battOk ? 'Unrestricted' : 'Optimized',
      tone: battOk ? 'ok' : 'warn',
      icon: 'battery-charging-outline',
      onPress: WG.openBattery,
    },
    {
      label: 'App Info & Restricted Settings',
      subtitle: 'Unlock Accessibility for sideloaded APKs',
      status: 'Open',
      tone: 'accent',
      icon: 'information-circle-outline',
      onPress: WG.openAppInfo,
    },
  ];

  const maskHits = cfg.replaceAction === 'mask' && maskInput.trim() ? WG.testText(maskInput) : [];

  const renderToggleRow = (r: ToggleDef, idx: number) => (
    <View key={r.k}>
      {idx > 0 ? <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} /> : null}
      <Row style={{ justifyContent: 'space-between' }}>
        <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
          <IconCircle
            icon={r.icon}
            tone={cfg[r.k] ? (r.tone ?? 'accent') : 'mute'}
            size={36}
            iconSize={17}
          />
          <View style={{ flex: 1 }}>
            <T semi>{r.t}</T>
            <T color={C.mute} size={12} style={{ marginTop: 1 }}>{r.d}</T>
          </View>
        </Row>
        <ToggleSwitch
          value={Boolean(cfg[r.k])}
          tone={r.tone ?? 'accent'}
          onValueChange={(v) => {
            WG.setSetting(r.k, v);
            refresh();
          }}
        />
      </Row>
    </View>
  );

  return (
    <LockGate>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Protection Engine */}
        <SectionHeader title="Protection Engine" />
        <Card>
          {engineToggles.map((r, idx) => renderToggleRow(r, idx))}

          <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />
          <T size={13} semi style={{ marginBottom: 8 }}>Typing response speed</T>
          <SegmentedControl
            value={String(cfg.delayMs)}
            onChange={(val) => {
              WG.setDelayMs(Number(val));
              refresh();
            }}
            options={speeds.map((s) => ({ label: s.label, hint: s.hint, value: s.value }))}
          />
        </Card>

        {/* Filtering & Replacement */}
        <SectionHeader title="Filtering & Replacement" />
        <Card>
          <T size={13} semi style={{ marginBottom: 8 }}>When a word is restricted</T>
          <SegmentedControl
            value={cfg.replaceAction}
            onChange={(val) => {
              WG.setStringSetting('replaceAction', val);
              refresh();
            }}
            options={[
              { label: 'Delete Word', value: 'delete', icon: 'backspace-outline' },
              { label: 'Mask / Replace', value: 'mask', icon: 'eye-off-outline' },
            ]}
          />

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
                onBlur={() => {
                  if (!maskInput.trim()) {
                    setMaskInput('****');
                    WG.setStringSetting('replaceText', '****');
                    refresh();
                  }
                }}
                placeholder="****"
                icon="text-outline"
                maxLength={32}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {maskHits.length > 0 ? (
                <T size={11.5} color={C.warn} style={{ marginTop: 5 }}>
                  Note: replacement text matches rule &quot;{maskHits[0]}&quot;.
                </T>
              ) : (
                <T size={11.5} color={C.mute} style={{ marginTop: 5 }}>
                  Restricted words will be replaced with &quot;{maskInput || '****'}&quot;.
                </T>
              )}
            </View>
          ) : null}

          <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />
          {behaviorToggles.map((r, idx) => renderToggleRow(r, idx))}
        </Card>

        {/* Alerts & Privacy */}
        <SectionHeader title="Alerts & Privacy" />
        <Card>
          {alertToggles.map((r, idx) => renderToggleRow(r, idx))}

          <View style={{ height: 1, backgroundColor: C.line, marginVertical: 14 }} />
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
              <IconCircle
                icon="document-text-outline"
                tone={cfg.logHistory ? 'accent' : 'mute'}
                size={36}
                iconSize={17}
              />
              <View style={{ flex: 1 }}>
                <T semi>Save detection history</T>
                <T color={C.mute} size={12}>Turn off to never store matched word logs</T>
              </View>
            </Row>
            <ToggleSwitch
              value={cfg.logHistory}
              onValueChange={(v) => {
                WG.setSetting('logHistory', v);
                refresh();
              }}
            />
          </Row>

          {cfg.logHistory ? (
            <View style={{ marginTop: 14 }}>
              <T size={12} color={C.mute} style={{ marginBottom: 8 }}>Auto-delete records older than</T>
              <SegmentedControl
                value={String(cfg.historyRetentionDays)}
                onChange={(val) => {
                  WG.setIntSetting('historyRetentionDays', Number(val));
                  refresh();
                }}
                options={retentions.map((r) => ({ label: r.label, value: r.value }))}
              />
            </View>
          ) : null}
        </Card>

        {/* Security Vault */}
        <SectionHeader title="Security Vault" />
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
              <IconCircle
                icon="lock-closed-outline"
                tone={cfg.lockEnabled ? 'ok' : 'mute'}
                size={36}
                iconSize={17}
              />
              <View style={{ flex: 1 }}>
                <T semi>Lock Rules &amp; Settings</T>
                <T color={C.mute} size={12}>Require PIN or biometrics to pause or edit</T>
              </View>
            </Row>
            <ToggleSwitch value={cfg.lockEnabled} tone="ok" onValueChange={toggleLock} />
          </Row>

          {cfg.lockEnabled ? (
            <View style={{ marginTop: 14, gap: 12 }}>
              <View style={{ height: 1, backgroundColor: C.line }} />
              <Row style={{ justifyContent: 'space-between' }}>
                <Row style={{ flex: 1, gap: 11, paddingRight: 10 }}>
                  <IconCircle
                    icon="finger-print-outline"
                    tone={cfg.lockBiometric ? 'accent' : 'mute'}
                    size={36}
                    iconSize={17}
                  />
                  <View style={{ flex: 1 }}>
                    <T semi>Fingerprint / Biometrics</T>
                    <T size={12} color={C.mute}>Allow device biometrics alongside PIN</T>
                  </View>
                </Row>
                <ToggleSwitch
                  value={cfg.lockBiometric}
                  onValueChange={(v) => {
                    WG.setSetting('lockBiometric', v);
                    refresh();
                  }}
                />
              </Row>
              <Row style={{ gap: 8 }}>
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
                  title="Lock Now"
                  onPress={lockNow}
                />
              </Row>
            </View>
          ) : null}
        </Card>

        {/* System Health & Permissions */}
        <SectionHeader title="System Health & Permissions" />
        <Card style={{ paddingVertical: 6 }}>
          {permRows.map((p, idx) => (
            <Pressable
              key={p.label}
              onPress={p.onPress}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingVertical: 12,
                borderTopWidth: idx ? 1 : 0,
                borderTopColor: C.line,
                opacity: pressed ? 0.72 : 1,
              })}
            >
              <Row style={{ flex: 1, gap: 11, paddingRight: 8 }}>
                <IconCircle icon={p.icon} tone={p.tone} size={34} iconSize={16} />
                <View style={{ flex: 1 }}>
                  <T semi>{p.label}</T>
                  <T size={11.5} color={C.mute}>{p.subtitle}</T>
                </View>
              </Row>
              <Row style={{ gap: 6 }}>
                <Badge label={p.status} tone={p.tone} />
                <Ionicons name="chevron-forward" size={16} color={C.dim} />
              </Row>
            </Pressable>
          ))}
        </Card>

        {/* Backup & Restore */}
        <SectionHeader title="Backup & Restore" />
        <Card style={{ paddingVertical: 6 }}>
          <ScalePressable onPress={exportRules}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
              <Row style={{ flex: 1, gap: 11 }}>
                <IconCircle icon="share-outline" tone="accent" size={34} iconSize={16} />
                <View style={{ flex: 1 }}>
                  <T semi>Export Rules</T>
                  <T size={11.5} color={C.mute}>Share rules backup as JSON</T>
                </View>
              </Row>
              <Ionicons name="chevron-forward" size={16} color={C.dim} />
            </Row>
          </ScalePressable>

          <View style={{ height: 1, backgroundColor: C.line }} />

          <ScalePressable onPress={() => setImportOpen(true)}>
            <Row style={{ justifyContent: 'space-between', paddingVertical: 12 }}>
              <Row style={{ flex: 1, gap: 11 }}>
                <IconCircle icon="download-outline" tone="violet" size={34} iconSize={16} />
                <View style={{ flex: 1 }}>
                  <T semi>Import Rules</T>
                  <T size={11.5} color={C.mute}>Restore or merge rules from JSON</T>
                </View>
              </Row>
              <Ionicons name="chevron-forward" size={16} color={C.dim} />
            </Row>
          </ScalePressable>
        </Card>

        <T color={C.dim} size={12} style={{ textAlign: 'center', marginTop: 8 }}>
          WordGuard v{version} · 100% On-Device · Zero Network Access
        </T>
      </ScrollView>

      {/* Import JSON Bottom Sheet */}
      <BottomSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        title="Import Rules"
        subtitle="Paste an exported WordGuard JSON array below"
        footer={
          <Row style={{ gap: 10 }}>
            {imp.length > 0 ? (
              <Btn kind="ghost" title="Clear" onPress={() => setImp('')} />
            ) : (
              <Btn style={{ flex: 1 }} kind="secondary" title="Cancel" onPress={() => setImportOpen(false)} />
            )}
            <Btn
              style={{ flex: 1.5 }}
              icon="download-outline"
              title={
                importPreview.status === 'valid' && importPreview.valid > 0
                  ? `Import ${importPreview.valid} ${importPreview.valid === 1 ? 'Rule' : 'Rules'}`
                  : 'Import'
              }
              disabled={importPreview.status !== 'valid' || importPreview.valid === 0}
              onPress={commitImport}
            />
          </Row>
        }
      >
        <View style={{ gap: 12 }}>
          <TextInput
            value={imp}
            onChangeText={setImp}
            placeholder='[{"word":"example","mode":"both","misspell":true,"variants":[],"apps":[]}]'
            placeholderTextColor={C.dim}
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              backgroundColor: C.cardAlt,
              borderWidth: 1,
              borderColor:
                importPreview.status === 'invalid'
                  ? C.badBorder
                  : importPreview.status === 'valid'
                  ? C.okBorder
                  : C.line,
              borderRadius: 14,
              padding: 12,
              color: C.text,
              fontSize: 13,
              minHeight: 130,
              textAlignVertical: 'top',
            }}
          />

          {importPreview.status === 'invalid' ? (
            <Badge icon="close-circle-outline" label="Invalid JSON array format" tone="bad" />
          ) : importPreview.status === 'valid' ? (
            <Row style={{ flexWrap: 'wrap', gap: 6 }}>
              <Badge
                icon="checkmark-circle-outline"
                label={`${importPreview.valid} new ${importPreview.valid === 1 ? 'rule' : 'rules'} ready`}
                tone={importPreview.valid > 0 ? 'ok' : 'warn'}
              />
              {importPreview.dupes > 0 ? (
                <Badge label={`${importPreview.dupes} duplicates skipped`} tone="mute" />
              ) : null}
            </Row>
          ) : (
            <T size={12} color={C.mute}>Duplicate rules are automatically skipped during import.</T>
          )}
        </View>
      </BottomSheet>
    </LockGate>
  );
}
