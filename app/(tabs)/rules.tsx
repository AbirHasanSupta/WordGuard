import { useState } from 'react';
import { ScrollView, TextInput } from 'react-native';
import * as WG from '../../modules/wordguard';
import RuleManager from '../../src/RuleManager';
import { Btn, C, Card, T } from '../../src/ui';

export default function Rules() {
  const [t, setT] = useState('');
  const [res, setRes] = useState<string[] | null>(null);

  return (
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Card>
        <T bold>Test a sentence</T>
        <TextInput
          value={t}
          onChangeText={(x) => {
            setT(x);
            setRes(null);
          }}
          placeholder="Type text to check against all rules"
          placeholderTextColor={C.mute}
          style={{ borderWidth: 1, borderColor: C.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, color: C.text, marginTop: 8 }}
        />
        <Btn style={{ marginTop: 8 }} kind="ghost" title="Test" onPress={() => setRes(WG.testText(t))} />
        {res ? (
          <T color={res.length ? C.warn : C.ok} style={{ marginTop: 8 }}>
            {res.length ? `Matched: ${res.join(', ')}` : 'No match'}
          </T>
        ) : null}
      </Card>
      <RuleManager />
    </ScrollView>
  );
}
