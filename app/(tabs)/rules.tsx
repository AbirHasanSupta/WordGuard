import { useState } from 'react';
import { ScrollView } from 'react-native';
import * as WG from '../../modules/wordguard';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Input, Row, T } from '../../src/ui';

const modeTone: Record<WG.Mode, 'warn' | 'bad' | 'accent'> = {
  alert: 'warn',
  restrict: 'bad',
  both: 'accent',
};

export default function Rules() {
  const [t, setT] = useState('');
  const trimmed = t.trim();
  const matches = trimmed ? WG.testTextDetailed(t) : [];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
      <Input
        value={t}
        onChangeText={setT}
        placeholder="Test any sentence against rules..."
        icon="flask-outline"
        style={{ marginBottom: trimmed ? 8 : 12 }}
      />
      {trimmed ? (
        <Row style={{ flexWrap: 'wrap', gap: 6, marginBottom: 12 }}>
          {matches.length > 0 ? (
            matches.map((m) => <Badge key={m.word} label={`${m.word} · ${m.mode}`} tone={modeTone[m.mode]} />)
          ) : (
            <T size={12} color={C.ok}>No rules matched</T>
          )}
        </Row>
      ) : null}
      <RuleManager />
    </ScrollView>
  );
}
