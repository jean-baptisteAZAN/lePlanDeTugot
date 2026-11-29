import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useAuth } from '@/features/auth/AuthProvider';
import { createFilm, FILM_COMMENT_MAX, FILM_TITLE_MAX, type FilmMediaType } from '@/features/films/api';
import { describeFilm, type FilmSearchResult, tmdbEnabled } from '@/features/films/tmdb';
import { useFilmSearch } from '@/features/films/useFilmSearch';
import { notifyPartnerFilm } from '@/features/push/notifyPartner';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

/** search: typing with TMDB suggestions; picked: a TMDB result preview; manual: free title, no TMDB sheet. */
type Step = 'search' | 'picked' | 'manual';

const MEDIA_OPTIONS = [
  { value: 'movie', label: 'Film' },
  { value: 'tv', label: 'Série' },
] as const satisfies readonly { value: FilmMediaType; label: string }[];

export function FilmComposer() {
  const { user } = useAuth();
  const { users } = useUsers();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(tmdbEnabled ? 'search' : 'manual');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<FilmSearchResult | null>(null);
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<FilmMediaType>('movie');
  const [comment, setComment] = useState('');
  const [saving, setSaving] = useState(false);

  const { results, loading, error, active } = useFilmSearch(query, open && step === 'search');
  const typed = query.trim();
  const trimmedManualTitle = manualTitle.trim();

  function reset() {
    setOpen(false);
    setStep(tmdbEnabled ? 'search' : 'manual');
    setQuery('');
    setPicked(null);
    setManualTitle('');
    setManualType('movie');
    setComment('');
  }

  function pick(result: FilmSearchResult) {
    setPicked(result);
    setStep('picked');
  }

  function goManual() {
    setManualTitle(typed.slice(0, FILM_TITLE_MAX));
    setStep('manual');
  }

  async function handleAdd() {
    if (saving) return;
    const trimmedComment = comment.trim();
    const input =
      step === 'picked' && picked
        ? {
            tmdbId: picked.tmdbId,
            mediaType: picked.mediaType,
            title: picked.title.slice(0, FILM_TITLE_MAX),
            year: picked.year,
            posterUrl: picked.posterUrl,
            overview: picked.overview,
            comment: trimmedComment.length > 0 ? trimmedComment : null,
          }
        : {
            tmdbId: null,
            mediaType: manualType,
            title: trimmedManualTitle.slice(0, FILM_TITLE_MAX),
            year: null,
            posterUrl: null,
            overview: null,
            comment: trimmedComment.length > 0 ? trimmedComment : null,
          };
    if (input.title.length === 0) {
      Alert.alert('Presque !', 'Donne un titre au film.');
      return;
    }
    setSaving(true);
    try {
      await createFilm(input);
      if (user) {
        void notifyPartnerFilm(input.title, users, user.uid);
      }
      reset();
    } catch (cause) {
      console.warn('Film save failed', cause);
      Alert.alert('Oups', 'Impossible d’ajouter le film, réessaie.');
    } finally {
      setSaving(false);
    }
  }

  if (!open) {
    return (
      <View style={styles.composer}>
        <Button label="Ajouter un film" icon="add" onPress={() => setOpen(true)} />
      </View>
    );
  }

  function renderCommentAndActions(canAdd: boolean) {
    return (
      <>
        <TextInput
          style={[styles.input, styles.multiline]}
          value={comment}
          onChangeText={setComment}
          placeholder="Commentaire (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={FILM_COMMENT_MAX}
          multiline
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={reset} style={styles.action} />
          <Button label="Ajouter" onPress={handleAdd} loading={saving} disabled={!canAdd} style={styles.action} />
        </View>
      </>
    );
  }

  if (step === 'picked' && picked) {
    return (
      <View style={styles.composer}>
        <View style={styles.preview}>
          {picked.posterUrl ? (
            <Image source={{ uri: picked.posterUrl }} style={styles.previewPoster} resizeMode="cover" />
          ) : (
            <View style={[styles.previewPoster, styles.posterFallback]}>
              <Ionicons name="film-outline" size={28} color={colors.inkMuted} />
            </View>
          )}
          <View style={styles.previewTexts}>
            <Text style={styles.previewTitle}>{picked.title}</Text>
            <Text style={styles.meta}>{describeFilm(picked)}</Text>
            {picked.overview ? (
              <Text style={styles.overview} numberOfLines={5}>
                {picked.overview}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => {
              setPicked(null);
              setStep('search');
            }}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Changer de film"
          >
            <Ionicons name="close" size={20} color={colors.inkMuted} />
          </Pressable>
        </View>
        {renderCommentAndActions(true)}
      </View>
    );
  }

  if (step === 'manual') {
    return (
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={manualTitle}
          onChangeText={setManualTitle}
          placeholder="Titre du film ou de la série"
          placeholderTextColor={colors.inkFaint}
          maxLength={FILM_TITLE_MAX}
          autoFocus
        />
        <SegmentedControl options={MEDIA_OPTIONS} value={manualType} onChange={setManualType} />
        {!tmdbEnabled ? <Text style={styles.hint}>Recherche de fiches indisponible, saisie manuelle.</Text> : null}
        {renderCommentAndActions(trimmedManualTitle.length > 0)}
      </View>
    );
  }

  const showList = active || typed.length > 0;
  return (
    <View style={styles.composer}>
      <View>
        <TextInput
          style={[styles.input, showList && styles.inputOpen]}
          value={query}
          onChangeText={setQuery}
          placeholder="Chercher un film ou une série"
          placeholderTextColor={colors.inkFaint}
          maxLength={FILM_TITLE_MAX}
          autoCorrect={false}
          autoFocus
          returnKeyType="search"
        />
        {showList ? (
          <View style={styles.list}>
            {loading ? (
              <View style={styles.statusRow}>
                <ActivityIndicator size="small" color={colors.inkMuted} />
                <Text style={styles.statusText}>Recherche…</Text>
              </View>
            ) : null}
            {error ? (
              <View style={styles.statusRow}>
                <Ionicons name="cloud-offline-outline" size={15} color={colors.inkMuted} />
                <Text style={styles.statusText}>{error}</Text>
              </View>
            ) : null}
            {results.map((result, index) => (
              <Pressable
                key={`${result.mediaType}-${result.tmdbId}`}
                onPress={() => pick(result)}
                style={({ pressed }) => [
                  styles.row,
                  (index > 0 || loading || !!error) && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`${result.title}, ${describeFilm(result)}`}
              >
                {result.posterUrl ? (
                  <Image source={{ uri: result.posterUrl }} style={styles.rowPoster} resizeMode="cover" />
                ) : (
                  <View style={[styles.rowPoster, styles.posterFallback]}>
                    <Ionicons name="film-outline" size={14} color={colors.inkMuted} />
                  </View>
                )}
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel} numberOfLines={1}>
                    {result.title}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {describeFilm(result)}
                  </Text>
                </View>
              </Pressable>
            ))}
            {typed.length > 0 ? (
              <Pressable
                onPress={goManual}
                style={({ pressed }) => [
                  styles.row,
                  (results.length > 0 || loading || !!error) && styles.rowDivider,
                  pressed && styles.rowPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Ajouter « ${typed} » sans fiche`}
              >
                <Ionicons name="create-outline" size={16} color={colors.cobalt} />
                <Text style={styles.keepLabel} numberOfLines={1}>
                  Ajouter « {typed} » sans fiche
                </Text>
              </Pressable>
            ) : null}
            {results.length > 0 ? <Text style={styles.attribution}>Données TMDB</Text> : null}
          </View>
        ) : null}
      </View>
      <View style={styles.actions}>
        <Button label="Annuler" variant="secondary" onPress={reset} style={styles.action} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  composer: {
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
  },
  input: {
    minHeight: 50,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    fontFamily: fonts.medium,
    fontSize: 16,
    color: colors.ink,
  },
  inputOpen: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  multiline: {
    minHeight: 64,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
  },
  hint: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  list: {
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderTopWidth: 0,
    borderColor: colors.ink,
    borderBottomLeftRadius: radius.md,
    borderBottomRightRadius: radius.md,
    overflow: 'hidden',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 40,
  },
  statusText: {
    flex: 1,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    minHeight: 44,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.inkFaint,
  },
  rowPressed: {
    backgroundColor: colors.paper,
  },
  rowPoster: {
    width: 30,
    aspectRatio: 2 / 3,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.ink,
  },
  posterFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  rowText: {
    flex: 1,
  },
  rowLabel: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
  },
  rowSub: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  keepLabel: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.cobalt,
  },
  attribution: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xs,
    textAlign: 'right',
    fontFamily: fonts.medium,
    fontSize: 10,
    color: colors.inkFaint,
  },
  preview: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
    marginRight: 4,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
  previewPoster: {
    width: 72,
    aspectRatio: 2 / 3,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  previewTexts: {
    flex: 1,
    gap: 2,
  },
  previewTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  meta: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  overview: {
    marginTop: spacing.xs,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.ink,
  },
});
