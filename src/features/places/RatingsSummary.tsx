import { StyleSheet, Text, View } from 'react-native';

import { legacyRating, partnerRating } from '@/features/places/ratings';
import type { Place, Rating } from '@/features/places/types';
import type { AppUser } from '@/features/users/api';
import { colors, fonts, spacing } from '@/theme';

type Props = {
  place: Pick<Place, 'rating' | 'ratings'>;
  myUid: string;
  /** Current user's rating as edited in the form (live). */
  myValue: Rating | null;
  users: readonly AppUser[];
};

function stars(value: Rating | null): string {
  return value === null ? 'pas encore noté' : `${'★'.repeat(value)}${'☆'.repeat(5 - value)}`;
}

export function RatingsSummary({ place, myUid, myValue, users }: Props) {
  const legacy = legacyRating(place);
  if (legacy !== null) {
    return (
      <View style={styles.box}>
        <Text style={styles.line}>Note commune {stars(legacy)}</Text>
        <Text style={styles.hint}>Ta note remplacera la note commune.</Text>
      </View>
    );
  }

  const partner = partnerRating(place, myUid);
  const partnerUser = users.find((appUser) => appUser.id !== myUid);
  const partnerName = partnerUser?.displayName ?? 'L’autre';

  return (
    <View style={styles.box}>
      <Text style={styles.line}>
        Toi {stars(myValue)} · {partnerName} {stars(partner?.rating ?? null)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    marginTop: spacing.sm,
    gap: 2,
  },
  line: {
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
});
