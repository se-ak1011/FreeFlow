import { useState } from 'react';
import { Button, Empty, List, Row, Screen, Section, T } from '@/components/ui';
import { useCouple } from '@/features/account/session';
import { useBridges, useProfiles } from '@/features/dashboard/data';
import { bridgeStage } from '@/features/us/bridge';
import { StartBridge } from '@/features/us/start-bridge';
import { stampLabel } from '@/lib/dates';
import type { Bridge } from '@/lib/types';

export default function Bridges() {
  const { me, partner, partnerName } = useCouple();
  const all = useBridges(20_000);
  const profiles = useProfiles();
  const [starting, setStarting] = useState(false);
  const stage = (b: Bridge) => bridgeStage(b, me.id);
  const words = { write: 'Write your side', waiting: 'Not ready yet', stuck: 'Not finished', done: '' };
  const open = (all.data ?? []).filter((b) => stage(b) !== 'done');
  const done = (all.data ?? []).filter((b) => stage(b) === 'done');
  const missing = [
    !profiles.data?.some((p) => p.user_id === me.id) && 'you',
    partner && !profiles.data?.some((p) => p.user_id === partner.id) && partner.display_name,
  ].filter(Boolean);
  return (
    <>
      <Screen title="Bridge" locked audience="Nobody sees what the other wrote" loads={[all, profiles]}>
        <T>When something is between you. You each write your own side, and Flow shows what each of you is really saying, what you share, where you differ, and a gentle way to start talking. A bridge, not a judge.</T>
        <Button premium label="Start a bridge" icon="plus" disabled={!partner} onPress={() => setStarting(true)} />
        {partner ? null : <T kind="small">This works once your partner has joined.</T>}
        {partner && missing.length ? <T kind="small">No communication profile yet for {missing.join(' and ')}. A bridge works without it, but better with it.</T> : null}
        {open.length ? (
          <Section title="Open">
            <List>
              {open.map((b) => <Row key={b.id} icon="git-merge" title={b.topic} detail={b.created_by !== me.id && stage(b) === 'write' ? `${partnerName} would like to talk this through. ${words.write}` : words[stage(b)]}
                href={{ pathname: '/us/bridges/[id]', params: { id: b.id } }} />)}
            </List>
          </Section>
        ) : null}
        <Section title="Earlier">
          {done.length ? (
            <List>{done.map((b) => <Row key={b.id} title={b.topic} detail={stampLabel(b.finished_at!)} href={{ pathname: '/us/bridges/[id]', params: { id: b.id } }} />)}</List>
          ) : <Empty text="Bridges you finished stay here to look back on." />}
        </Section>
        <List><Row icon="life-buoy" title="Get help" detail="When it’s more than a disagreement" href="/us/help" /></List>
      </Screen>
      {starting ? <StartBridge onClose={() => setStarting(false)} /> : null}
    </>
  );
}
