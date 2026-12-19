import { Redirect } from 'expo-router';

export default function ProfessionalLoginScreen() {
  return <Redirect href="/auth?role=professional" />;
}
