import { Redirect, useLocalSearchParams } from 'expo-router';

/** Legacy category links redirect to the live specialist-filtered directory. */
export default function ExpertsCategoryListRoute() {
  const params = useLocalSearchParams<{ category?: string }>();
  const specialization = typeof params.category === 'string' ? params.category : '';

  return (
    <Redirect
      href={specialization
        ? { pathname: '/experts/browse', params: { specialization } }
        : '/experts/browse'}
    />
  );
}
