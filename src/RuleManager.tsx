import { useState } from 'react';
import { Alert, ScrollView, Switch, TextInput, View } from 'react-native';
import * as WG from '../modules/wordguard';
import { useWG } from './useWG';
import { appName } from './apps';
import AppPicker from './AppPicker';
import { Btn, C, Card, Chip, Row, T } from './ui';

const blank = { word: '', variants: '', mode: 'both' as WG.Mode, misspell: true, apps: [] as string[] };

const input = {
  borderWidth: 1,
  borderColor: C.line,
  borderRadius: 10,
  paddingHorizontal: 12,
  paddingVertical: 10,
  color: C.text,
  marginTop: 8,
};

const key = (r: { word: string; apps: string[] }) => r.word.toLowerCase() + '|' + [...r.apps].sort().join(',');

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
  };

  const del = (r: WG.Rule) =>
    Alert.alert('Delete rule', r.word, [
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
    <Card key={r.id} style={{ opacity: r.enabled ? 1 : 0.5 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <T size={16} bold>{r.word}</T>
          <T color={C.mute} size={12}>
            {r.mode}
            {r.misspell ? ', misspellings' : ''}
            {r.variants.length ? `, +${r.variants.length} variants` : ''}
          </T>
          <T color={C.mute} size={12}>
            {r.apps.length ? r.apps.map(appName).join(', ') : 'All apps'}
          </T>
        </View>
        {readonly ? null : (
          <Switch
            value={r.enabled}
            onValueChange={(v) => {
              WG.setRuleEnabled(r.id!, v);
              refresh();
            }}
          />
        )}
      </Row>
      {readonly ? null : (
        <Row style={{ marginTop: 10 }}>
          <Btn style={{ flex: 1 }} kind="ghost" title="Edit" onPress={() => edit(r)} />
          <Btn style={{ flex: 1 }} kind="ghost" title="Delete" onPress={() => del(r)} />
        </Row>
      )}
    </Card>
  );

  return (
    <View>
      <Card style={id ? { borderColor: C.accent } : undefined}>
        <T bold>{id ? 'Edit word' : scope ? `Add word for ${appName(scope)}` : 'Add word'}</T>
        <TextInput
          value={f.word}
          onChangeText={(word) => setF({ ...f, word })}
          placeholder="Word"
          placeholderTextColor={C.mute}
          autoCapitalize="none"
          autoCorrect={false}
          style={input}
        />
        <TextInput
          value={f.variants}
          onChangeText={(variants) => setF({ ...f, variants })}
          placeholder="Extra variants, comma separated"
          placeholderTextColor={C.mute}
          autoCapitalize="none"
          autoCorrect={false}
          style={input}
        />
        <Row style={{ marginTop: 12 }}>
          <Chip label="Alert" active={f.mode === 'alert'} onPress={() => setF({ ...f, mode: 'alert' })} />
          <Chip label="Restrict" active={f.mode === 'restrict'} onPress={() => setF({ ...f, mode: 'restrict' })} />
          <Chip label="Both" active={f.mode === 'both'} onPress={() => setF({ ...f, mode: 'both' })} />
        </Row>
        {scope ? null : (
          <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
            <View style={{ flex: 1 }}>
              <T color={C.mute}>Applies to</T>
              <T>{f.apps.length ? f.apps.map(appName).join(', ') : 'All apps'}</T>
            </View>
            <Btn kind="ghost" title="Choose apps" onPress={() => setPick(true)} />
          </Row>
        )}
        <Row style={{ justifyContent: 'space-between', marginTop: 12 }}>
          <T>Detect misspellings</T>
          <Switch value={f.misspell} onValueChange={(misspell) => setF({ ...f, misspell })} />
        </Row>
        <Row style={{ marginTop: 12 }}>
          <Btn style={{ flex: 1 }} title={id ? 'Save changes' : 'Add word'} onPress={save} />
          {id ? <Btn kind="ghost" title="Cancel" onPress={reset} /> : null}
        </Row>
      </Card>

      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Search words"
        placeholderTextColor={C.mute}
        autoCapitalize="none"
        style={[input, { marginBottom: 8 }]}
      />
      <T color={C.mute} size={12} style={{ marginBottom: 10 }}>
        {mine.length} {mine.length === 1 ? 'rule' : 'rules'}
      </T>

      {mine.length === 0 ? <T color={C.mute}>No words here yet.</T> : mine.map((r) => card(r))}

      {globals.length ? (
        <View style={{ marginTop: 8 }}>
          <T bold style={{ marginBottom: 8 }}>Also applies from all-apps rules</T>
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
