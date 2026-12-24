import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoardCard, Hint } from '@/components/board';
import { Field, Sheet } from '@/components/forms';
import { useColors } from '@/components/look';
import { Press } from '@/components/motion';
import { Button, IconButton, T, useAccent } from '@/components/ui';
import { useAction } from '@/lib/data';
import { stampLabel } from '@/lib/dates';
import { confirm, notify } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { success, tick } from '@/lib/haptics';
import { pickPhoto, pickPhotos, usePhoto } from '@/lib/photos';
import type { Business, BusinessPhoto } from '@/lib/types';
import { radius, space } from '@/theme';
import { addPhoto, deletePhoto, describePhoto } from './api';

const few = 6;
const nameOf = (photo: BusinessPhoto) => photo.caption || `Photo of ${stampLabel(photo.created_at)}`;

/** Screenshots of the progress and notes on paper, kept with the business. */
export function PhotosCard({ business }: { business: Business }) {
  const accent = useAccent();
  const { act } = useAction();
  const [adding, setAdding] = useState<{ from: 'camera' | 'library'; label: string } | null>(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const photos = business.business_photos;
  const at = photos.findIndex((p) => p.id === open);
  const add = async (from: 'camera' | 'library') => {
    try {
      const picked = from === 'camera' ? [await pickPhoto('camera')].filter((p) => p !== null) : await pickPhotos();
      for (const [i, photo] of picked.entries()) {
        setAdding({ from, label: picked.length > 1 ? `Adding ${i + 1} of ${picked.length}…` : 'Adding…' });
        if (!await act(() => addPhoto(business.id, photo))) return;
      }
      if (picked.length) success();
    } catch (error) {
      notify(errorMessage(error));
    } finally {
      setAdding(null);
    }
  };
  return (
    <BoardCard title="Photos and notes" icon="image" tone="lilac">
      {photos.length ? (
        <View style={styles.grid}>
          {(all ? photos : photos.slice(0, few)).map((p) => <Thumb key={p.id} photo={p} onPress={() => { tick(); setOpen(p.id); }} />)}
        </View>
      ) : <Hint>Screenshots of how it’s going, sketches, or a photo of notes on paper.</Hint>}
      {photos.length > few ? <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setAll(!all)}><T kind="small" size={13} strong color={accent.strong}>{all ? 'Show fewer' : `Show ${photos.length - few} more`}</T></Pressable> : null}
      <View style={styles.actions}>
        <Button small icon="image" label={adding?.from === 'library' ? adding.label : 'Add photos'} busy={adding?.from === 'library'} disabled={adding?.from === 'camera'} onPress={() => void add('library')} />
        <Button small kind="soft" icon="camera" label={adding?.from === 'camera' ? adding.label : 'Scan a note'} busy={adding?.from === 'camera'} disabled={adding?.from === 'library'} onPress={() => void add('camera')} />
      </View>
      {at >= 0 ? <Viewer photos={photos} at={at} go={(i) => { tick(); setOpen(photos[i].id); }} onClose={() => setOpen(null)} /> : null}
    </BoardCard>
  );
}

function Thumb({ photo, onPress }: { photo: BusinessPhoto; onPress: () => void }) {
  const colors = useColors();
  const source = usePhoto('receipts', photo.path);
  return (
    <Press accessibilityRole="button" accessibilityLabel={`Open ${nameOf(photo)}`} onPress={onPress} style={[styles.thumb, { backgroundColor: colors.line }]}>
      <Image source={source} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="top" />
      {photo.caption ? <View style={styles.caption}><T kind="small" size={11.5} color="#FFFFFF" numberOfLines={1}>{photo.caption}</T></View> : null}
    </Press>
  );
}

/** One photo across the whole screen, close enough to read what is on it. */
function Viewer({ photos, at, go, onClose }: { photos: BusinessPhoto[]; at: number; go: (at: number) => void; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const [editing, setEditing] = useState(false);
  const [near, setNear] = useState(false);
  const photo = photos[at];
  const move = (to: number) => { setNear(false); go(to); };
  return (
    <Modal animationType="fade" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: '#000000', paddingTop: insets.top, paddingBottom: insets.bottom }}>
        <View style={styles.bar}>
          <T kind="label" color="#FFFFFF" style={{ flex: 1, paddingLeft: space.s }}>{`${at + 1} of ${photos.length}`}</T>
          <IconButton name={near ? 'zoom-out' : 'zoom-in'} label={near ? 'See all of it' : 'Closer'} color="#FFFFFF" onPress={() => setNear(!near)} />
          <IconButton name="edit-2" label="Describe or delete" color="#FFFFFF" onPress={() => setEditing(true)} />
          <IconButton name="x" label="Close photo" color="#FFFFFF" onPress={onClose} />
        </View>
        <Zoom key={photo.id} photo={photo} near={near} setNear={setNear} />
        <View style={[styles.bar, { minHeight: 64 }]}>
          <IconButton name="chevron-left" label="Previous photo" color={at ? '#FFFFFF' : '#FFFFFF44'} onPress={() => { if (at) move(at - 1); }} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            {photo.caption ? <T color="#FFFFFF" numberOfLines={3} style={{ textAlign: 'center' }}>{photo.caption}</T> : null}
            <T kind="small" color="#C9C4D6">{stampLabel(photo.created_at)}</T>
          </View>
          <IconButton name="chevron-right" label="Next photo" color={at < photos.length - 1 ? '#FFFFFF' : '#FFFFFF44'} onPress={() => { if (at < photos.length - 1) move(at + 1); }} />
        </View>
        {editing ? <PhotoSheet photo={photo} onClose={() => setEditing(false)} onDeleted={() => { setEditing(false); onClose(); }} /> : null}
      </GestureHandlerRootView>
    </Modal>
  );
}

const closest = 5;
/** Pinch or tap twice to come closer, drag to look around. */
function Zoom({ photo, near, setNear }: { photo: BusinessPhoto; near: boolean; setNear: (near: boolean) => void }) {
  const source = usePhoto('receipts', photo.path);
  const { width, height } = useWindowDimensions();
  const [scale, x, y] = [useSharedValue(1), useSharedValue(0), useSharedValue(0)];
  const [scaled, fromX, fromY] = [useSharedValue(1), useSharedValue(0), useSharedValue(0)];
  // The button and tapping twice go through `near`. A pinch has its own size already.
  useEffect(() => {
    if (!near) { scale.set(withTiming(1)); x.set(withTiming(0)); y.set(withTiming(0)); } else if (scale.get() < 1.1) scale.set(withTiming(2.5));
  }, [near, scale, x, y]);
  const pinch = Gesture.Pinch().runOnJS(true)
    .onStart(() => scaled.set(scale.get()))
    .onUpdate((e) => scale.set(Math.min(closest, Math.max(1, scaled.get() * e.scale))))
    .onEnd(() => { const now = scale.get(); if (now < 1.1) scale.set(withTiming(1)); setNear(now >= 1.1); });
  const drag = Gesture.Pan().runOnJS(true).enabled(near)
    .onStart(() => { fromX.set(x.get()); fromY.set(y.get()); })
    .onUpdate((e) => {
      const [sideways, down] = [(width * (scale.get() - 1)) / 2, (height * (scale.get() - 1)) / 2];
      x.set(Math.min(sideways, Math.max(-sideways, fromX.get() + e.translationX)));
      y.set(Math.min(down, Math.max(-down, fromY.get() + e.translationY)));
    });
  const twice = Gesture.Tap().runOnJS(true).numberOfTaps(2).onEnd(() => setNear(!near));
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }] }));
  return (
    <GestureDetector gesture={Gesture.Race(twice, Gesture.Simultaneous(pinch, drag))}>
      <View style={{ flex: 1, overflow: 'hidden' }}>
        <Animated.View style={[{ flex: 1 }, style]}>
          <Image source={source} style={{ flex: 1 }} contentFit="contain" accessibilityLabel={nameOf(photo)} />
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function PhotoSheet({ photo, onClose, onDeleted }: { photo: BusinessPhoto; onClose: () => void; onDeleted: () => void }) {
  const { act, busy } = useAction();
  const [caption, setCaption] = useState(photo.caption);
  return (
    <Sheet title="This photo" onClose={onClose}>
      <Field label="What is it? (optional)" placeholder="First sketch of the label" value={caption} onChangeText={setCaption} maxLength={300} />
      <Button label="Save" busy={busy} onPress={async () => { if (await act(() => describePhoto(photo.id, caption.trim()))) onClose(); }} />
      <Button kind="danger" label="Delete photo" onPress={() => confirm('Delete this photo?', 'It stays in your phone’s own photos, if it came from there.', 'Delete', async () => { if (await act(() => deletePhoto(photo))) onDeleted(); })} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  thumb: { width: '31.3%', aspectRatio: 1, borderRadius: radius.s, overflow: 'hidden' },
  caption: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: '#000000AA' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  bar: { flexDirection: 'row', alignItems: 'center', gap: space.s, padding: space.s },
});
