import { useLocalSearchParams } from 'expo-router';
import { useEffect, useRef } from 'react';

/** Opens a saved calculation/result when navigated with ?savedId= from Saved Tools. */
export function useSavedToolDeepLink(onOpen: (id: number) => void): void {
  const params = useLocalSearchParams<{ savedId?: string }>();
  const opened = useRef<string | null>(null);

  useEffect(() => {
    const raw = typeof params.savedId === 'string' ? params.savedId : '';
    if (!raw || opened.current === raw) return;
    const id = Number(raw);
    if (!Number.isFinite(id) || id <= 0) return;
    opened.current = raw;
    onOpen(id);
  }, [params.savedId, onOpen]);
}
