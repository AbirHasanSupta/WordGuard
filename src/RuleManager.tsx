import { useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { useToast } from './ToastContext';
import { useWG } from './useWG';
import { appName } from './apps';
import AppPicker from './AppPicker';
import {
  Badge,
  BottomSheet,
  Btn,
  C,
  Card,
  ConfirmModal,
  EmptyState,
  Input,
  Row,
  ScalePressable,
  SectionHeader,
  SegmentedControl,
  T,
  Tag,
  ToggleSwitch,
  Tone,
} from './ui';

const blank = { word: '', variants: '', mode: 'both' as WG.Mode, misspell: true, apps: [] as string[] };
const key = (r: { word: string; apps: string[] }) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',');

const modeMeta: Record<WG.Mode, { label: string; tone: Tone; icon: keyof typeof Ionicons.glyphMap; desc: string }> = {
  both: {
    label: 'Both',
    tone: 'accent',
    icon: 'shield-checkmark-outline',
    desc: 'Sends an alert and automatically deletes or masks the typed word.',
  },
  restrict: {
    label: 'Restrict',
    tone: 'bad',
    icon: 'ban-outline',
    desc: 'Silently deletes or masks the typed word without showing an alert.',
  },
  alert: {
    label: 'Alert',
    tone: 'warn',
    icon: 'notifications-outline',
    desc: 'Notifies and vibrates on match without modifying your typed text.',
  },
};

type RuleFilter = 'all' | 'both' | 'restrict' | 'alert' | 'off';

export default function RuleManager({
  scope,
  onRulesChange,
}: {
  scope?: string;
  onEditStart?: () => void;
  onRulesChange?: () => void;
}) {
  const { showToast } = useToast();
  const [rules, refresh] = useWG(WG.getRules, 0);
  const [f, setF] = useState(blank);
  const [id, setId] = useState<number | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [formErr, setFormErr] = useState('');
  const [confirmDeleteInSheet, setConfirmDeleteInSheet] = useState(false);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<RuleFilter>('all');
  const [pick, setPick] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [confirmBatchDelete, setConfirmBatchDelete] = useState(false);

  const notifyRefresh = () => {
    refresh();
    onRulesChange?.();
  };

  const scopedBase = useMemo(
    () => rules.filter((r) => !scope || r.apps.includes(scope)),
    [rules, scope]
  );

  const counts = useMemo(
    () => ({
      all: scopedBase.length,
      both: scopedBase.filter((r) => r.mode === 'both').length,
      restrict: scopedBase.filter((r) => r.mode === 'restrict').length,
      alert: scopedBase.filter((r) => r.mode === 'alert').length,
      off: scopedBase.filter((r) => !r.enabled).length,
    }),
    [scopedBase]
  );

  const matchFilter = (r: WG.Rule) => {
    if (filter === 'off' && r.enabled) return false;
    if (filter !== 'all' && filter !== 'off' && r.mode !== filter) return false;
    const needle = q.trim().toLowerCase();
    if (!needle) return true;
    return (
      r.word.toLowerCase().includes(needle) ||
      r.variants.some((v) => v.toLowerCase().includes(needle))
    );
  };

  const mine = scopedBase.filter(matchFilter);
  const globals = scope ? rules.filter((r) => r.apps.length === 0 && matchFilter(r)) : [];
  const visibleIds = mine.map((r) => r.id!).filter((x) => x !== undefined);
  const allSelected = visibleIds.length > 0 && visibleIds.every((x) => selected.includes(x));

  const closeSheet = () => {
    setSheetOpen(false);
    setF(blank);
    setId(undefined);
    setFormErr('');
    setConfirmDeleteInSheet(false);
  };

  const openNew = () => {
    setId(undefined);
    setF({ ...blank, apps: scope ? [scope] : [] });
    setFormErr('');
    setConfirmDeleteInSheet(false);
    setSheetOpen(true);
  };

  const openEdit = (r: WG.Rule) => {
    setId(r.id);
    setF({
      word: r.word,
      variants: r.variants.join(', '),
      mode: r.mode,
      misspell: r.misspell,
      apps: r.apps,
    });
    setFormErr('');
    setConfirmDeleteInSheet(false);
    setSheetOpen(true);
  };

  const exitSelect = () => {
    setSelecting(false);
    setSelected([]);
  };

  const toggleSelect = (rid: number) => {
    setSelected((prev) => (prev.includes(rid) ? prev.filter((x) => x !== rid) : [...prev, rid]));
  };

  const save = () => {
    const word = f.word.trim();
    if (!word) return;
    const cur = rules.find((r) => r.id === id);
    const apps = scope ? (cur ? cur.apps : [scope]) : f.apps;
    if (rules.some((r) => r.id !== id && key(r) === key({ word, apps }))) {
      setFormErr('A rule with this word and app scope already exists.');
      return;
    }
    WG.saveRule({
      id,
      word,
      apps,
      mode: f.mode,
      misspell: f.misspell,
      variants: f.variants
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean),
      enabled: cur ? cur.enabled : true,
    });
    closeSheet();
    notifyRefresh();
    showToast(id ? `Updated "${word}"` : `Added "${word}"`, 'ok');
  };

  const performDeleteOne = (r: WG.Rule) => {
    WG.deleteRule(r.id!);
    if (id === r.id) closeSheet();
    notifyRefresh();
    showToast(`Deleted "${r.word}"`, 'accent');
  };

  const performBatchDelete = () => {
    const count = selected.length;
    WG.deleteRules(selected);
    if (id !== undefined && selected.includes(id)) closeSheet();
    setConfirmBatchDelete(false);
    exitSelect();
    notifyRefresh();
    showToast(`Deleted ${count} ${count === 1 ? 'rule' : 'rules'}`, 'accent');
  };

  const batchEnable = (v: boolean) => {
    if (selected.length === 0) return;
    const count = selected.length;
    WG.setRulesEnabled(selected, v);
    exitSelect();
    notifyRefresh();
    showToast(`${v ? 'Enabled' : 'Disabled'} ${count} ${count === 1 ? 'rule' : 'rules'}`, 'ok');
  };

  const editingRule = id !== undefined ? rules.find((r) => r.id === id) : undefined;

  const renderRuleCard = (r: WG.Rule, readonly?: boolean) => {
    const rid = r.id!;
    const isSel = !readonly && selecting && selected.includes(rid);
    const meta = modeMeta[r.mode];
    const scopeLabel =
      r.apps.length === 0
        ? 'All apps'
        : r.apps.length === 1
        ? appName(r.apps[0])
        : `${r.apps.length} apps`;

    return (
      <ScalePressable
        key={rid}
        scaleTo={0.985}
        onPress={
          readonly
            ? undefined
            : selecting
            ? () => toggleSelect(rid)
            : () => openEdit(r)
        }
        onLongPress={
          readonly
            ? undefined
            : () => {
                setSelecting(true);
                setSelected((prev) => (prev.includes(rid) ? prev : [...prev, rid]));
              }
        }
      >
        <Card
          style={{
            padding: 13,
            marginBottom: 8,
            opacity: r.enabled || isSel ? 1 : 0.56,
            borderColor: isSel ? C.accentBorder : C.line,
            backgroundColor: isSel ? C.cardAlt : C.card,
          }}
        >
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <View style={{ flex: 1, gap: 6, paddingRight: 10 }}>
              <Row style={{ flexWrap: 'wrap', gap: 7 }}>
                <T size={15.5} bold>{r.word}</T>
                <Badge icon={meta.icon} label={meta.label} tone={meta.tone} />
              </Row>
              <Row style={{ flexWrap: 'wrap', gap: 6 }}>
                <Badge
                  icon={r.misspell ? 'sparkles-outline' : 'text-outline'}
                  label={r.misspell ? 'Smart match' : 'Exact'}
                  tone={r.misspell ? 'violet' : 'mute'}
                />
                <Badge icon="apps-outline" label={scopeLabel} tone="mute" />
                {r.variants.length > 0 ? (
                  <Badge label={`+${r.variants.length} variants`} tone="mute" />
                ) : null}
              </Row>
            </View>

            {readonly ? null : selecting ? (
              <Ionicons
                name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
                size={23}
                color={isSel ? C.accent : C.dim}
              />
            ) : (
              <Row style={{ gap: 10 }}>
                <ToggleSwitch
                  value={r.enabled}
                  onValueChange={(v) => {
                    WG.setRuleEnabled(rid, v);
                    notifyRefresh();
                  }}
                />
                <Ionicons name="chevron-forward" size={16} color={C.dim} />
              </Row>
            )}
          </Row>
        </Card>
      </ScalePressable>
    );
  };

  return (
    <View>
      <SectionHeader
        title={scope ? `${appName(scope)} Rules` : 'Rules Library'}
        subtitle={
          selecting
            ? `${selected.length} selected`
            : `${scopedBase.length} ${scopedBase.length === 1 ? 'rule' : 'rules'} · Tap to edit, hold to multi-select`
        }
        right={
          <Row style={{ gap: 6 }}>
            {scopedBase.length > 0 ? (
              <Btn
                size="xs"
                kind={selecting ? 'primary' : 'secondary'}
                title={selecting ? 'Done' : 'Select'}
                onPress={() => {
                  if (selecting) exitSelect();
                  else {
                    setSelecting(true);
                    setSelected([]);
                  }
                }}
              />
            ) : null}
            {!selecting ? (
              <Btn size="xs" icon="add" title="New Rule" onPress={openNew} />
            ) : null}
          </Row>
        }
      />

      {selecting ? (
        <Card variant="elevated" style={{ padding: 11, marginBottom: 10 }}>
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            <Btn
              size="xs"
              kind="secondary"
              title={allSelected ? 'Select None' : 'Select All'}
              onPress={() => setSelected(allSelected ? [] : visibleIds)}
            />
            <Btn
              size="xs"
              kind="secondary"
              icon="checkmark-circle-outline"
              title="Enable"
              disabled={selected.length === 0}
              onPress={() => batchEnable(true)}
            />
            <Btn
              size="xs"
              kind="secondary"
              icon="pause-circle-outline"
              title="Disable"
              disabled={selected.length === 0}
              onPress={() => batchEnable(false)}
            />
            <Btn
              size="xs"
              kind="danger"
              icon="trash-outline"
              title={`Delete (${selected.length})`}
              disabled={selected.length === 0}
              onPress={() => setConfirmBatchDelete(true)}
            />
          </Row>
        </Card>
      ) : null}

      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Search words or variants..."
        icon="search"
        autoCapitalize="none"
        style={{ marginBottom: 10 }}
      />

      {scopedBase.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 7, marginBottom: 12 }}
        >
          <Tag label="All" count={counts.all} active={filter === 'all'} onPress={() => setFilter('all')} />
          <Tag label="Both" count={counts.both} active={filter === 'both'} onPress={() => setFilter('both')} />
          <Tag
            label="Restrict"
            count={counts.restrict}
            active={filter === 'restrict'}
            onPress={() => setFilter('restrict')}
          />
          <Tag label="Alert" count={counts.alert} active={filter === 'alert'} onPress={() => setFilter('alert')} />
          {counts.off > 0 || filter === 'off' ? (
            <Tag label="Off" count={counts.off} active={filter === 'off'} onPress={() => setFilter('off')} />
          ) : null}
        </ScrollView>
      ) : null}

      {mine.length === 0 ? (
        <EmptyState
          icon="shield-outline"
          title={scopedBase.length === 0 ? 'No rules yet' : 'No matching rules'}
          subtitle={
            scopedBase.length === 0
              ? scope
                ? `Add a rule specifically for ${appName(scope)}, or manage global rules on the Rules tab.`
                : 'Create your first rule to start alerting on or filtering typed words.'
              : 'Adjust your search query or filter pills to see more rules.'
          }
          action={
            scopedBase.length === 0 ? (
              <Btn icon="add" title={scope ? `Add Rule for ${appName(scope)}` : 'Create First Rule'} onPress={openNew} />
            ) : (
              <Btn
                size="sm"
                kind="secondary"
                title="Reset Filters"
                onPress={() => {
                  setQ('');
                  setFilter('all');
                }}
              />
            )
          }
        />
      ) : (
        mine.map((r) => renderRuleCard(r))
      )}

      {globals.length > 0 ? (
        <View style={{ marginTop: 12 }}>
          <SectionHeader
            title={`Inherited Global Rules (${globals.length})`}
            subtitle="Read-only here · Edit from the Rules tab"
          />
          {globals.map((r) => renderRuleCard(r, true))}
        </View>
      ) : null}

      {/* Add / Edit Rule Bottom Sheet */}
      <BottomSheet
        visible={sheetOpen && !pick}
        onClose={closeSheet}
        title={id ? 'Edit Rule' : scope ? `New Rule for ${appName(scope)}` : 'Create Rule'}
        subtitle="Changes take effect immediately across protected apps"
        footer={
          confirmDeleteInSheet && editingRule ? (
            <View style={{ gap: 10 }}>
              <T size={13} semi color={C.bad} style={{ textAlign: 'center' }}>
                Remove &quot;{editingRule.word}&quot; from your rules?
              </T>
              <Row style={{ gap: 10 }}>
                <Btn
                  style={{ flex: 1 }}
                  kind="secondary"
                  title="Keep Rule"
                  onPress={() => setConfirmDeleteInSheet(false)}
                />
                <Btn
                  style={{ flex: 1 }}
                  kind="danger"
                  icon="trash-outline"
                  title="Confirm Delete"
                  onPress={() => performDeleteOne(editingRule)}
                />
              </Row>
            </View>
          ) : (
            <Row style={{ gap: 10 }}>
              {editingRule ? (
                <Btn
                  kind="danger"
                  icon="trash-outline"
                  title="Delete"
                  onPress={() => setConfirmDeleteInSheet(true)}
                />
              ) : (
                <Btn style={{ flex: 1 }} kind="secondary" title="Cancel" onPress={closeSheet} />
              )}
              <Btn
                style={{ flex: 1.6 }}
                icon={id ? 'checkmark' : 'add'}
                title={id ? 'Save Changes' : 'Create Rule'}
                disabled={!f.word.trim()}
                onPress={save}
              />
            </Row>
          )
        }
      >
        <View style={{ gap: 16 }}>
          <View style={{ gap: 6 }}>
            <T size={12.5} semi color={C.textSecondary}>Target Word or Phrase</T>
            <Input
              value={f.word}
              onChangeText={(word) => {
                setF({ ...f, word });
                setFormErr('');
              }}
              placeholder="e.g. secretword"
              icon="text-outline"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {formErr ? <T size={12} color={C.bad}>{formErr}</T> : null}
          </View>

          <View style={{ gap: 6 }}>
            <T size={12.5} semi color={C.textSecondary}>Custom Variants (Optional)</T>
            <Input
              value={f.variants}
              onChangeText={(variants) => setF({ ...f, variants })}
              placeholder="Comma separated, e.g. s3cret, scrt"
              icon="git-branch-outline"
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <View style={{ gap: 8 }}>
            <T size={12.5} semi color={C.textSecondary}>Action Mode</T>
            <SegmentedControl
              value={f.mode}
              onChange={(mode) => setF({ ...f, mode })}
              options={[
                { label: 'Both', value: 'both', icon: 'shield-checkmark-outline' },
                { label: 'Restrict', value: 'restrict', icon: 'ban-outline' },
                { label: 'Alert', value: 'alert', icon: 'notifications-outline' },
              ]}
            />
            <T size={12} color={C.mute} style={{ lineHeight: 17 }}>
              {modeMeta[f.mode].desc}
            </T>
          </View>

          <Card style={{ padding: 13, marginBottom: 0, gap: 12 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Row style={{ gap: 6 }}>
                  <Ionicons name="sparkles-outline" size={15} color={C.violet} />
                  <T semi>Smart Misspelling &amp; Phonetics</T>
                </Row>
                <T size={12} color={C.mute} style={{ marginTop: 2 }}>
                  Catches leet-speak, repeated chars, spaces, and Romanized variants
                </T>
              </View>
              <ToggleSwitch value={f.misspell} onValueChange={(misspell) => setF({ ...f, misspell })} />
            </Row>

            {!scope ? (
              <>
                <View style={{ height: 1, backgroundColor: C.line }} />
                <Pressable
                  onPress={() => setPick(true)}
                  style={({ pressed }) => ({
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    opacity: pressed ? 0.75 : 1,
                  })}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Row style={{ gap: 6 }}>
                      <Ionicons name="apps-outline" size={15} color={C.accent} />
                      <T semi>App Scope</T>
                    </Row>
                    <T size={12} color={C.mute} numberOfLines={2} style={{ marginTop: 2 }}>
                      {f.apps.length === 0
                        ? 'Applies to all monitored apps'
                        : f.apps.map(appName).join(', ')}
                    </T>
                  </View>
                  <Row style={{ gap: 6 }}>
                    <Badge
                      label={f.apps.length ? `${f.apps.length} selected` : 'All apps'}
                      tone={f.apps.length ? 'accent' : 'mute'}
                    />
                    <Ionicons name="chevron-forward" size={16} color={C.dim} />
                  </Row>
                </Pressable>
              </>
            ) : null}
          </Card>
        </View>
      </BottomSheet>

      <AppPicker
        visible={pick}
        selected={f.apps}
        onChange={(apps) => {
          setF({ ...f, apps });
          setFormErr('');
        }}
        onClose={() => setPick(false)}
      />

      <ConfirmModal
        visible={confirmBatchDelete}
        title="Delete Selected Rules?"
        message={`Permanently delete ${selected.length} ${selected.length === 1 ? 'rule' : 'rules'}?`}
        confirmLabel={`Delete ${selected.length}`}
        onCancel={() => setConfirmBatchDelete(false)}
        onConfirm={performBatchDelete}
      />
    </View>
  );
}
