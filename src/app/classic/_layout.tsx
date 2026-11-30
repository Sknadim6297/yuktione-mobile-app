import { Redirect, Stack } from 'expo-router';

import { FRONTEND_ONLY } from '@/constants/frontendOnly';
import { colors } from '@/theme';

/**
 * Previous customer UI surfaces. Demo catalogues (PREVIEW_TOOLS, sample experts)
 * stay available only in frontend-only preview. Production users go to the live tabs.
 */
export default function ClassicLayout() {
  if (!FRONTEND_ONLY) {
    return <Redirect href="/(tabs)/home" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background.canvas },
      }}
    />
  );
}
