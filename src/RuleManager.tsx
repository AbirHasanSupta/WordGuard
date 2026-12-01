import { useState } from 'react';
import { Alert, Pressable, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../modules/wordguard';
import { useWG } from './useWG';
import { appName } from './apps';
import AppPicker from './AppPicker';
import { Badge, Btn, C, Card, Chip, EmptyState, Input, Row, T, Tag } from './ui';

const blank = { word: '', variants: '', mode: 'both' as WG.Mode, misspell: true, apps: [] as string[] };
const key = (r: { word: string; apps: string[] }) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',');

const modeTone: Record<WG.Mode, 'warn' | 'bad' | 'accent'> = {
  alert: 'warn',
  restrict: 'bad',
  both: 'accent',
};

export default function RuleManager({ scope, onEditStart }: { scope?: string; onEditStart?: () => void }) {
  const [rules, refresh] = useWG(WG.getRules, 0);
  const [f, setF] = useState(blank);
  const [id, setId] = useState<number | undefined>();
  const [q, setQ] = useState('');
  const [pick, setPick] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);

  const reset = () => {
    setF(blank);
    setId(undefined);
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
      Alert.alert('Rule already exists');
      return;
    }
    WG.saveRule({
      id,
      word,
      apps,
      mode: f.mode,
      misspell: f.misspell,
      variants: f.variants.split(',').map((x) => x.trim()).filter(Boolean),
      enabled: cur ? cur.enabled : true,
    });
    reset();
    refresh();
  };

  const edit = (r: WG.Rule) => {
    setId(r.id);
    setF({ word: r.word, variants: r.variants.join(', '), mode: r.mode, misspell: r.misspell, apps: r.apps });
    onEditStart?.();
  };

  const del = (r: WG.Rule) =>
    Alert.alert('Delete rule', `Remove "${r.word}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          WG.deleteRule(r.id!);
          if (id === r.id) reset();
          refresh();
        },
      },
    ]);

  const delSelected = () => {
    if (selected.length === 0) return;
    Alert.alert('Delete selected rules', `Delete ${selected.length} ${selected.length === 1 ? 'rule' : 'rules'}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          WG.deleteRules(selected);
          if (id !== undefined && selected.includes(id)) reset();
          exitSelect();
          refresh();
        },
      },
    ]);
  };

  const batchEnable = (v: boolean) => {
    if (selected.length === 0) return;
    WG.setRulesEnabled(selected, v);
    exitSelect();
    refresh();
  };

  const match = (r: WG.Rule) => !q.trim() || r.word.toLowerCase().includes(q.trim().toLowerCase());
  const mine = rules.filter((r) => match(r) && (!scope || r.apps.includes(scope)));
  const globals = scope ? rules.filter((r) => match(r) && r.apps.length === 0) : [];
  const visibleIds = mine.map((r) => r.id!).filter((x) => x !== undefined);
  const allSelected = visibleIds.length > 0 && visibleIds.every((x) => selected.includes(x));

  const card = (r: WG.Rule, readonly?: boolean) => {
    const rid = r.id!;
    const isSel = !readonly && selecting && selected.includes(rid);
    return (
      <Card
        key={rid}
        style={{
          padding: 12,
          marginBottom: 8,
          opacity: r.enabled || isSel ? 1 : 0.55,
          borderColor: isSel ? C.accent : C.line,
          backgroundColor: isSel ? C.cardAlt : C.card,
        }}
      >
        <Pressable
          onPress={
            readonly
              ? undefined
              : selecting
              ? () => toggleSelect(rid)
              : () => edit(r)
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
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1, gap: 3, paddingRight: 8 }}>
              <Row style={{ flexWrap: 'wrap' }}>
                <T size={15} bold>{r.word}</T>
                <Badge label={r.mode} tone={modeTone[r.mode]} />
              </Row>
              <T size={12} color={C.mute} numberOfLines={1}>
                {[
                  r.misspell ? 'Misspellings' : 'Exact',
                  r.variants.length ? `+${r.variants.length} variants` : null,
                  r.apps.length ? r.apps.map(appName).join(', ') : 'All apps',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </T>
            </View>
            {readonly ? null : selecting ? (
              <Ionicons
                name={isSel ? 'checkmark-circle' : 'ellipse-outline'}
                size={22}
                color={isSel ? C.accent : C.mute}
              />
            ) : (
              <Row style={{ gap: 6 }}>
                <Switch
                  value={r.enabled}
                  trackColor={{ false: C.line, true: C.accentSoft }}
                  thumbColor={r.enabled ? C.accent : C.mute}
                  onValueChange={(v) => {
                    WG.setRuleEnabled(rid, v);
                    refresh();
                  }}
                />
                <Pressable onPress={() => del(r)} hitSlop={8} style={{ padding: 4 }}>
                  <Ionicons name="trash-outline" size={18} color={C.bad} />
                </Pressable>
              </Row>
            )}
          </Row>
        </Pressable>
      </Card>
    );
  };

  return (
    <View>
      <Card style={id ? { borderColor: C.accent } : undefined}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
          <T size={15} bold>{id ? 'Edit rule' : scope ? `Add word for ${appName(scope)}` : 'Add rule'}</T>
          {id ? (
            <Pressable onPress={reset}>
              <T size={12} color={C.accent}>Cancel edit</T>
            </Pressable>
          ) : null}
        </Row>

        <Input
          value={f.word}
          onChangeText={(word) => setF({ ...f, word })}
          placeholder="Word or phrase"
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Input
          value={f.variants}
          onChangeText={(variants) => setF({ ...f, variants })}
          placeholder="Variants (optional, comma separated)"
          autoCapitalize="none"
          autoCorrect={false}
          style={{ marginTop: 8 }}
        />

        <Row style={{ marginTop: 10 }}>
          <Chip label="Alert" active={f.mode === 'alert'} onPress={() => setF({ ...f, mode: 'alert' })} />
          <Chip label="Restrict" active={f.mode === 'restrict'} onPress={() => setF({ ...f, mode: 'restrict' })} />
          <Chip label="Both" active={f.mode === 'both'} onPress={() => setF({ ...f, mode: 'both' })} />
        </Row>

        <Row style={{ flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
          <Tag
            label={f.misspell ? 'Misspellings: On' : 'Misspellings: Off'}
            active={f.misspell}
            onPress={() => setF({ ...f, misspell: !f.misspell })}
          />
          {scope ? null : (
            <Tag
              label={f.apps.length ? `${f.apps.length} apps` : 'All apps'}
              active={f.apps.length > 0}
              onPress={() => setPick(true)}
            />
          )}
          <Btn
            style={{ flex: 1, opacity: f.word.trim() ? 1 : 0.45 }}
            size="sm"
            icon={id ? 'checkmark' : 'add'}
            title={id ? 'Save' : 'Add'}
            onPress={save}
          />
        </Row>
      </Card>

      <Row style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <T size={12} color={C.mute} bold>
          {selecting ? `SELECTED (${selected.length})` : `RULES (${mine.length}) · TAP TO EDIT · HOLD TO SELECT`}
        </T>
        {mine.length > 0 ? (
          <Pressable
            onPress={() => {
              if (selecting) exitSelect();
              else {
                setSelecting(true);
                setSelected([]);
              }
            }}
          >
            <T size={12} bold color={C.accent}>{selecting ? 'Done' : 'Select'}</T>
          </Pressable>
        ) : null}
      </Row>

      {selecting ? (
        <Card style={{ padding: 10, marginBottom: 10 }}>
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            <Btn
              size="sm"
              kind="secondary"
              title={allSelected ? 'None' : 'All'}
              onPress={() => setSelected(allSelected ? [] : visibleIds)}
            />
            <Btn size="sm" kind="secondary" title="Enable" onPress={() => batchEnable(true)} />
            <Btn size="sm" kind="secondary" title="Disable" onPress={() => batchEnable(false)} />
            <Btn
              style={{ flex: 1 }}
              size="sm"
              kind="danger"
              icon="trash-outline"
              title={`Delete (${selected.length})`}
              onPress={delSelected}
            />
          </Row>
        </Card>
      ) : null}

      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Search rules..."
        icon="search"
        autoCapitalize="none"
        style={{ marginBottom: 10 }}
      />

      {mine.length === 0 ? (
        <EmptyState
          icon="shield-outline"
          title="No rules yet"
          subtitle={q.trim() ? 'No rules match your search.' : 'Add a word above to start filtering.'}
        />
      ) : (
        mine.map((r) => card(r))
      )}

      {globals.length ? (
        <View style={{ marginTop: 8 }}>
          <T size={12} color={C.mute} bold style={{ marginBottom: 8 }}>GLOBAL RULES</T>
          {globals.map((r) => card(r, true))}
        </View>
      ) : null}

      <AppPicker
        visible={pick}
        selected={f.apps}
        onChange={(apps) => setF({ ...f, apps })}
        onClose={() => setPick(false)}
      />
    </View>
  );
}
