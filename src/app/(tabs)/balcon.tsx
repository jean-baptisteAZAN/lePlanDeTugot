import { useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { CheckBox } from '@/components/CheckBox';
import { CollapsibleHeader } from '@/components/CollapsibleHeader';
import {
  createNote,
  deleteNote,
  type Note,
  NOTE_TITLE_MAX,
  setNoteDone,
  updateNoteTitle,
} from '@/features/notes/api';
import { useNotes } from '@/features/notes/useNotes';
import { useUsers } from '@/features/users/UsersProvider';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

const TILTS = ['-1deg', '0.8deg', '-0.4deg', '1.1deg'];

type Row = { kind: 'note'; note: Note; index: number } | { kind: 'header'; count: number };

export default function BalconScreen() {
  const { notes, loading, error } = useNotes();
  const { usersById } = useUsers();
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [showDone, setShowDone] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const trimmed = title.trim();
  const trimmedDraft = draft.trim();

  const rows = useMemo<Row[]>(() => {
    const open = notes.filter((note) => !note.done);
    const done = notes.filter((note) => note.done);
    const result: Row[] = open.map((note, index) => ({ kind: 'note', note, index }));
    if (done.length > 0) {
      result.push({ kind: 'header', count: done.length });
      if (showDone) {
        done.forEach((note, index) => result.push({ kind: 'note', note, index: open.length + index }));
      }
    }
    return result;
  }, [notes, showDone]);

  async function handleAdd() {
    if (trimmed.length === 0 || saving) return;
    setSaving(true);
    try {
      await createNote(trimmed);
      setTitle('');
    } catch (cause) {
      console.warn('Note save failed', cause);
      Alert.alert('Oups', 'Impossible d’ajouter la note, réessaie.');
    } finally {
      setSaving(false);
    }
  }

  function startEdit(note: Note) {
    setEditingId(note.id);
    setDraft(note.title);
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft('');
  }

  async function saveEdit(note: Note) {
    if (savingEdit || trimmedDraft.length === 0) return;
    if (trimmedDraft === note.title) {
      cancelEdit();
      return;
    }
    setSavingEdit(true);
    try {
      await updateNoteTitle(note.id, trimmedDraft);
      cancelEdit();
    } catch (cause) {
      console.warn('Note update failed', cause);
      Alert.alert('Oups', 'Impossible d’enregistrer, réessaie.');
    } finally {
      setSavingEdit(false);
    }
  }

  function toggleDone(note: Note) {
    setNoteDone(note.id, !note.done).catch((cause: unknown) => {
      console.warn('Note done toggle failed', cause);
      Alert.alert('Oups', 'Impossible de mettre à jour, réessaie.');
    });
  }

  function confirmDelete(note: Note) {
    Alert.alert('Supprimer cette note ?', note.title, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () => {
          deleteNote(note.id)
            .then(cancelEdit)
            .catch((cause: unknown) => {
              console.warn('Note delete failed', cause);
              Alert.alert('Oups', 'Suppression impossible, réessaie.');
            });
        },
      },
    ]);
  }

  function metaFor(note: Note): string {
    const date = note.createdAt.toDate().toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
    const author = usersById[note.createdBy]?.displayName;
    return author ? `par ${author} · ${date}` : date;
  }

  function renderEditor(note: Note) {
    return (
      <View style={[styles.note, styles.editor]}>
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Titre de la note"
          placeholderTextColor={colors.inkFaint}
          maxLength={NOTE_TITLE_MAX}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => saveEdit(note)}
        />
        <View style={styles.actions}>
          <Button label="Annuler" variant="secondary" onPress={cancelEdit} style={styles.action} />
          <Button
            label="Enregistrer"
            onPress={() => saveEdit(note)}
            loading={savingEdit}
            disabled={trimmedDraft.length === 0}
            style={styles.action}
          />
        </View>
        <Button label="Supprimer" variant="danger" icon="trash-outline" onPress={() => confirmDelete(note)} />
      </View>
    );
  }

  function renderNote(note: Note, index: number) {
    if (note.id === editingId) {
      return renderEditor(note);
    }
    return (
      <View
        style={[
          styles.note,
          note.done && styles.noteDone,
          { transform: [{ rotate: TILTS[index % TILTS.length] }] },
        ]}
      >
        <CheckBox
          checked={note.done}
          onPress={() => toggleDone(note)}
          accessibilityLabel={`On en a parlé : « ${note.title} »`}
        />
        <Pressable
          style={styles.noteMain}
          onPress={() => startEdit(note)}
          accessibilityRole="button"
          accessibilityLabel={`Modifier « ${note.title} »`}
        >
          <Text style={[styles.noteTitle, note.done && styles.noteTitleDone]}>{note.title}</Text>
          <Text style={styles.noteMeta}>{metaFor(note)}</Text>
        </Pressable>
      </View>
    );
  }

  function renderList() {
    if (loading) {
      return <CenteredMessage loading text="Chargement…" />;
    }
    if (error) {
      return <CenteredMessage text="Impossible de charger les notes" />;
    }
    if (notes.length === 0) {
      return <CenteredMessage text="Rien sur le Balcon pour l’instant. Note le premier truc dont on a parlé !" />;
    }
    return (
      <FlatList
        data={rows}
        keyExtractor={(row) => (row.kind === 'header' ? 'done-header' : row.note.id)}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
        renderItem={({ item }) =>
          item.kind === 'header' ? (
            <CollapsibleHeader
              title="Déjà discuté"
              count={item.count}
              expanded={showDone}
              onPress={() => setShowDone((value) => !value)}
            />
          ) : (
            renderNote(item.note, item.index)
          )
        }
      />
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.composer}>
        <TextInput
          style={[styles.input, styles.composerInput]}
          value={title}
          onChangeText={setTitle}
          placeholder="Un truc à ne pas oublier…"
          placeholderTextColor={colors.inkFaint}
          maxLength={NOTE_TITLE_MAX}
          returnKeyType="done"
          onSubmitEditing={handleAdd}
        />
        <Button label="Ajouter" icon="add" onPress={handleAdd} loading={saving} disabled={trimmed.length === 0} />
      </View>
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
    flexDirection: 'row',
    alignItems: 'center',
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
  composerInput: {
    flex: 1,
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
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginRight: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
  noteDone: {
    opacity: 0.55,
    boxShadow: [],
  },
  editor: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: spacing.sm,
  },
  noteMain: {
    flex: 1,
    gap: 2,
  },
  noteTitle: {
    fontFamily: fonts.bold,
    fontSize: 16,
    color: colors.ink,
  },
  noteTitleDone: {
    textDecorationLine: 'line-through',
  },
  noteMeta: {
    fontFamily: fonts.medium,
    fontSize: 12,
    color: colors.inkMuted,
  },
});
