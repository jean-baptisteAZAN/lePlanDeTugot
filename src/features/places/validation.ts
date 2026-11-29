import type { PlaceInput } from '@/features/places/types';

export function normalizePlaceInput(input: PlaceInput): PlaceInput {
  const comment = input.comment?.trim() ?? '';
  return {
    ...input,
    name: input.name.trim(),
    comment: comment.length > 0 ? comment : null,
    rating: input.status === 'done' ? input.rating : null,
  };
}

/** `hasOtherRating`: the place is already rated by the partner (or has a legacy shared rating). */
export function validatePlaceInput(input: PlaceInput, hasOtherRating = false): string | null {
  if (input.name.length === 0) return 'Le nom est obligatoire';
  if (input.name.length > 200) return 'Le nom est trop long';
  if (input.status === 'done' && input.rating === null && !hasOtherRating) return 'Donne une note au lieu';
  if (input.comment !== null && input.comment.length > 2000) return 'Le commentaire est trop long';
  return null;
}
