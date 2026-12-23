import { Image } from 'expo-image';
import { StyleSheet } from 'react-native';
import { usePhoto } from '@/lib/photos';

/** Someone's own photo, filling the space behind a page. */
export function Backdrop({ path }: { path: string }) {
  const source = usePhoto('backgrounds', path);
  return <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" transition={300} accessible={false} />;
}
