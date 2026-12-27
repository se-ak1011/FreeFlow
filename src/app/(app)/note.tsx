import { Redirect } from 'expo-router';
import { useState } from 'react';

/** From the shortcut on the phone's home screen: straight to a new quick note. */
export default function NewNote() {
  const [now] = useState(() => String(Date.now()));
  return <Redirect href={{ pathname: '/home', params: { note: now } }} />;
}
