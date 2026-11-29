import type { WineSnapshot } from '@/features/cellar/api';
import { wineAcidityInfo, wineBodyInfo } from '@/features/cellar/wineApi';
import { normalizeText } from '@/features/cellar/normalize';

/**
 * Tasting tips computed locally from the snapshot (type, body, acidity, grapes).
 * Nothing here comes from wineapi.io: it's the app's own rule of thumb.
 */

export type TastingStep = { title: string; text: string };

export type TastingTips = {
  temperature: string;
  decanting: string;
  glass: string;
  steps: TastingStep[];
};

type Family = 'red' | 'white' | 'rose' | 'sparkling' | 'sweet' | 'fortified' | 'orange';

function familyOf(type: string | null): Family | null {
  const key = type?.trim().toLowerCase() ?? '';
  if (key === 'red') return 'red';
  if (key === 'white') return 'white';
  if (key === 'rose' || key === 'rosé') return 'rose';
  if (key === 'sparkling') return 'sparkling';
  if (key === 'dessert' || key === 'sweet') return 'sweet';
  if (key === 'fortified') return 'fortified';
  if (key === 'orange') return 'orange';
  return null;
}

/** Typical aromas per grape (keys normalized: lowercase, no accents). */
const GRAPE_AROMAS: Record<string, string> = {
  'cabernet sauvignon': 'cassis, cèdre, poivron',
  merlot: 'prune, cerise noire, chocolat',
  'cabernet franc': 'framboise, violette, poivron vert',
  'pinot noir': 'cerise, framboise, sous-bois',
  syrah: 'mûre, poivre noir, olive',
  shiraz: 'mûre, poivre noir, épices douces',
  grenache: 'fraise mûre, garrigue, épices',
  garnacha: 'fraise mûre, garrigue, épices',
  gamay: 'fruits rouges croquants, banane, pivoine',
  malbec: 'prune, violette, cacao',
  mourvedre: 'mûre, cuir, garrigue',
  carignan: 'fruits noirs, réglisse, épices',
  tempranillo: 'cerise, tabac, vanille',
  sangiovese: 'cerise acidulée, tomate séchée, herbes',
  nebbiolo: 'rose, goudron, cerise',
  zinfandel: 'confiture de fruits rouges, poivre',
  chardonnay: 'pomme, beurre, noisette',
  'sauvignon blanc': 'agrumes, buis, fruit de la passion',
  sauvignon: 'agrumes, buis, fruit de la passion',
  'chenin blanc': 'coing, miel, pomme',
  chenin: 'coing, miel, pomme',
  riesling: 'citron vert, pêche, notes minérales',
  viognier: 'abricot, pêche, fleurs blanches',
  semillon: 'cire d’abeille, citron, miel',
  gewurztraminer: 'litchi, rose, épices',
  'pinot gris': 'poire, miel, fumé',
  'pinot grigio': 'poire, pomme, amande',
  muscat: 'raisin frais, fleur d’oranger',
  marsanne: 'amande, poire, fleurs',
  roussanne: 'tilleul, abricot, miel',
  'melon de bourgogne': 'citron, iode, pomme verte',
  aligote: 'citron, pomme verte',
  albarino: 'pêche, agrumes, iode',
  'gruner veltliner': 'poivre blanc, agrumes, herbes',
};

function grapeAromas(grapes: string[]): string[] {
  const lines: string[] = [];
  for (const grape of grapes) {
    const aromas = GRAPE_AROMAS[normalizeText(grape)];
    if (aromas) lines.push(`${grape} : ${aromas}`);
    if (lines.length >= 3) break;
  }
  return lines;
}

function temperatureFor(family: Family | null, bodyLevel: number | null, acidityLevel: number | null): string {
  switch (family) {
    case 'red':
      if (bodyLevel !== null && bodyLevel >= 3) return '16–18 °C';
      if (bodyLevel !== null && bodyLevel <= 1) return '13–15 °C';
      return '15–16 °C';
    case 'white':
    case 'orange':
      if (bodyLevel !== null && bodyLevel >= 3) return '11–13 °C';
      if (acidityLevel === 3 || (bodyLevel !== null && bodyLevel <= 1)) return '8–10 °C';
      return '10–12 °C';
    case 'rose':
      return '8–10 °C';
    case 'sparkling':
      return '6–8 °C';
    case 'sweet':
      return '8–10 °C';
    case 'fortified':
      return '14–16 °C';
    default:
      return '12–16 °C selon le style';
  }
}

function decantingFor(family: Family | null, bodyLevel: number | null, vintage: number | null): string {
  if (family !== 'red') {
    if (family === 'white' && bodyLevel !== null && bodyLevel >= 3) {
      return 'Pas obligatoire ; 15 min d’aération peuvent l’ouvrir';
    }
    return 'Pas besoin de carafer';
  }
  const age = vintage ? new Date().getFullYear() - vintage : null;
  if (bodyLevel !== null && bodyLevel >= 3) {
    if (age !== null && age <= 5) return 'Jeune et tannique : carafer 1 à 2 h';
    if (age !== null && age >= 15) return 'Vieux millésime : carafer juste avant, pour le dépôt';
    return 'Carafer environ 1 h';
  }
  if (bodyLevel !== null && bodyLevel <= 1) return 'Pas besoin de carafer';
  return 'Optionnel : 30 min d’aération';
}

function glassFor(family: Family | null, bodyLevel: number | null): string {
  switch (family) {
    case 'red':
      return bodyLevel !== null && bodyLevel <= 2
        ? 'Verre ballon (type bourgogne)'
        : 'Grand verre tulipe (type bordeaux)';
    case 'white':
    case 'orange':
      return bodyLevel !== null && bodyLevel >= 3 ? 'Verre ballon moyen' : 'Petit verre tulipe';
    case 'rose':
      return 'Petit verre tulipe';
    case 'sparkling':
      return 'Flûte ou verre tulipe (plus d’arômes)';
    case 'sweet':
    case 'fortified':
      return 'Petit verre à vin doux';
    default:
      return 'Verre tulipe universel';
  }
}

function eyeStep(family: Family | null): string {
  switch (family) {
    case 'red':
      return 'Incline le verre sur un fond blanc : rubis/violacé = jeune, tuilé/orangé = évolué. Les « larmes » trahissent l’alcool.';
    case 'white':
    case 'orange':
      return 'Robe pâle aux reflets verts = jeune et vif ; dorée = plus riche, boisée ou évoluée.';
    case 'rose':
      return 'Du pâle « pétale » au framboise soutenu : plus c’est pâle, plus c’est souvent sec et léger.';
    case 'sparkling':
      return 'Regarde la bulle : fine et persistante, c’est bon signe. Note la couleur, de paille à dorée.';
    case 'sweet':
      return 'Robe dorée à ambrée, souvent épaisse : les larmes coulent lentement.';
    default:
      return 'Observe la couleur et son intensité sur un fond blanc.';
  }
}

function noseStep(family: Family | null, grapes: string[]): string {
  const aromas = grapeAromas(grapes);
  const intro = 'Sens d’abord sans agiter, puis fais tourner le verre.';
  if (aromas.length > 0) return `${intro} Cherche : ${aromas.join(' ; ')}.`;
  switch (family) {
    case 'red':
      return `${intro} Fruits rouges ou noirs, épices, bois (vanille, toast) ?`;
    case 'white':
    case 'orange':
      return `${intro} Agrumes, fruits blancs, fleurs, beurre ou noisette ?`;
    case 'rose':
      return `${intro} Petits fruits rouges, agrumes, bonbon ?`;
    case 'sparkling':
      return `${intro} Pomme, agrumes, brioche ou pain grillé ?`;
    case 'sweet':
      return `${intro} Miel, abricot sec, fruits confits ?`;
    default:
      return intro;
  }
}

function mouthStep(family: Family | null, bodyLevel: number | null, acidityLevel: number | null): string {
  const parts: string[] = [];
  if (family === 'red') {
    parts.push(
      bodyLevel !== null && bodyLevel >= 3
        ? 'Tanins présents : sens-tu cette légère sécheresse sur les gencives ?'
        : 'Tanins souples : le vin doit glisser facilement.',
    );
  } else if (family === 'sparkling') {
    parts.push('La bulle doit être crémeuse, pas agressive.');
  } else if (family === 'sweet') {
    parts.push('Le sucre doit être équilibré par une pointe de fraîcheur.');
  } else {
    parts.push('Prends une petite gorgée et fais-la circuler.');
  }
  if (acidityLevel === 3) parts.push('Acidité vive : ça fait saliver.');
  else if (acidityLevel === 1) parts.push('Acidité discrète : plus rond et souple.');
  parts.push('Compte les secondes où le goût persiste après avoir avalé : c’est la longueur.');
  return parts.join(' ');
}

export function computeTastingTips(wine: WineSnapshot): TastingTips {
  const family = familyOf(wine.type);
  const bodyLevel = wineBodyInfo(wine.body)?.level ?? null;
  const acidityLevel = wineAcidityInfo(wine.acidity)?.level ?? null;
  return {
    temperature: temperatureFor(family, bodyLevel, acidityLevel),
    decanting: decantingFor(family, bodyLevel, wine.vintage),
    glass: glassFor(family, bodyLevel),
    steps: [
      { title: 'L’œil', text: eyeStep(family) },
      { title: 'Le nez', text: noseStep(family, wine.grapes) },
      { title: 'La bouche', text: mouthStep(family, bodyLevel, acidityLevel) },
    ],
  };
}
