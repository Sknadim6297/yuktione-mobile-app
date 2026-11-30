import { Redirect, useLocalSearchParams } from 'expo-router';

import { FRONTEND_ONLY } from '@/constants/frontendOnly';
import { ExpertsListScreen } from '@/features/experts/ExpertsListScreen';

/**
 * Previous category expert list (demo data). Production deep links open the live directory.
 */
export default function ExpertsCategoryListRoute() {
  const params = useLocalSearchParams<{ category?: string }>();
  const category =
    typeof params.category === 'string' ? params.category : 'mental-wellbeing';

  if (!FRONTEND_ONLY) {
    return <Redirect href={{ pathname: '/experts/browse', params: { category } }} />;
  }

  return <ExpertsListScreen categoryId={category} />;
}
