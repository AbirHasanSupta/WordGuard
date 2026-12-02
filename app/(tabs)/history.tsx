import { useEffect, useMemo, useState } from 'react';
import { FlatList, ScrollView, Share, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as WG from '../../modules/wordguard';
import { AppAvatar } from '../../src/AppAvatar';
import { useToast } from '../../src/ToastContext';
import { useWG } from '../../src/useWG';
import {
  appName,
  Badge,
  Btn,
  C,
  Card,
  ConfirmModal,
  EmptyState,
  IconCircle,
  Input,
  Row,
  SegmentedControl,
  T,
  Tag,
} from '../../src/ui';

const read = () => WG.getHistory(300);

type StatusFilter = 'all' | 'removed' | 'alerted' | 'failed';

type TimelineRow =
  | { kind: 'header'; id: string; title: string; count: number }
  | { kind: 'item'; id: string; hit: WG.Hit };

const dayBucket = (ts: number) => {
  const d = new Date(ts);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfItem = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diffDays = Math.round((startOfToday - startOfItem) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
};

const formatTime = (ts: number) => {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  const exact = new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (diffSec < 60) return `${exact} · just now`;
  if (diffSec < 3600) return `${exact} · ${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${exact} · ${Math.floor(diffSec / 3600)}h ago`;
  return exact;
};

export default function History() {
  const params = useLocalSearchParams<{ status?: string; q?: string }>();
  const { showToast } = useToast();
  const [h, refresh] = useWG(read);
  const [flt, setFlt] = useState('');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [q, setQ] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (params.status && ['all', 'removed', 'alerted', 'failed'].includes(params.status)) {
      setStatus(params.status as StatusFilter);
    }
    if (typeof params.q === 'string') {
      setQ(params.q);
    }
  }, [params.status, params.q]);

  const pkgs = useMemo(() => [...new Set(h.map((x) => x.pkg))], [h]);
  const needle = q.trim().toLowerCase();

  const list = useMemo(
    () =>
      h.filter((x) => {
        if (flt && x.pkg !== flt) return false;
        if (needle && !x.word.toLowerCase().includes(needle) && !appName(x.pkg).toLowerCase().includes(needle)) {
          return false;
        }
        if (status === 'alerted') return x.action === 'alert';
        if (status === 'removed') return x.action !== 'alert' && x.ok;
        if (status === 'failed') return x.action !== 'alert' && !x.ok;
        return true;
      }),
    [h, flt, needle, status]
  );

  const rows: TimelineRow[] = useMemo(() => {
    const groups: { title: string; items: WG.Hit[] }[] = [];
    for (const item of list) {
      const title = dayBucket(item.ts);
      const last = groups[groups.length - 1];
      if (last && last.title === title) {
        last.items.push(item);
      } else {
        groups.push({ title, items: [item] });
      }
    }
    const out: TimelineRow[] = [];
    for (const g of groups) {
      out.push({ kind: 'header', id: `h-${g.title}`, title: g.title, count: g.items.length });
      g.items.forEach((hit, idx) => {
        out.push({ kind: 'item', id: `${g.title}-${hit.ts}-${hit.pkg}-${idx}`, hit });
      });
    }
    return out;
  }, [list]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={rows}
        keyExtractor={(row) => row.id}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListHeaderComponent={
          <View style={{ marginBottom: 14, gap: 10 }}>
            <Input
              value={q}
              onChangeText={setQ}
              placeholder="Search matched words or apps..."
              icon="search"
              autoCapitalize="none"
            />

            <SegmentedControl
              value={status}
              onChange={setStatus}
              equalWidth={false}
              options={[
                { label: 'All', value: 'all' },
                { label: 'Removed', value: 'removed' },
                { label: 'Alerted', value: 'alerted' },
                { label: 'Failed', value: 'failed' },
              ]}
            />

            {pkgs.length > 1 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
                <Tag label="All apps" active={!flt} onPress={() => setFlt('')} />
                {pkgs.map((p) => (
                  <Tag key={p} label={appName(p)} active={flt === p} onPress={() => setFlt(p)} />
                ))}
              </ScrollView>
            ) : null}

            {h.length > 0 ? (
              <Row style={{ justifyContent: 'space-between', paddingTop: 2 }}>
                <Badge
                  icon="pulse-outline"
                  label={`${list.length} ${list.length === 1 ? 'record' : 'records'}`}
                  tone="mute"
                />
                <Row style={{ gap: 6 }}>
                  <Btn
                    size="xs"
                    kind="secondary"
                    icon="share-outline"
                    title="Export"
                    disabled={list.length === 0}
                    onPress={() =>
                      Share.share({
                        message: JSON.stringify(
                          list.map((x) => ({ ...x, app: appName(x.pkg), time: new Date(x.ts).toISOString() })),
                          null,
                          2
                        ),
                      })
                    }
                  />
                  <Btn
                    size="xs"
                    kind="danger"
                    icon="trash-outline"
                    title="Clear"
                    onPress={() => setConfirmClear(true)}
                  />
                </Row>
              </Row>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          <EmptyState
            icon="pulse-outline"
            title={h.length === 0 ? 'No activity yet' : 'No matching records'}
            subtitle={
              h.length === 0
                ? WG.getSettings().logHistory
                  ? 'Matched words and filtering events will appear here in real time.'
                  : 'Detection history logging is currently turned off in Settings.'
                : 'Clear your search query or filters to view all activity.'
            }
            action={
              h.length > 0 ? (
                <Btn
                  size="sm"
                  kind="secondary"
                  title="Reset Filters"
                  onPress={() => {
                    setQ('');
                    setFlt('');
                    setStatus('all');
                  }}
                />
              ) : undefined
            }
          />
        }
        renderItem={({ item }) => {
          if (item.kind === 'header') {
            return (
              <Row style={{ justifyContent: 'space-between', marginTop: 6, marginBottom: 8, paddingHorizontal: 2 }}>
                <T size={11.5} bold color={C.mute} style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}>
                  {item.title}
                </T>
                <T size={11.5} color={C.dim} tabular>
                  {item.count}
                </T>
              </Row>
            );
          }

          const x = item.hit;
          const tone = x.action === 'alert' ? 'warn' : x.ok ? 'ok' : 'bad';
          const statusLabel = x.action === 'alert' ? 'Alerted' : x.ok ? 'Removed' : 'Failed';
          const icon =
            x.action === 'alert'
              ? 'notifications-outline'
              : x.ok
              ? 'checkmark-circle-outline'
              : 'alert-circle-outline';
          const name = appName(x.pkg);

          return (
            <Card style={{ marginBottom: 8, padding: 12 }}>
              <Row style={{ justifyContent: 'space-between', gap: 10 }}>
                <Row style={{ flex: 1, gap: 11 }}>
                  <IconCircle icon={icon} tone={tone} size={36} iconSize={17} />
                  <View style={{ flex: 1 }}>
                    <Row style={{ justifyContent: 'space-between', gap: 8 }}>
                      <T size={15} bold numberOfLines={1} style={{ flexShrink: 1 }}>
                        {x.word}
                      </T>
                      <Badge label={statusLabel} tone={tone} />
                    </Row>
                    <Row style={{ marginTop: 4, gap: 6 }}>
                      <AppAvatar name={name} pkg={x.pkg} size={18} />
                      <T color={C.mute} size={12} numberOfLines={1} tabular style={{ flexShrink: 1 }}>
                        {name} · {formatTime(x.ts)}
                      </T>
                    </Row>
                  </View>
                </Row>
              </Row>
            </Card>
          );
        }}
      />

      <ConfirmModal
        visible={confirmClear}
        title="Clear Detection History?"
        message="This permanently deletes all logged detection records from this device."
        confirmLabel="Clear All"
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          WG.clearHistory();
          setConfirmClear(false);
          refresh();
          showToast('Detection history cleared', 'accent');
        }}
      />
    </View>
  );
}
