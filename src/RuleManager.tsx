import { useState } from 'react';
import { Alert, Switch, View } from 'react-native';
import * as WG from '../modules/wordguard';
import { useWG } from './useWG';
import { appName } from './apps';
import AppPicker from './AppPicker';
import { Badge, Btn, C, Card, Chip, EmptyState, Input, Row, SectionHeader, T } from './ui';

const blank = { word: '', variants: '', mode: 'both' as WG.Mode, misspell: true, apps: [] as string[] };

const key = (r: { word: string; apps: string[] }) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',');

const modeHint: Record<WG.Mode, string> = {
  alert: 'Shows a notification & vibration without deleting text.',
  restrict: 'Automatically removes the word before it can be sent.',
  both: 'Removes the word immediately and alerts you.',
};

const modeTone: Record<WG.Mode, 'warn' | 'bad' | 'accent'> = {
  alert: 'warn',
  restrict: 'bad',
  both: 'accent',
};

export default function RuleManager({ scope }: { scope?: string }) {
  const [rules, refresh] = useWG(WG.getRules, 0);
  const [f, setF] = useState(blank);
  const [id, setId] = useState<number | undefined>();
  const [q, setQ] = useState('');
  const [pick, setPick] = useState(false);

  const reset = () => {
    setF(blank);
    setId(undefined);
  };

  const save = () => {
    const word = f.word.trim();
    if (!word) return;
    const cur = rules.find((r) => r.id === id);
    const apps = scope ? (cur ? cur.apps : [scope]) : f.apps;
    if (rules.some((r) => r.id !== id && key(r) === key({ word, apps }))) {
      Alert.alert('Rule already exists', `"${word}" is already configured for this scope.`);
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

  const match = (r: WG.Rule) => !q.trim() || r.word.toLowerCase().includes(q.trim().toLowerCase());
  const mine = rules.filter((r) => match(r) && (!scope || r.apps.includes(scope)));
  const globals = scope ? rules.filter((r) => match(r) && r.apps.length === 0) : [];

  const card = (r: WG.Rule, readonly?: boolean) => (
    <Card key={r.id} style={{ opacity: r.enabled ? 1 : 0.55 }}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1, gap: 6 }}>
          <Row style={{ flexWrap: 'wrap' }}>
            <T size={16} bold>{r.word}</T>
            <Badge label={r.mode.toUpperCase()} tone={modeTone[r.mode]} />
          </Row>
          <Row style={{ flexWrap: 'wrap', gap: 6 }}>
            {r.misspell ? <Badge label="Misspellings" tone="mute" /> : null}
            {r.variants.length ? <Badge label={`+${r.variants.length} variants`} tone="mute" /> : null}
            <Badge label={r.apps.length ? r.apps.map(appName).join(', ') : 'All apps'} tone="mute" />
          </Row>
        </View>
        {readonly ? null : (
          <Switch
            value={r.enabled}
            trackColor={{ false: C.line, true: C.accentSoft }}
            thumbColor={r.enabled ? C.accent : C.mute}
            onValueChange={(v) => {
              WG.setRuleEnabled(r.id!, v);
              refresh();
            }}
          />
        )}
      </Row>
      {readonly ? null : (
        <Row style={{ marginTop: 12 }}>
          <Btn style={{ flex: 1 }} size="sm" kind="secondary" icon="create-outline" title="Edit" onPress={() => edit(r)} />
          <Btn style={{ flex: 1 }} size="sm" kind="danger" icon="trash-outline" title="Delete" onPress={() => del(r)} />
        </Row>
      )}
    </Card>
  );

  return (
    <View>
      <Card style={id ? { borderColor: C.accent } : undefined}>
        <Row style={{ justifyContent: 'space-between', marginBottom: 4 }}>
          <T size={16} bold>{id ? 'Edit rule' : scope ? `Add word for ${appName(scope)}` : 'Add word rule'}</T>
          {id ? <Badge label="Editing" tone="accent" /> : null}
        </Row>
        <Input
          value={f.word}
          onChangeText={(word) => setF({ ...f, word })}
          placeholder="Word or phrase to watch"
          autoCapitalize="none"
          autoCorrect={false}
          style={{ marginTop: 8 }}
        />
        <Input
          value={f.variants}
          onChangeText={(variants) => setF({ ...f, variants })}
          placeholder="Extra variants (comma separated)"
          autoCapitalize="none"
          autoCorrect={false}
          style={{ marginTop: 8 }}
        />
        <Row style={{ marginTop: 12 }}>
          <Chip label="Alert" active={f.mode === 'alert'} onPress={() => setF({ ...f, mode: 'alert' })} />
          <Chip label="Restrict" active={f.mode === 'restrict'} onPress={() => setF({ ...f, mode: 'restrict' })} />
          <Chip label="Both" active={f.mode === 'both'} onPress={() => setF({ ...f, mode: 'both' })} />
        </Row>
        <T size={12} color={C.mute} style={{ marginTop: 6 }}>{modeHint[f.mode]}</T>

        {scope ? null : (
          <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
            <View style={{ flex: 1 }}>
              <T color={C.mute} size={12}>Applies to</T>
              <T semi numberOfLines={1}>{f.apps.length ? f.apps.map(appName).join(', ') : 'All monitored apps'}</T>
            </View>
            <Btn size="sm" kind="secondary" icon="apps-outline" title="Choose" onPress={() => setPick(true)} />
          </Row>
        )}

        <Row style={{ justifyContent: 'space-between', marginTop: 14 }}>
          <View style={{ flex: 1 }}>
            <T semi>Detect misspellings</T>
            <T size={12} color={C.mute}>Catches l33t-speak, repeats & symbols</T>
          </View>
          <Switch
            value={f.misspell}
            trackColor={{ false: C.line, true: C.accentSoft }}
            thumbColor={f.misspell ? C.accent : C.mute}
            onValueChange={(misspell) => setF({ ...f, misspell })}
          />
        </Row>

        <Row style={{ marginTop: 14 }}>
          <Btn style={{ flex: 1 }} icon={id ? 'checkmark' : 'add'} title={id ? 'Save changes' : 'Add rule'} onPress={save} />
          {id ? <Btn kind="secondary" title="Cancel" onPress={reset} /> : null}
        </Row>
      </Card>

      <SectionHeader
        title="Active word list"
        right={<T size={12} color={C.mute}>{mine.length} {mine.length === 1 ? 'rule' : 'rules'}</T>}
      />
      <Input
        value={q}
        onChangeText={setQ}
        placeholder="Filter rules..."
        icon="search"
        autoCapitalize="none"
        style={{ marginBottom: 12 }}
      />

      {mine.length === 0 ? (
        <EmptyState
          icon="shield-outline"
          title="No word rules yet"
          subtitle={q.trim() ? 'No rules match your filter.' : 'Add a word above to start monitoring or restricting it.'}
        />
      ) : (
        mine.map((r) => card(r))
      )}

      {globals.length ? (
        <View style={{ marginTop: 8 }}>
          <SectionHeader title="Global rules (all apps)" />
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
