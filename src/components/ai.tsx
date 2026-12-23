import { View } from 'react-native';
import { colors, space } from '@/theme';
import { Card, Icon, T } from './ui';

/** Shown first whenever the AI notices signs of danger. */
export function Safety({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <Card style={{ backgroundColor: colors.dangerSoft, borderColor: colors.dangerSoft }}>
      <View style={{ flexDirection: 'row', gap: space.s, alignItems: 'center' }}>
        <Icon name="alert-circle" color={colors.danger} />
        <T kind="heading" color={colors.danger}>Your safety comes first</T>
      </View>
      <T>{text}</T>
    </Card>
  );
}

export const AiNote = ({ children }: { children: string }) => <T kind="small">{children}</T>;

export const thinking = 'This usually takes up to a minute.';
