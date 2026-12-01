import { ComponentRef, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import * as WG from '../../modules/wordguard';
import LockGate from '../../src/LockGate';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Input, Row, T } from '../../src/ui';

const modeTone: Record<WG.Mode, 'warn' | 'bad' | 'accent'> = {
  alert: 'warn',
  restrict: 'bad',
  both: 'accent',
};

export default function Rules() {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const [t, setT] = useState('');
  const trimmed = t.trim();
  const preview = trimmed ? WG.testPreview(t) : null;

  return (
    <LockGate>
      <ScrollView ref={scrollRef} contentContainerStyle={{ padding: 16, paddingBottom: 28 }} keyboardShouldPersistTaps="handled">
        <Input
          value={t}
          onChangeText={setT}
          placeholder="Test any sentence against rules..."
          icon="flask-outline"
          style={{ marginBottom: trimmed ? 8 : 12 }}
        />
        {preview ? (
          <View style={{ marginBottom: 12, gap: 6 }}>
            <Row style={{ flexWrap: 'wrap', gap: 6 }}>
              {preview.matches.length > 0 ? (
                preview.matches.map((m) => <Badge key={m.word} label={`${m.word} · ${m.mode}`} tone={modeTone[m.mode]} />)
              ) : (
                <T size={12} color={C.ok}>No rules matched</T>
              )}
            </Row>
            {preview.matches.some((m) => m.mode !== 'alert') ? (
              <T size={12} color={C.mute}>
                Result: <T size={12} color={C.text}>{preview.cleaned || '(cleared)'}</T>
              </T>
            ) : null}
          </View>
        ) : null}
        <RuleManager onEditStart={() => scrollRef.current?.scrollTo({ y: 0, animated: true })} />
      </ScrollView>
    </LockGate>
  );
}
