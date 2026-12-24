import { View } from 'react-native';
import { space } from '@/theme';
import { useColors } from './look';
import { Card, Icon, T } from './ui';

/** Shown first whenever Flow notices signs of danger. */
export function Safety({ text }: { text: string | null }) {
  const colors = useColors();
  if (!text) return null;
  return (
    <Card style={{ backgroundColor: colors.dangerSoft }}>
      <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'center' }}>
        <Icon name="alert-circle" color={colors.danger} />
        <T kind="heading" color={colors.danger}>Your safety comes first</T>
      </View>
      <T>{text}</T>
    </Card>
  );
}

export const FlowNote = ({ children }: { children: string }) => <T kind="small">{children}</T>;

export const thinking = 'This usually takes up to a minute.';
