import { Redirect } from 'expo-router';

/** Previous services/pricing step is no longer part of website registration. */
export default function SetupServicesRedirect() {
  return <Redirect href="/professional/setup/experience" />;
}
