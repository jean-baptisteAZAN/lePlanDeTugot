import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Alert, FlatList, Image, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CheckBox } from '@/components/CheckBox';
import { CollapsibleHeader } from '@/components/CollapsibleHeader';
import { useAuth } from '@/features/auth/AuthProvider';
import { notifyPartnerVideo } from '@/features/push/notifyPartner';
import { useUsers } from '@/features/users/UsersProvider';
import {
  createVideo,
  deleteVideo,
  setVideoSeen,
  updateVideo,
  type Video,
  VIDEO_COMMENT_MAX,
  VIDEO_TITLE_MAX,
} from '@/features/videos/api';
import { useVideos } from '@/features/videos/useVideos';
import { fetchVideoInfo, parseVideoId, watchUrl } from '@/features/videos/youtube';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

type Row = { kind: 'video'; video: Video } | { kind: 'header'; count: number };

export default function VideosScreen() {
  const { user } = useAuth();
  const { videos, loading, error } = useVideos();
  const { users, usersById } = useUsers();
  const [adding, setAdding] = useState(false);
  const [link, setLink] = useState('');
  const [comment, setComment] = useState('');
  const [manualTitle, setManualTitle] = useState('');
  const [needsTitle, setNeedsTitle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showSeen, setShowSeen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftComment, setDraftComment] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const trimmedLink = link.trim();
  const trimmedComment = comment.trim();
  const trimmedTitle = manualTitle.trim();
  const trimmedDraftTitle = draftTitle.trim();

  const rows = useMemo<Row[]>(() => {
    const unseen = videos.filter((video) => !video.seen);
    const seen = videos.filter((video) => video.seen);
    const result: Row[] = unseen.map((video) => ({ kind: 'video', video }));
    if (seen.length > 0) {
      result.push({ kind: 'header', count: seen.length });
      if (showSeen) {
        seen.forEach((video) => result.push({ kind: 'video', video }));
      }
    }
    return result;
  }, [videos, showSeen]);

  function reset() {
    setLink('');
    setComment('');
    setManualTitle('');
    setNeedsTitle(false);
    setAdding(false);
  }

  async function handleAdd() {
    if (saving || trimmedLink.length === 0) return;
    const videoId = parseVideoId(trimmedLink);
    if (!videoId) {
      Alert.alert('Presque !', 'Colle un lien YouTube (youtube.com ou youtu.be).');
      return;
    }
    if (needsTitle && trimmedTitle.length === 0) {
      Alert.alert('Presque !', 'Donne un titre à la vidéo.');
      return;
    }

    setSaving(true);
    try {
      const info = needsTitle ? null : await fetchVideoInfo(videoId);
      if (!info && !needsTitle) {
        setNeedsTitle(true);
        Alert.alert('Titre introuvable', 'YouTube n’a pas répondu, ajoute le titre à la main.');
        return;
      }
      const title = (info?.title ?? trimmedTitle).slice(0, VIDEO_TITLE_MAX);
      await createVideo({
        videoId,
        url: watchUrl(videoId),
        title,
        channel: info?.channel ?? null,
        thumbnailUrl: info?.thumbnailUrl ?? null,
        comment: trimmedComment.length > 0 ? trimmedComment.slice(0, VIDEO_COMMENT_MAX) : null,
      });
      if (user) {
        void notifyPartnerVideo(title, users, user.uid);
      }
      reset();
    } catch (cause) {
      console.warn('Video save failed', cause);
      Alert.alert('Oups', 'Impossible d’ajouter la vidéo, réessaie.');
    } finally {
      setSaving(false);
    }
  }

  function openVideo(video: Video) {
    Linking.openURL(video.url).catch(() => Alert.alert('Oups', 'Impossible d’ouvrir YouTube.'));
  }

  function startEdit(video: Video) {
    setEditingId(video.id);
    setDraftTitle(video.title);
    setDraftComment(video.comment ?? '');
  }

  function cancelEdit() {
    setEditingId(null);
    setDraftTitle('');
    setDraftComment('');
  }

  async function saveEdit(video: Video) {
    if (savingEdit || trimmedDraftTitle.length === 0) return;
    const nextComment = draftComment.trim().length > 0 ? draftComment.trim() : null;
    if (trimmedDraftTitle === video.title && nextComment === video.comment) {
      cancelEdit();
      return;
    }
    setSavingEdit(true);
    try {
      await updateVideo(video.id, { title: trimmedDraftTitle, comment: nextComment });
      cancelEdit();
    } catch (cause) {
      console.warn('Video update failed', cause);
      Alert.alert('Oups', 'Impossible d’enregistrer, réessaie.');
    } finally {
      setSavingEdit(false);
    }
  }

  function toggleSeen(video: Video) {
    setVideoSeen(video.id, !video.seen).catch((cause: unknown) => {
      console.warn('Video seen toggle failed', cause);
      Alert.alert('Oups', 'Impossible de mettre à jour, réessaie.');
    });
  }

  function confirmDelete(video: Video) {
    Alert.alert('Supprimer cette vidéo ?', video.title, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleteVideo(video.id)
            .then(cancelEdit)
            .catch((cause: unknown) => {
              console.warn('Video delete failed', cause);
              Alert.alert('Oups', 'Suppression impossible, réessaie.');
            });
        },
      },
    ]);
  }

  function metaFor(video: Video): string {
    const date = video.createdAt.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const author = usersById[video.createdBy]?.displayName;
    const parts = [video.channel, author ? `par ${author}` : null, date].filter((part) => part !== null);
    return parts.join(' · ');
  }

  function renderThumb(video: Video) {
    return (
      <Pressable onPress={() => openVideo(video)} accessibilityRole="button" accessibilityLabel={video.title}>
        {video.thumbnailUrl ? (
          <Image
            source={{ uri: video.thumbnailUrl }}
            style={video.seen ? styles.thumbSmall : styles.thumb}
            resizeMode="cover"
          />
        ) : (
          <View style={[video.seen ? styles.thumbSmall : styles.thumb, styles.thumbFallback]}>
            <Ionicons name="logo-youtube" size={video.seen ? 22 : 32} color={colors.danger} />
          </View>
        )}
      </Pressable>
    );
  }

  function renderEditor(video: Video) {
    return (
      <View style={[styles.card, styles.editor]}>
        <TextInput
          style={styles.input}
          value={draftTitle}
          onChangeText={setDraftTitle}
          placeholder="Titre de la vidéo"
          placeholderTextColor={colors.inkFaint}
          maxLength={VIDEO_TITLE_MAX}
          autoFocus
        />
        <TextInput
          style={[styles.input, styles.multiline]}
          value={draftComment}
          onChangeText={setDraftComment}
          placeholder="Commentaire (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={VIDEO_COMMENT_MAX}
          multiline
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={cancelEdit} style={styles.action} />
          <Button
            label="Enregistrer"
            onPress={() => saveEdit(video)}
            loading={savingEdit}
            disabled={trimmedDraftTitle.length === 0}
            style={styles.action}
          />
        </View>
        <Button label="Supprimer" variant="danger" icon="trash-outline" onPress={() => confirmDelete(video)} />
      </View>
    );
  }

  function renderVideo(video: Video) {
    if (video.id === editingId) {
      return renderEditor(video);
    }
    if (video.seen) {
      return (
        <View style={[styles.card, styles.cardSeen]}>
          <CheckBox checked onPress={() => toggleSeen(video)} accessibilityLabel={`Vu : « ${video.title} »`} />
          {renderThumb(video)}
          <Pressable style={styles.texts} onPress={() => openVideo(video)} accessibilityRole="button">
            <Text style={[styles.title, styles.titleSeen]} numberOfLines={2}>
              {video.title}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {metaFor(video)}
            </Text>
          </Pressable>
          {renderEditButton(video)}
        </View>
      );
    }
    return (
      <View style={styles.card}>
        {renderThumb(video)}
        <View style={styles.body}>
          <CheckBox
            checked={false}
            onPress={() => toggleSeen(video)}
            accessibilityLabel={`Vu : « ${video.title} »`}
          />
          <Pressable style={styles.texts} onPress={() => openVideo(video)} accessibilityRole="button">
            <Text style={styles.title}>{video.title}</Text>
            <Text style={styles.meta}>{metaFor(video)}</Text>
            {video.comment ? <Text style={styles.comment}>{video.comment}</Text> : null}
          </Pressable>
          {renderEditButton(video)}
        </View>
      </View>
    );
  }

  function renderEditButton(video: Video) {
    return (
      <Pressable
        onPress={() => startEdit(video)}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Modifier « ${video.title} »`}
      >
        <Ionicons name="pencil" size={20} color={colors.inkMuted} />
      </Pressable>
    );
  }

  function renderForm() {
    if (!adding) {
      return (
        <View style={styles.composer}>
          <Button label="Ajouter une vidéo" icon="add" onPress={() => setAdding(true)} />
        </View>
      );
    }
    return (
      <View style={styles.composer}>
        <TextInput
          style={styles.input}
          value={link}
          onChangeText={setLink}
          placeholder="Lien YouTube"
          placeholderTextColor={colors.inkFaint}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          autoFocus
        />
        {needsTitle ? (
          <TextInput
            style={styles.input}
            value={manualTitle}
            onChangeText={setManualTitle}
            placeholder="Titre de la vidéo"
            placeholderTextColor={colors.inkFaint}
            maxLength={VIDEO_TITLE_MAX}
          />
        ) : null}
        <TextInput
          style={[styles.input, styles.multiline]}
          value={comment}
          onChangeText={setComment}
          placeholder="Commentaire (optionnel)"
          placeholderTextColor={colors.inkFaint}
          maxLength={VIDEO_COMMENT_MAX}
          multiline
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={reset} style={styles.action} />
          <Button
            label="Ajouter"
            onPress={handleAdd}
            loading={saving}
            disabled={trimmedLink.length === 0}
            style={styles.action}
          />
        </View>
      </View>
    );
  }

  function renderList() {
    if (loading) {
      return <CenteredMessage loading text="Chargement…" />;
    }
    if (error) {
      return <CenteredMessage text="Impossible de charger les vidéos" />;
    }
    if (videos.length === 0) {
      return <CenteredMessage text="Aucune vidéo pour l’instant. Colle le premier lien !" />;
    }
    return (
      <FlatList
        data={rows}
        keyExtractor={(row) => (row.kind === 'header' ? 'seen-header' : row.video.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <CollapsibleHeader
              title="Déjà vues"
              count={item.count}
              expanded={showSeen}
              onPress={() => setShowSeen((value) => !value)}
            />
          ) : (
            renderVideo(item.video)
          )
        }
      />
    );
  }

  return (
    <View style={styles.container}>
      {renderForm()}
      {renderList()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.paper,
  },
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
  thumb: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderTopLeftRadius: radius.md - stroke,
    borderTopRightRadius: radius.md - stroke,
    borderBottomWidth: stroke,
    borderBottomColor: colors.ink,
  },
  thumbSmall: {
    width: 96,
    aspectRatio: 16 / 9,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
  },
  thumbFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.paper,
  },
  cardSeen: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    opacity: 0.55,
    boxShadow: [],
  },
  editor: {
    gap: spacing.sm,
    padding: spacing.md,
  },
  body: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  texts: {
    flex: 1,
    gap: 2,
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
});
