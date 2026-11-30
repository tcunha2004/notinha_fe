// Test fixture shaped like the API's GET /smart_list answer (items by urgency, best store first).
import type { SmartList, SmartListItem } from '../types';

const item = (
  id: string,
  name: string,
  category: SmartListItem['category'],
  typical_quantity: number,
  extra?: Partial<SmartListItem>,
): SmartListItem => ({
  id,
  name,
  category,
  typical_quantity,
  typical_unit: 'UN',
  interval_days: 7,
  last_bought_at: '2026-11-08',
  checked: false,
  ...extra,
});

export const smartList: SmartList = {
  items: [
    item('leite', 'Leite integral', 'LATICÍNIOS', 6),
    item('banana', 'Banana prata', 'HORTIFRUTI', 1.2, { typical_unit: 'KG' }),
    item('cafe', 'Café torrado', 'MATINAIS', 1),
    item('detergente', 'Detergente', 'LIMPEZA', 2),
  ],
  stores: [
    { id: 'assai', name: 'Assaí', logo: null, total: 79.9, covered: 4 },
    { id: 'epa', name: 'EPA', logo: null, total: 87.4, covered: 4 },
  ],
  saving: 7.5,
  warning: null,
  progress: 3,
};
