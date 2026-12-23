import { Redirect } from 'expo-router';

// "/" for signed-in people. Everyone else is sent to the sign-in screen by the root layout.
export default function Index() {
  return <Redirect href="/home" />;
}
