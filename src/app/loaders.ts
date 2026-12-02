import {
  redirect,
  replace,
  useRouteLoaderData,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from 'react-router';
import { NetworkError } from '../services/api';
import { getMe, getSavedUser, logout } from '../services/auth';
import {
  ApiError,
  deleteItem,
  deletePurchase,
  getPurchase,
  listPurchases,
  saveItem,
  saveTotal,
} from '../services/purchases';
import {
  clearSmartList,
  dismissWarning,
  forgetSmartListCopy,
  getSmartList,
  setItemChecked,
} from '../services/smartList';
import type { ItemInput, Purchase, User } from '../types';

/** Guard for every private route: no session means the login screen.
 *  Without network the session can't be checked: go on as the last known user, so the app (and the
 *  Lista Inteligente's saved copy) opens inside the market. The API still decides on every request. */
export async function requireUser(): Promise<User> {
  let user;
  try {
    user = await getMe();
  } catch (error) {
    const saved = error instanceof NetworkError && getSavedUser();
    if (saved) return saved;
    throw error;
  }
  if (!user) throw redirect('/login');
  return user;
}

export async function loginLoader() {
  if (await getMe()) return redirect('/');
  forgetSmartListCopy();
  return null;
}

export async function logoutAction() {
  await logout();
  clearSmartList();
  return redirect('/login');
}

/** Every purchase, loaded ONCE by the `shell` route for Início, Compras, Produtos and Categorias.
 *  Resolves to `null` when they can't be read (no network, API down), so the screens say so and the
 *  Lista Inteligente, which sits under the same route, keeps working from its saved copy.
 *  Anything else throws: a 401 ends at the error page, which sends it to the login. */
export async function purchasesLoader(): Promise<Purchase[] | null> {
  try {
    return await listPurchases();
  } catch (error) {
    // Only "can't reach it" is tolerated; a 401 (login), a 403 or a bug must reach the error page.
    if (error instanceof NetworkError || (error instanceof ApiError && error.status >= 500)) {
      return null;
    }
    throw error;
  }
}

/** The purchases from the `shell` route (`null` = unavailable, see `purchasesLoader`). */
export function usePurchases() {
  return useRouteLoaderData<typeof purchasesLoader>('shell') ?? null;
}

/** The home opens even when the list can't be read: it just goes without the card. */
export const homeLoader = () => getSmartList().catch(() => null);

export async function purchaseLoader({ params }: LoaderFunctionArgs) {
  const purchase = await getPurchase(params.id ?? '');
  if (!purchase) throw new Response('Compra não encontrada', { status: 404 });
  return purchase;
}

/** The purchase loaded by the `purchases/:id` route (detail, review and the edit sheet). */
export function usePurchase() {
  const purchase = useRouteLoaderData<typeof purchaseLoader>('purchase');
  if (!purchase) throw new Error('usePurchase must be used under the "purchase" route');
  return purchase;
}

/** Runs a sheet's save, then closes the sheet. On failure the sheet stays open with `{ error }`.
 *  The purchase loader re-runs afterwards, so totals and the review status refresh on their own. */
async function saveAndClose(request: Request, save: () => Promise<unknown>, to?: string) {
  try {
    await save();
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return redirect('/login');
    return { error: true };
  }
  // Drop the sheet's segment (`items/:itemId`, `total`…). `replace`: Back must not reopen it.
  return replace(to ?? new URL(request.url).pathname.replace(/\/(items\/[^/]+|total)$/, ''));
}

/** Edit sheet: `items/:itemId`, or `items/new` to add one. DELETE removes the item. */
export async function itemAction({ params, request }: ActionFunctionArgs) {
  const { id = '', itemId = '' } = params;
  if (request.method === 'DELETE') return saveAndClose(request, () => deleteItem(id, itemId));
  const item = (await request.json()) as ItemInput;
  return saveAndClose(request, () => saveItem(id, itemId === 'new' ? undefined : itemId, item));
}

/** Total sheet: `total`. */
export async function totalAction({ params, request }: ActionFunctionArgs) {
  const { total_amount } = (await request.json()) as { total_amount: number };
  return saveAndClose(request, () => saveTotal(params.id ?? '', total_amount));
}

/** Delete sheet: `delete`. Leaves to where the user came from (the list, or home after a scan). */
export async function deletePurchaseAction({ params, request }: ActionFunctionArgs) {
  const fromReview = new URL(request.url).pathname.includes('/review/');
  const to = fromReview ? '/' : '/purchases';
  return saveAndClose(request, () => deletePurchase(params.id ?? ''), to);
}

export const smartListLoader = () => getSmartList();

/** Check, uncheck and "Não tenho a nota", from the list screen and the home. */
export async function smartListAction({ request }: ActionFunctionArgs) {
  const form = await request.formData();
  const intent = form.get('intent');
  try {
    if (intent === 'dismiss') await dismissWarning();
    else await setItemChecked(String(form.get('id')), intent === 'check');
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return redirect('/login');
    // No network, or the API refused: the reload shows the real state and the tap can be repeated.
  }
  return null;
}
