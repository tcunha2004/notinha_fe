// Mirrors the notinha_api schema (snake_case on purpose).
export type PurchaseStatus = 'ok' | 'needs_review';
export type Unit = 'UN' | 'KG' | 'L';

export interface Store {
  cnpj: string;
  name: string | null;
  address: string | null;
  /** Logo URL found on the web; null when none was found. */
  logo?: string | null;
}

/** Standardized product, the same across stores ("CAFE PILAO 2KG" → Café, Pilão, 2000 g). */
export interface Product {
  id: string;
  name: string;
  brand: string | null;
  /** The brand's logo found on the web; null when there's none (or not searched yet). */
  brand_logo?: string | null;
  /** In package_unit; null for items sold by weight/volume. */
  package_size: number | null;
  package_unit: 'g' | 'ml' | 'un' | null;
}

/** Same values as ItemCategory in notinha_api. */
export type ItemCategory =
  | 'HORTIFRUTI'
  | 'CARNES'
  | 'PEIXES E FRUTOS DO MAR'
  | 'FRIOS'
  | 'LATICÍNIOS'
  | 'PADARIA'
  | 'MERCEARIA'
  | 'MATINAIS'
  | 'BISCOITOS E SNACKS'
  | 'DOCES'
  | 'CONGELADOS'
  | 'BEBIDAS'
  | 'BEBIDAS ALCOÓLICAS'
  | 'LIMPEZA'
  | 'HIGIENE PESSOAL'
  | 'BEBÊ'
  | 'PET'
  | 'BAZAR'
  | 'MEDICAMENTOS'
  | 'VITAMINAS E SUPLEMENTOS'
  | 'SAÚDE'
  | 'BELEZA'
  | 'OUTROS';

export interface PurchaseItem {
  id: string;
  purchase_id: string;
  position: number;
  /** As printed on the receipt; null for items the user added by hand. */
  raw_description: string | null;
  /** Its name is the item's name. null when the product couldn't be identified. */
  product: Product | null;
  code: string | null;
  quantity: number;
  /** Usually UN, KG or L, but the receipt may print others (PCT, CX…). */
  unit: string;
  unit_price: number;
  discount: number;
  total_amount: number;
  /** null: not categorized (added by hand, old receipt, or the reading wasn't sure). */
  category: ItemCategory | null;
  /** Something wasn't read, or quantity × price doesn't give the line total. */
  flagged: boolean;
  /** Unit price of the same product (same unit) in the user's previous purchase; null the first time. */
  previous_unit_price: number | null;
  /** It was on the Lista Inteligente when the receipt arrived. */
  smart_list_hit?: boolean;
}

/** What the edit sheet sends; the API recomputes the line total. */
export interface ItemInput {
  /** The picked product; null leaves the item unidentified. */
  product_id: string | null;
  /** "Criar novo produto": the API creates it on save and links it (wins over product_id). */
  new_product?: Omit<Product, 'id'>;
  /** Always sent: the API reads an omitted one as "uncategorized". */
  category: ItemCategory | null;
  quantity: number;
  unit: string;
  unit_price: number;
  discount: number;
}

export type PaymentMethod = 'DÉBITO' | 'CRÉDITO' | 'PIX' | 'DINHEIRO';

export interface Purchase {
  id: string;
  /** null when the CNPJ couldn't be read. */
  store: Store | null;
  purchased_at: string;
  total_amount: number;
  payment_method: PaymentMethod | null;
  status: PurchaseStatus;
  items: PurchaseItem[];
}

export interface User {
  email: string;
  name: string;
  picture: string;
}

export interface SmartListItem {
  id: string;
  name: string;
  category: ItemCategory | null;
  typical_quantity: number;
  typical_unit: string;
  interval_days: number;
  /** YYYY-MM-DD, local date. */
  last_bought_at: string;
  checked: boolean;
}

export interface SmartListStore {
  id: string;
  name: string | null;
  logo: string | null;
  total: number;
  /** How many of the list's items it has a price for. */
  covered: number;
}

export interface SmartList {
  items: SmartListItem[];
  /** Best first: most items covered, then cheapest. */
  stores: SmartListStore[];
  saving: number | null;
  warning: { count: number; since: string } | null;
  /** Purchases (distinct days) of the most bought item, 0–3. Below 3 the list can't start yet. */
  progress: number;
  /** A list is being generated right now (after a receipt): an empty list is not final yet. */
  refreshing?: boolean;
  /** Set when this is the copy saved on the device (no network). */
  offline?: boolean;
}

/** "Ler a nota de novo": the purchase a scan will replace, carried from the detail through Scan and
 *  Processing (`label` is what the screens show: store and date). */
export interface Reread {
  id: string;
  label: string;
}
