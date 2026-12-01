import { useState } from 'react';
import { Alert, FlatList, ScrollView, View } from 'react-native';
import * as WG from '../../modules/wordguard';
import { useWG } from '../../src/useWG';
import { appName, Badge, Btn, C, Card, EmptyState, Input, Row, T, Tag } from '../../src/ui';

const read = () => WG.getHistory(300);

type StatusFilter = 'all' | 'removed' | 'alerted' | 'failed';

export default function History() {
  const [h, refresh] = useWG(read);
  const [flt, setFlt] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [q, setQ] = useState('');
  const pkgs = [...new Set(h.map((x) => x.pkg))];
  const needle = q.trim().toLowerCase();

  const list = h.filter((x) => {
    if (flt && x.pkg !== flt) return false;
    if (needle && !x.word.toLowerCase().includes(needle) && !appName(x.pkg).toLowerCase().includes(needle)) return false;
    if (status === 'alerted') return x.action === 'alert';
    if (status === 'removed') return x.action !== 'alert' && x.ok;
    if (status === 'failed') return x.action !== 'alert' && !x.ok;
    return true;
  });

  const clear = () =>
    Alert.alert('Clear history', 'Delete all detection records?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          WG.clearHistory();
          refresh();
        },
      },
    ]);

  return (
    <FlatList
      data={list}
      keyExtractor={(x, i) => `${x.ts}-${i}`}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ padding: 16 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 12, gap: 10 }}>
          <Input
            value={q}
            onChangeText={setQ}
            placeholder="Search detected words or apps"
            icon="search"
            autoCapitalize="none"
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Tag label="All status" active={status === 'all'} onPress={() => setStatus('all')} />
            <Tag label="Removed" active={status === 'removed'} onPress={() => setStatus('removed')} />
            <Tag label="Alerted" active={status === 'alerted'} onPress={() => setStatus('alerted')} />
            <Tag label="Failed" active={status === 'failed'} onPress={() => setStatus('failed')} />
          </ScrollView>
          {pkgs.length > 0 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              <Tag label="All apps" active={!flt} onPress={() => setFlt('')} />
              {pkgs.map((p) => (
                <Tag key={p} label={appName(p)} active={flt === p} onPress={() => setFlt(p)} />
              ))}
            </ScrollView>
          ) : null}
          {h.length > 0 ? (
            <Btn size="sm" kind="secondary" icon="trash-outline" title={`Clear all history (${h.length})`} onPress={clear} />
          ) : null}
        </View>
      }
      ListEmptyComponent={
        <EmptyState
          icon="time-outline"
          title={h.length === 0 ? 'No detections yet' : 'No matching records'}
          subtitle={
            h.length === 0
              ? 'Matched words will appear here with the app name, action taken, and timestamp.'
              : 'Try adjusting your search query or status filter.'
          }
        />
      }
      renderItem={({ item: x }) => {
        const tone = x.action === 'alert' ? 'warn' : x.ok ? 'ok' : 'bad';
        const statusLabel = x.action === 'alert' ? 'Alerted' : x.ok ? 'Removed' : 'Failed';
        const statusIcon =
          x.action === 'alert' ? 'notifications-outline' : x.ok ? 'checkmark-circle-outline' : 'close-circle-outline';
        return (
          <Card style={{ marginBottom: 8, padding: 13 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T size={15} bold>{x.word}</T>
              <Badge label={statusLabel} tone={tone} icon={statusIcon} />
            </Row>
            <T color={C.mute} size={12} style={{ marginTop: 6 }}>
              {appName(x.pkg)} · {x.action} · {new Date(x.ts).toLocaleString()}
            </T>
          </Card>
        );
      }}
    />
  );
}
