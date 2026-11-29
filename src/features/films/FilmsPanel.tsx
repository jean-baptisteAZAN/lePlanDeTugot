import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CheckBox } from '@/components/CheckBox';
import { CollapsibleHeader } from '@/components/CollapsibleHeader';
import {
  deleteFilm,
  type Film,
  FILM_COMMENT_MAX,
  FILM_TITLE_MAX,
  setFilmSeen,
  updateFilm,
} from '@/features/films/api';
import { FilmComposer } from '@/features/films/FilmComposer';
import { describeFilm } from '@/features/films/tmdb';
import { useFilms } from '@/features/films/useFilms';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

type Row = { kind: 'film'; film: Film } | { kind: 'header'; count: number };

export function FilmsPanel() {
  const { films, loading, error } = useFilms();
  const { usersById } = useUsers();
  const [showSeen, setShowSeen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftComment, setDraftComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const trimmedDraftTitle = draftTitle.trim();

  const rows = useMemo<Row[]>(() => {
    const unseen = films.filter((film) => !film.seen);
    const seen = films.filter((film) => film.seen);
    const result: Row[] = unseen.map((film) => ({ kind: 'film', film }));
    if (seen.length > 0) {
      result.push({ kind: 'header', count: seen.length });
      if (showSeen) {
        seen.forEach((film) => result.push({ kind: 'film', film }));
      }
    }
    return result;
  }, [films, showSeen]);

  function toggleExpanded(film: Film) {
    setExpandedId((current) => (current === film.id ? null : film.id));
  }

  function startEdit(film: Film) {
    setEditingId(film.id);
    setDraftTitle(film.title);
    setDraftComment(film.comment ?? '');
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftTitle('');
    setDraftComment('');
  }

  async function saveEdit(film: Film) {
    if (savingEdit || trimmedDraftTitle.length === 0) return;
    const nextComment = draftComment.trim().length > 0 ? draftComment.trim() : null;
    if (trimmedDraftTitle === film.title && nextComment === film.comment) {
      cancelEdit();
      return;
    }
    setSavingEdit(true);
    try {
      await updateFilm(film.id, { title: trimmedDraftTitle, comment: nextComment });
      cancelEdit();
    } catch (cause) {
      console.warn('Film update failed', cause);
      Alert.alert('Oups', 'Impossible d’enregistrer, réessaie.');
    } finally {
      setSavingEdit(false);
    }
  }

  function toggleSeen(film: Film) {
    setFilmSeen(film.id, !film.seen).catch((cause: unknown) => {
      console.warn('Film seen toggle failed', cause);
      Alert.alert('Oups', 'Impossible de mettre à jour, réessaie.');
    });
  }

  function confirmDelete(film: Film) {
    Alert.alert('Supprimer ce film ?', film.title, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleteFilm(film.id)
            .then(cancelEdit)
            .catch((cause: unknown) => {
              console.warn('Film delete failed', cause);
              Alert.alert('Oups', 'Suppression impossible, réessaie.');
            });
        },
      },
    ]);
  }

  function metaFor(film: Film): string {
    const author = usersById[film.createdBy]?.displayName;
    return author ? `${describeFilm(film)} · par ${author}` : describeFilm(film);
  }

  function renderPoster(film: Film) {
    const style = film.seen ? styles.posterSmall : styles.poster;
    return (
      <Pressable
        onPress={() => toggleExpanded(film)}
        accessibilityRole="button"
        accessibilityLabel={film.title}
        accessibilityState={{ expanded: expandedId === film.id }}
      >
        {film.posterUrl ? (
          <Image source={{ uri: film.posterUrl }} style={style} resizeMode="cover" />
        ) : (
          <View style={[style, styles.posterFallback]}>
            <Ionicons name={film.mediaType === 'tv' ? 'tv-outline' : 'film-outline'} size={film.seen ? 16 : 24} color={colors.inkMuted} />
          </View>
        )}
      </Pressable>
    );
  }

  function renderEditButton(film: Film) {
    return (
      <Pressable
        onPress={() => startEdit(film)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Modifier « ${film.title} »`}
      >
        <Ionicons name="pencil" size={20} color={colors.inkMuted} />
      </Pressable>
    );
  }

  function renderEditor(film: Film) {
    return (
      <View style={[styles.card, styles.editor]}>
        <TextInput
          style={styles.input}
          value={draftTitle}
          onChangeText={setDraftTitle}
          placeholder="Titre"
          placeholderTextColor={colors.inkFaint}
          maxLength={FILM_TITLE_MAX}
          autoFocus
        />
        <TextInput
          style={[styles.input, styles.multiline]}
          value={draftComment}
          onChangeText={setDraftComment}
          placeholder="Commentaire (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={FILM_COMMENT_MAX}
          multiline
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={cancelEdit} style={styles.action} />
          <Button
            label="Enregistrer"
            onPress={() => saveEdit(film)}
            loading={savingEdit}
            disabled={trimmedDraftTitle.length === 0}
            style={styles.action}
          />
        </View>
        <Button label="Supprimer" variant="danger" icon="trash-outline" onPress={() => confirmDelete(film)} />
      </View>
    );
  }

  function renderFilm(film: Film) {
    if (film.id === editingId) {
      return renderEditor(film);
    }
    const expanded = expandedId === film.id;
    return (
      <View style={[styles.card, styles.cardRow, film.seen && styles.cardSeen]}>
        {renderPoster(film)}
        <Pressable style={styles.texts} onPress={() => toggleExpanded(film)} accessibilityRole="button">
          <Text style={[styles.title, film.seen && styles.titleSeen]} numberOfLines={expanded ? undefined : 2}>
            {film.title}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {metaFor(film)}
          </Text>
          {film.comment && (!film.seen || expanded) ? <Text style={styles.comment}>{film.comment}</Text> : null}
          {expanded && film.overview ? <Text style={styles.overview}>{film.overview}</Text> : null}
        </Pressable>
        <View style={styles.side}>
          <CheckBox
            checked={film.seen}
            onPress={() => toggleSeen(film)}
            accessibilityLabel={`Vu : « ${film.title} »`}
          />
          {renderEditButton(film)}
        </View>
      </View>
    );
  }

  function renderList() {
    if (loading) {
      return <CenteredMessage loading text="Chargement…" />;
    }
    if (error) {
      return <CenteredMessage text="Impossible de charger les films" />;
    }
    if (films.length === 0) {
      return <CenteredMessage text="Aucun film pour l’instant. Ajoute le premier !" />;
    }
    return (
      <FlatList
        data={rows}
        keyExtractor={(row) => (row.kind === 'header' ? 'seen-header' : row.film.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <CollapsibleHeader
              title="Déjà vus"
              count={item.count}
              expanded={showSeen}
              onPress={() => setShowSeen((value) => !value)}
            />
          ) : (
            renderFilm(item.film)
          )
        }
      />
    );
  }

  return (
    <View style={styles.container}>
      <FilmComposer />
      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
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
  listContent: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl * 2,
  },
  card: {
    marginRight: 4,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.md,
  },
  cardSeen: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
    opacity: 0.55,
    boxShadow: [],
  },
  editor: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  poster: {
    width: 64,
    aspectRatio: 2 / 3,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  posterSmall: {
    width: 36,
    aspectRatio: 2 / 3,
    borderRadius: 4,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  posterFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  texts: {
    flex: 1,
    gap: 2,
  },
  side: {
    alignItems: 'center',
    gap: spacing.md,
  },
  title: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  titleSeen: {
    fontSize: 14,
    textDecorationLine: 'line-through',
  },
  meta: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
  comment: {
    marginTop: spacing.xs,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
  },
  overview: {
    marginTop: spacing.xs,
    fontFamily: fonts.regular,
    fontSize: 13,
    color: colors.inkMuted,
  },
});
