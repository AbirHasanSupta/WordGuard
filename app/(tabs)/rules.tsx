import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import * as WG from '../../modules/wordguard';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Card, Input, Row, T } from '../../src/ui';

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
    <ScrollView contentContainerStyle={{ padding: 16 }} keyboardShouldPersistTaps="handled">
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T size={15} bold>Live rule tester</T>
          {trimmed ? (
            <Badge
              label={matches.length ? `${matches.length} matched` : 'Clean'}
              tone={matches.length ? 'warn' : 'ok'}
            />
          ) : null}
        </Row>
        <T size={12} color={C.mute} style={{ marginTop: 2 }}>
          Type a sample sentence to verify matching and misspellings in real time.
        </T>
        <Input
          value={t}
          onChangeText={setT}
          placeholder="Type text to test against all rules..."
          icon="flask-outline"
          style={{ marginTop: 10 }}
        />
        {trimmed ? (
          matches.length > 0 ? (
            <Row style={{ flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
              {matches.map((m) => (
                <Badge key={m.word} label={`${m.word} (${m.mode})`} tone={modeTone[m.mode]} />
              ))}
            </Row>
          ) : (
            <View style={{ marginTop: 8 }}>
              <T size={12} color={C.ok}>No rules matched this text.</T>
            </View>
          )
        ) : null}
      </Card>
      <RuleManager />
    </ScrollView>
  );
}
