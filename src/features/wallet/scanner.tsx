import { CameraView, useCameraPermissions } from 'expo-camera';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, T } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { success } from '@/lib/haptics';
import type { CodeType } from '@/lib/types';

const types: CodeType[] = ['aztec', 'ean13', 'ean8', 'qr', 'pdf417', 'upc_e', 'datamatrix', 'code39', 'code93', 'itf14', 'codabar', 'code128', 'upc_a'];

/** Looks through the camera until it sees a code. Nothing is photographed. */
export function Scanner({ onCode, onClose }: { onCode: (code: string, type: CodeType) => void; onClose: () => void }) {
  const [allowed, ask] = useCameraPermissions();
  const done = useRef(false);
  const [asked, setAsked] = useState(false);
  const waiting = allowed && !allowed.granted && !asked;
  useEffect(() => { if (waiting) void ask().finally(() => setAsked(true)); }, [waiting, ask]);
  return (
    <View style={{ gap: 12 }}>
      {allowed?.granted ? (
        <View style={{ height: 260, borderRadius: 18, overflow: 'hidden', backgroundColor: '#000000' }}>
          <CameraView style={StyleSheet.absoluteFill} barcodeScannerSettings={{ barcodeTypes: types }} onBarcodeScanned={({ data, type }) => {
            if (done.current || !data) return;
            done.current = true;
            success();
            // iPhones name some a little differently.
            onCode(data, types.find((t) => t === type || type.toLowerCase().replace(/^.*\./, '').replace('-', '') === t.replace('_', '')) ?? 'code128');
          }} />
        </View>
      ) : allowed && asked ? <T>{errorMessage(new Error('camera_denied'))}</T> : null}
      <T kind="small">Hold the code on your card in front of the camera.</T>
      <Button kind="plain" label="Type the number instead" onPress={onClose} />
    </View>
  );
}
