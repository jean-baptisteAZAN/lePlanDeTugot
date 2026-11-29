import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { TicketHeader } from '@/components/TicketHeader';
import { type CellarItem, KIND_LABELS, type WineSnapshot } from '@/features/cellar/api';
import { computeTastingTips } from '@/features/cellar/tasting';
import {
  formatAlcohol,
  formatDecimal,
  translateFood,
  wineAcidityInfo,
  wineBodyInfo,
  wineElaborateLabel,
  wineTypeLabel,
} from '@/features/cellar/wineApi';
import { colors, fonts, hardShadow, radius, spacing, stroke } from '@/theme';

function join(parts: (string | null | undefined)[], separator = ' · '): string | null {
  const kept = parts.filter((part): part is string => typeof part === 'string' && part.trim().length > 0);
  return kept.length > 0 ? kept.join(separator) : null;
}

/** Ticket-style card used for every section of the sheet. */
export function SheetCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.card}>
      <TicketHeader label={label} />
      {children}
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

function Gauge({ label, value, level, max }: { label: string; value: string; level: number; max: number }) {
  return (
    <View style={styles.gaugeRow} accessible accessibilityLabel={`${label} : ${value}`}>
      <Text style={styles.gaugeLabel}>{label}</Text>
      <View style={styles.gaugeDots}>
        {Array.from({ length: max }, (_, index) => (
          <View key={index} style={[styles.gaugeDot, index < level && styles.gaugeDotOn]} />
        ))}
      </View>
      <Text style={styles.gaugeValue}>{value}</Text>
    </View>
  );
}

export function WineHeader({ item, author }: { item: CellarItem; author: string | undefined }) {
  const wine = item.wine;
  const color = wineTypeLabel(wine?.type);
  const createdOn = item.createdAt.toDate().toLocaleDateString('fr-FR');
  const meta = join([KIND_LABELS[item.kind], color, wine?.vintage ? String(wine.vintage) : null]);
  return (
    <View style={styles.header}>
      <Text style={styles.title}>{item.name}</Text>
      {meta ? <Text style={styles.headerMeta}>{meta}</Text> : null}
      {item.category ? (
        <View style={styles.chipRow}>
          <View style={styles.chip}>
            <Ionicons name="pricetag" size={14} color={colors.ink} />
            <Text style={styles.chipLabel} numberOfLines={1}>
              {item.category}
            </Text>
          </View>
        </View>
      ) : null}
      <Text style={styles.added}>
        {author ? `Ajouté par ${author} le ${createdOn}` : `Ajouté le ${createdOn}`}
      </Text>
    </View>
  );
}

/** All API-backed sections + local tasting tips; each section shows only when it has data. */
export function WineDetailsSections({ wine }: { wine: WineSnapshot }) {
  const body = wineBodyInfo(wine.body);
  const acidity = wineAcidityInfo(wine.acidity);
  const foods = Array.from(new Set(wine.pairings.map(translateFood)));
  const rating =
    wine.averageRating !== null && wine.averageRating > 0
      ? `★ ${formatDecimal(wine.averageRating)}${
          wine.ratingsCount ? ` (${wine.ratingsCount} avis)` : ''
        }`
      : null;
  const infos: { label: string; value: string | null }[] = [
    { label: 'Domaine', value: wine.wineryName },
    { label: 'Région', value: join([wine.regionName, wine.country]) },
    { label: 'Appellation', value: wine.appellation },
    { label: 'Classement', value: wine.classification },
    { label: 'Élaboration', value: wineElaborateLabel(wine.elaborate) },
    { label: 'Cépages', value: wine.grapes.length > 0 ? wine.grapes.join(', ') : null },
    {
      label: 'Degré',
      value: wine.alcoholContent !== null && wine.alcoholContent > 0 ? formatAlcohol(wine.alcoholContent) : null,
    },
    { label: 'Note moyenne', value: rating },
  ];
  const hasInfo = infos.some((info) => info.value);
  const tips = computeTastingTips(wine);

  return (
    <>
      {hasInfo ? (
        <SheetCard label="Le vin">
          {infos.map((info) => (
            <InfoRow key={info.label} label={info.label} value={info.value} />
          ))}
        </SheetCard>
      ) : null}
      {body || acidity ? (
        <SheetCard label="Profil">
          {body ? <Gauge label="Corps" value={body.label} level={body.level} max={4} /> : null}
          {acidity ? <Gauge label="Acidité" value={acidity.label} level={acidity.level} max={3} /> : null}
        </SheetCard>
      ) : null}
      {foods.length > 0 ? (
        <SheetCard label="Accords">
          <View style={styles.pills}>
            {foods.map((food, index) => (
              <View key={food} style={[styles.pill, { transform: [{ rotate: index % 2 ? '1.5deg' : '-1.5deg' }] }]}>
                <Text style={styles.pillLabel}>{food}</Text>
              </View>
            ))}
          </View>
        </SheetCard>
      ) : null}
      {wine.description ? (
        <SheetCard label="Description">
          <Text style={styles.body}>{wine.description}</Text>
        </SheetCard>
      ) : null}
      {wine.scores.length > 0 ? (
        <SheetCard label="Scores critiques">
          {wine.scores.map((score, index) => (
            <View key={index} style={styles.scoreRow}>
              <Text style={styles.infoValue}>{join([score.source, score.score], ' — ')}</Text>
              {score.note ? <Text style={styles.small}>{score.note}</Text> : null}
            </View>
          ))}
        </SheetCard>
      ) : null}
      <SheetCard label="Dégustation">
        <View style={styles.adviceBadge}>
          <Ionicons name="bulb-outline" size={13} color={colors.ink} />
          <Text style={styles.adviceBadgeText}>Conseils de l’appli</Text>
        </View>
        <InfoRow label="Service" value={tips.temperature} />
        <InfoRow label="Carafage" value={tips.decanting} />
        <InfoRow label="Verre" value={tips.glass} />
        <View style={styles.steps}>
          {tips.steps.map((step, index) => (
            <View key={step.title} style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{index + 1}</Text>
              </View>
              <View style={styles.stepText}>
                <Text style={styles.stepTitle}>{step.title}</Text>
                <Text style={styles.small}>{step.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </SheetCard>
    </>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.sm,
    marginRight: 4,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderRadius: radius.md,
    boxShadow: hardShadow,
  },
  header: {
    gap: spacing.xs,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.ink,
  },
  headerMeta: {
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.cobalt,
  },
  chipRow: {
    flexDirection: 'row',
    marginTop: spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.lemon,
    transform: [{ rotate: '-1.5deg' }],
  },
  chipLabel: {
    flexShrink: 1,
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
  added: {
    marginTop: spacing.xs,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkMuted,
  },
  infoRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  infoLabel: {
    width: 104,
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 20,
    color: colors.inkMuted,
  },
  infoValue: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 15,
    lineHeight: 20,
    color: colors.ink,
  },
  gaugeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  gaugeLabel: {
    width: 64,
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.inkMuted,
  },
  gaugeDots: {
    flexDirection: 'row',
    gap: 4,
  },
  gaugeDot: {
    width: 18,
    height: 10,
    borderRadius: 3,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.surface,
  },
  gaugeDotOn: {
    backgroundColor: colors.tangerine,
  },
  gaugeValue: {
    flex: 1,
    fontFamily: fonts.bold,
    fontSize: 14,
    color: colors.ink,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 7,
    borderWidth: stroke,
    borderColor: colors.ink,
    backgroundColor: colors.mint,
  },
  pillLabel: {
    fontFamily: fonts.bold,
    fontSize: 13,
    color: colors.ink,
  },
  body: {
    fontFamily: fonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: colors.ink,
  },
  small: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: colors.inkMuted,
  },
  scoreRow: {
    gap: 2,
  },
  adviceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.sm,
    borderWidth: stroke,
    borderColor: colors.ink,
    borderStyle: 'dashed',
    backgroundColor: colors.lemon,
  },
  adviceBadgeText: {
    fontFamily: fonts.bold,
    fontSize: 12,
    color: colors.ink,
  },
  steps: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  step: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: stroke,
    borderColor: colors.cobalt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    fontFamily: fonts.display,
    fontSize: 13,
    color: colors.cobalt,
  },
  stepText: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.ink,
  },
});
