// Same values as the ItemCategory enum in
// notinha_api/src/workflow/extraction/nodes/extract/models.py, in the same order.
// `icon` names the photo in public/categories/photos/; `glyph` is the line icon (lucide).
import {
  Baby,
  Bath,
  Beef,
  Brush,
  Candy,
  Carrot,
  Coffee,
  Cookie,
  Croissant,
  CupSoda,
  Dumbbell,
  Fish,
  Ham,
  HeartPulse,
  Lightbulb,
  Milk,
  PawPrint,
  Pill,
  Shapes,
  Snowflake,
  SprayCan,
  Wheat,
  Wine,
  type LucideIcon,
} from 'lucide-react';
import type { ItemCategory } from '../types';

export const CATEGORIES: Record<ItemCategory, { label: string; icon: string; glyph: LucideIcon }> =
  {
    HORTIFRUTI: { label: 'Hortifruti', icon: 'carrot', glyph: Carrot },
    CARNES: { label: 'Carnes', icon: 'cut-of-meat', glyph: Beef },
    'PEIXES E FRUTOS DO MAR': { label: 'Peixes e frutos do mar', icon: 'fish', glyph: Fish },
    FRIOS: { label: 'Frios', icon: 'bacon', glyph: Ham },
    LATICÍNIOS: { label: 'Laticínios', icon: 'glass-of-milk', glyph: Milk },
    PADARIA: { label: 'Padaria', icon: 'bread', glyph: Croissant },
    MERCEARIA: { label: 'Mercearia', icon: 'canned-food', glyph: Wheat },
    MATINAIS: { label: 'Matinais', icon: 'hot-beverage', glyph: Coffee },
    'BISCOITOS E SNACKS': { label: 'Biscoitos e snacks', icon: 'cookie', glyph: Cookie },
    DOCES: { label: 'Doces', icon: 'chocolate-bar', glyph: Candy },
    CONGELADOS: { label: 'Congelados', icon: 'ice', glyph: Snowflake },
    BEBIDAS: { label: 'Bebidas', icon: 'cup-with-straw', glyph: CupSoda },
    'BEBIDAS ALCOÓLICAS': { label: 'Bebidas alcoólicas', icon: 'beer-mug', glyph: Wine },
    LIMPEZA: { label: 'Limpeza', icon: 'sponge', glyph: SprayCan },
    'HIGIENE PESSOAL': { label: 'Higiene pessoal', icon: 'toothbrush', glyph: Bath },
    BEBÊ: { label: 'Bebê', icon: 'baby-bottle', glyph: Baby },
    PET: { label: 'Pet', icon: 'paw-prints', glyph: PawPrint },
    BAZAR: { label: 'Bazar', icon: 'light-bulb', glyph: Lightbulb },
    MEDICAMENTOS: { label: 'Medicamentos', icon: 'pill', glyph: Pill },
    'VITAMINAS E SUPLEMENTOS': {
      label: 'Vitaminas e suplementos',
      icon: 'flexed-biceps',
      glyph: Dumbbell,
    },
    SAÚDE: { label: 'Saúde', icon: 'adhesive-bandage', glyph: HeartPulse },
    BELEZA: { label: 'Beleza', icon: 'lipstick', glyph: Brush },
    OUTROS: { label: 'Outros', icon: 'package', glyph: Shapes },
  };

/** The enum order: the order of the category picker. */
export const CATEGORY_LIST = Object.keys(CATEGORIES) as ItemCategory[];

export const categoryLabel = (category: ItemCategory | null) =>
  category ? CATEGORIES[category].label : 'Sem categoria';

/** The category's photo (Início cards), named like its icon. Credits: public/categories/photos/. */
export const categoryPhotoUrl = (category: ItemCategory) =>
  `/categories/photos/${CATEGORIES[category].icon}.webp`;
