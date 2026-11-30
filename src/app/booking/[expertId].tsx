import { Redirect, useLocalSearchParams } from 'expo-router';

/**
 * Legacy preview booking route.
 * Production traffic must use the live Laravel-backed flow at /experts/book/[id].
 */
export default function LegacyBookSessionRedirect() {
  const params = useLocalSearchParams<{ expertId?: string }>();
  const expertId = typeof params.expertId === 'string' ? params.expertId : '';

  if (!expertId || expertId === 'ananya') {
    return <Redirect href="/(tabs)/experts" />;
  }

  return <Redirect href={{ pathname: '/experts/book/[id]', params: { id: expertId } }} />;
}
