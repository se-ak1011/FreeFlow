import type { Caller } from './http.ts';

const LABELS: Record<string, string> = {
  communication_style: 'Communication style',
  personality: 'Personality',
  emotional_needs: 'Emotional needs',
  conflict_responses: 'Responses to conflict',
  communication_difficulties: 'Communication difficulties',
  common_misunderstandings: 'Common misunderstandings',
  sensitivities: 'Sensitivities',
  receiving_difficult_info: 'Prefers to receive difficult information',
  stress_reactions: 'Reactions under stress',
  expressing_frustration: 'How they express frustration',
  conflict_resolution: 'Preferred conflict resolution',
};

export interface Person {
  id: string;
  name: string;
  /** Communication profile as readable text; empty when nothing is filled in. */
  profile: string;
}

/** The caller and, when connected, their partner. RLS guarantees no one else is visible. */
export async function loadCouple({ db, userId }: Caller): Promise<{
  me: Person;
  partner: Person | null;
  relationshipId: string | null;
}> {
  const [people, profiles, membership] = await Promise.all([
    db.from('profiles').select('id, display_name'),
    db.from('communication_profiles').select('*'),
    db.from('relationship_members').select('relationship_id').eq('user_id', userId).is('left_at', null).maybeSingle(),
  ]);
  const error = people.error ?? profiles.error ?? membership.error;
  if (error) throw error;

  const toPerson = (row: { id: string; display_name: string }): Person => {
    const profile = profiles.data!.find((p) => p.user_id === row.id);
    return {
      id: row.id,
      name: row.display_name,
      profile: Object.entries(LABELS)
        .filter(([key]) => profile?.[key]?.trim())
        .map(([key, label]) => `${label}: ${profile[key].trim()}`)
        .join('\n'),
    };
  };
  const partner = people.data!.find((p) => p.id !== userId);
  return {
    me: toPerson(people.data!.find((p) => p.id === userId)!),
    partner: partner ? toPerson(partner) : null,
    relationshipId: membership.data?.relationship_id ?? null,
  };
}

export const profileOrGap = (person: Person | null) =>
  person?.profile || 'Not filled in. Say where this limits what you can tell, and do not invent traits.';
