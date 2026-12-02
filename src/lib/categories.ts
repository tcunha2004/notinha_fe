// Same values as the ItemCategory enum in
// notinha_api/src/workflow/extraction/nodes/extract/models.py, in the same order.
// Icons: Noto Emoji (Apache 2.0), in public/categories/.
import type { ItemCategory } from '../types';

export const CATEGORIES: Record<ItemCategory, { label: string; icon: string }> = {
  HORTIFRUTI: { label: 'Hortifruti', icon: 'carrot' },
  CARNES: { label: 'Carnes', icon: 'cut-of-meat' },
  'PEIXES E FRUTOS DO MAR': { label: 'Peixes e frutos do mar', icon: 'fish' },
  FRIOS: { label: 'Frios', icon: 'bacon' },
  LATICÍNIOS: { label: 'Laticínios', icon: 'glass-of-milk' },
  PADARIA: { label: 'Padaria', icon: 'bread' },
  MERCEARIA: { label: 'Mercearia', icon: 'canned-food' },
  MATINAIS: { label: 'Matinais', icon: 'hot-beverage' },
  'BISCOITOS E SNACKS': { label: 'Biscoitos e snacks', icon: 'cookie' },
  DOCES: { label: 'Doces', icon: 'chocolate-bar' },
  CONGELADOS: { label: 'Congelados', icon: 'ice' },
  BEBIDAS: { label: 'Bebidas', icon: 'cup-with-straw' },
  'BEBIDAS ALCOÓLICAS': { label: 'Bebidas alcoólicas', icon: 'beer-mug' },
  LIMPEZA: { label: 'Limpeza', icon: 'sponge' },
  'HIGIENE PESSOAL': { label: 'Higiene pessoal', icon: 'toothbrush' },
  BEBÊ: { label: 'Bebê', icon: 'baby-bottle' },
  PET: { label: 'Pet', icon: 'paw-prints' },
  BAZAR: { label: 'Bazar', icon: 'light-bulb' },
  MEDICAMENTOS: { label: 'Medicamentos', icon: 'pill' },
  'VITAMINAS E SUPLEMENTOS': { label: 'Vitaminas e suplementos', icon: 'flexed-biceps' },
  SAÚDE: { label: 'Saúde', icon: 'adhesive-bandage' },
  BELEZA: { label: 'Beleza', icon: 'lipstick' },
  OUTROS: { label: 'Outros', icon: 'package' },
};

/** The enum order: the order of the category picker. */
export const CATEGORY_LIST = Object.keys(CATEGORIES) as ItemCategory[];

export const categoryLabel = (category: ItemCategory | null) =>
  category ? CATEGORIES[category].label : 'Sem categoria';

export const categoryIconUrl = (category: ItemCategory) =>
  `/categories/${CATEGORIES[category].icon}.svg`;

/** The category's photo (Início cards), named like its icon. Credits: public/categories/photos/. */
export const categoryPhotoUrl = (category: ItemCategory) =>
  `/categories/photos/${CATEGORIES[category].icon}.webp`;
