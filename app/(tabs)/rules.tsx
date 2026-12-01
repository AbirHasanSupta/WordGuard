import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WG from '../../modules/wordguard';
import LockGate from '../../src/LockGate';
import RuleManager from '../../src/RuleManager';
import { Badge, C, Card, IconCircle, Input, Row, T, Tone } from '../../src/ui';

const modeTone: Record<WG.Mode, Tone> = {
  alert: 'warn',
  restrict: 'bad',
  both: 'accent',
};

export default function Rules() {
  const [t, setT] = useState('');
  const [, setRev] = useState(0);
  const trimmed = t.trim();
  const preview = trimmed ? WG.testPreview(t) : null;

  return (
    <LockGate>
      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Interactive Live Sandbox Card */}
        <Card variant="elevated" style={{ padding: 14, marginBottom: 16 }}>
          <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
            <Row style={{ gap: 9 }}>
              <IconCircle icon="flask-outline" tone="violet" size={32} iconSize={16} />
              <View>
                <T size={14.5} bold>Live Rule Sandbox</T>
                <T size={11.5} color={C.mute}>Test misspellings, leet-speak &amp; output preview</T>
              </View>
            </Row>
            <Badge label="Instant" tone="violet" />
          </Row>

          <Input
            value={t}
            onChangeText={setT}
            placeholder="Type a test sentence..."
            icon="create-outline"
            autoCapitalize="none"
            autoCorrect={false}
          />

          {preview ? (
            <View
              style={{
                marginTop: 10,
                padding: 12,
                borderRadius: 12,
                backgroundColor: C.bg,
                borderWidth: 1,
                borderColor: preview.matches.length > 0 ? C.lineStrong : C.okBorder,
                gap: 8,
              }}
            >
              <Row style={{ flexWrap: 'wrap', gap: 6 }}>
                {preview.matches.length > 0 ? (
                  preview.matches.map((m, idx) => (
                    <Badge key={`${m.word}-${m.mode}-${idx}`} label={`${m.word} · ${m.mode}`} tone={modeTone[m.mode]} />
                  ))
                ) : (
                  <Row style={{ gap: 6 }}>
                    <Ionicons name="checkmark-circle" size={15} color={C.ok} />
                    <T size={12.5} semi color={C.ok}>Clean — no rules matched</T>
                  </Row>
                )}
              </Row>

              {preview.matches.some((m) => m.mode !== 'alert') ? (
                <View
                  style={{
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: C.line,
                    gap: 2,
                  }}
                >
                  <T size={11} bold color={C.mute} style={{ textTransform: 'uppercase', letterSpacing: 0.7 }}>
                    Sanitized Output
                  </T>
                  <T size={13.5} color={preview.cleaned ? C.text : C.dim}>
                    {preview.cleaned || '(entire message removed)'}
                  </T>
                </View>
              ) : null}
            </View>
          ) : null}
        </Card>

        <RuleManager onRulesChange={() => setRev((x) => x + 1)} />
      </ScrollView>
    </LockGate>
  );
}
