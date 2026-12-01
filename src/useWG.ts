import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';

export function useWG<T>(read: () => T, ms = 1500): [T, () => void] {
  const [v, setV] = useState<T>(() => read());
  const refresh = useCallback(() => setV(read()), [read]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
      if (ms <= 0) return;
      const t = setInterval(refresh, ms);
      return () => clearInterval(t);
    }, [refresh, ms])
  );
  return [v, refresh];
}
