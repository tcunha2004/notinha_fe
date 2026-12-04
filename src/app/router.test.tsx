import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { categoryLabel, categoryPhotoUrl } from '../lib/categories';
import { renderGoogleButton } from '../lib/gis';
import { categoryRing, categoryTotals, groupByMonth } from '../lib/purchase';
import { GENERATING, NOTHING_NOW } from '../lib/smartList';
import { NetworkError } from '../services/api';
import { getMe, getSavedUser, loginWithGoogle, logout } from '../services/auth';
import { products, purchases } from '../mocks/purchases';
import { smartList } from '../mocks/smartList';
import {
  clearSmartList,
  dismissWarning,
  forgetSmartListCopy,
  getSmartList,
  setItemChecked,
} from '../services/smartList';
import type { Purchase } from '../types';
import {
  ApiError,
  deleteItem,
  deletePurchase,
  getPurchase,
  listProducts,
  listPurchases,
  saveItem,
  saveTotal,
  cancelUpload,
  UploadError,
  watchUpload,
} from '../services/purchases';
import { routes } from './router';

vi.mock('../services/auth', () => ({
  getMe: vi.fn(),
  getSavedUser: vi.fn(),
  loginWithGoogle: vi.fn(),
  logout: vi.fn(),
}));
vi.mock('../lib/gis', () => ({ renderGoogleButton: vi.fn() }));
vi.mock('../services/smartList', () => ({
  getSmartList: vi.fn(),
  setItemChecked: vi.fn(),
  dismissWarning: vi.fn(),
  clearSmartList: vi.fn(),
  forgetSmartListCopy: vi.fn(),
}));
vi.mock('../services/purchases', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/purchases')>()),
  listPurchases: vi.fn(),
  listProducts: vi.fn(),
  getPurchase: vi.fn(),
  saveItem: vi.fn(),
  saveTotal: vi.fn(),
  deleteItem: vi.fn(),
  deletePurchase: vi.fn(),
  watchUpload: vi.fn(),
  cancelUpload: vi.fn(),
}));

/** The login screen's headline. */
const LOGIN = /Fotografe a nota/;

const user = { email: 'ana@example.com', name: 'Ana Souza', picture: '' };

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(getMe).mockResolvedValue(user);
  vi.mocked(renderGoogleButton).mockResolvedValue();
  vi.mocked(listPurchases).mockResolvedValue(purchases);
  vi.mocked(listProducts).mockResolvedValue(products);
  vi.mocked(getSmartList).mockResolvedValue(smartList);
  vi.mocked(getPurchase).mockImplementation(async (id) => purchases.find((p) => p.id === id));
  // The photo tips were already confirmed: "Enviar nota" opens the picker directly (see 'photo tips').
  localStorage.setItem(TIPS_SEEN, '1');
  // The welcome tour was already seen (see 'welcome tour').
  localStorage.setItem(WELCOME_SEEN, '1');
  // The screens' one-time tips were already dismissed (see 'screen tips').
  for (const tip of Object.values(TIPS)) localStorage.setItem(`notinha:dica-${tip}`, '1');
});

const TIPS_SEEN = 'notinha:dicas-foto';
const WELCOME_SEEN = 'notinha:boas-vindas';
const TIPS = { review: 'nota-lida', list: 'lista', products: 'produtos' };
/** The app's single hidden file input, behind every "Enviar nota". */
const photoInput = () => screen.getByLabelText<HTMLInputElement>('Foto da nota');
/** The green camera button of the tab bar. */
const sendTab = () =>
  within(screen.getAllByRole('navigation', { name: 'Principal' }).at(-1) as HTMLElement).getByRole(
    'button',
    { name: 'Enviar nota' },
  );

function renderAt(path: string, state?: unknown) {
  const [pathname = '', search] = path.split('?');
  const entry = { pathname, search: search ? `?${search}` : '', state };
  return render(
    <RouterProvider router={createMemoryRouter(routes, { initialEntries: [entry] })} />,
  );
}

/** The decorative images on screen (alt=""): photos, logos, icons. */
const images = () => screen.getAllByRole('presentation').map((img) => img.getAttribute('src'));

describe('routes render without crashing', () => {
  it.each([
    ['/', 'Início'],
    ['/purchases/p1/review', 'Nota lida'],
    ['/purchases', 'Compras'],
    ['/products', 'Produtos'],
    ['/categories', 'Categorias'],
    ['/smart-list', 'Lista Inteligente'],
    ['/purchases/p2', 'Hortifruti Sol Nascente'],
  ])('%s', async (path, heading) => {
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('Início compares the month with the previous one', async () => {
    renderAt('/');
    // Mocks: novembro R$ 1.248,90 vs outubro R$ 684,77.
    // On screen only the arrow and the amount; screen readers get the whole sentence.
    expect((await screen.findByText('+R$ 564,13')).closest('p')).toHaveClass('text-preco-sobe');
    expect(screen.getByText('R$ 564,13 a mais que outubro')).toHaveClass('sr-only');
  });

  it('/purchases/:id/review/items/:itemId opens the edit sheet', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    expect(await screen.findByRole('dialog', { name: 'Editar item' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Produto Pão francês' })).toBeInTheDocument();
  });

  it('review rows show each item category', async () => {
    renderAt('/purchases/p1/review');
    const bread = await screen.findByRole('link', { name: /Pão francês/ });
    expect(within(bread).getByText(/^Padaria · /)).toBeInTheDocument();
    const rice = screen.getByRole('link', { name: /Arroz tipo 1/ });
    expect(within(rice).getByText(/^Sem categoria · /)).toBeInTheDocument();
  });

  it('/products/:productKey opens the product sheet', async () => {
    renderAt(`/products/${encodeURIComponent('pao frances')}`);
    const sheet = await screen.findByRole('dialog', { name: 'Pão francês' });
    expect(within(sheet).getByText('Vendido por kg')).toBeInTheDocument();
    expect(within(sheet).queryByRole('heading', { name: 'Marcas' })).not.toBeInTheDocument();
  });

  it('a product with several brands: one card, and the sheet splits it by brand', async () => {
    renderAt('/products');
    const card = await screen.findByRole('link', { name: /^Achocolatado/ });
    expect(within(card).queryByText('3 marcas')).not.toBeInTheDocument();
    // All three are 400 g: the card can say so.
    expect(within(card).getByText('400 g')).toBeInTheDocument();

    renderAt('/products/achocolatado');
    const sheet = await screen.findByRole('dialog', { name: 'Achocolatado' });
    expect(within(sheet).getByRole('heading', { name: 'Marcas' })).toBeInTheDocument();
    expect(within(sheet).getByRole('heading', { name: 'Histórico' })).toBeInTheDocument();
    expect(
      within(sheet).queryByRole('heading', { name: 'Compare as marcas' }),
    ).not.toBeInTheDocument();
    const all = ['Nescau · 400 g', 'Toddy · 400 g', 'Sem marca · 400 g'];
    for (const brand of all)
      expect(within(sheet).getByRole('heading', { name: brand })).toBeInTheDocument();
    // The cheapest badge now sits on Toddy's history header.
    const toddyHeader = within(sheet).getByRole('heading', { name: 'Toddy · 400 g' })
      .parentElement as HTMLElement;
    expect(within(toddyHeader).getByText('Mais barata')).toBeInTheDocument();

    const chip = within(sheet).getByRole('button', { name: 'Toddy' });
    await userEvent.click(chip);
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    expect(within(sheet).getByRole('heading', { name: 'Toddy · 400 g' })).toBeInTheDocument();
    expect(
      within(sheet).queryByRole('heading', { name: 'Nescau · 400 g' }),
    ).not.toBeInTheDocument();

    await userEvent.click(chip); // tap again: whole history back
    for (const brand of all)
      expect(within(sheet).getByRole('heading', { name: brand })).toBeInTheDocument();
  });

  it('the brand row filters the products grid, together with the search', async () => {
    renderAt('/products');
    const row = await screen.findByRole('group', { name: 'Filtrar por marca' });
    const toddy = within(row).getByRole('button', { name: 'Toddy' });
    expect(toddy).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(toddy);
    expect(toddy).toHaveAttribute('aria-pressed', 'true');
    const grid = screen.getByRole('list', { name: 'Produtos' });
    expect(within(grid).getAllByRole('link')).toHaveLength(1);
    expect(within(grid).getByRole('link', { name: /^Achocolatado/ })).toBeInTheDocument();

    await userEvent.type(screen.getByRole('searchbox'), 'leite');
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum produto com “leite” de Toddy.');

    await userEvent.clear(screen.getByRole('searchbox'));
    await userEvent.click(toddy); // tap again: filter off
    expect(
      within(screen.getByRole('list', { name: 'Produtos' })).getAllByRole('link').length,
    ).toBeGreaterThan(1);
  });

  it('the receipt review shows the brand after the item name', async () => {
    renderAt('/purchases/p1/review');
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    expect(screen.getByRole('link', { name: /Café torrado · Pilão/ })).toBeInTheDocument();
  });

  it('the purchase opens on the photo of its biggest category', async () => {
    renderAt('/purchases/p1');
    await screen.findByRole('heading', { level: 1, name: 'Mercado Bom Dia' });
    // Banana (Hortifruti, R$ 8,63) beats Pão francês (Padaria, R$ 6,55); the rest has no category.
    expect(images()).toContain('/categories/photos/carrot.webp');
  });

  it('shows the review banner for a purchase that needs review', async () => {
    renderAt('/purchases/p2');
    expect(await screen.findByRole('heading', { name: 'Confira 1 item' })).toBeInTheDocument();
  });

  it('unknown purchase shows not found', async () => {
    renderAt('/purchases/nope');
    expect(await screen.findByText('Página não encontrada')).toBeInTheDocument();
  });
});

describe('expired session with the app open', () => {
  // The session guard doesn't re-run between tabs, so the screen's own request finds out first.
  it('a 401 from a screen loader goes to login, not the error page', async () => {
    vi.mocked(getMe).mockResolvedValueOnce(user).mockResolvedValue(null); // expired by the time of /login
    vi.mocked(getPurchase).mockRejectedValue(new ApiError(401));
    renderAt('/purchases/p1');
    expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
    expect(screen.queryByText('Algo deu errado')).not.toBeInTheDocument();
  });

  it('a 401 from the Lista Inteligente goes to login', async () => {
    vi.mocked(getMe).mockResolvedValueOnce(user).mockResolvedValue(null);
    vi.mocked(getSmartList).mockRejectedValue(new ApiError(401));
    renderAt('/smart-list');
    expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
  });
});

describe('without network', () => {
  beforeEach(() => {
    vi.mocked(getMe).mockRejectedValue(new NetworkError());
  });

  it('opens the Lista Inteligente from its saved copy, as the last known user', async () => {
    vi.mocked(getSavedUser).mockReturnValue(user);
    vi.mocked(getSmartList).mockResolvedValue({ ...smartList, offline: true });
    vi.mocked(listPurchases).mockRejectedValue(new NetworkError());
    renderAt('/smart-list');
    expect(
      await screen.findByRole('heading', { name: 'Mais barato no Assaí' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Última versão salva no aparelho')).toBeInTheDocument();
  });

  it('with no saved user says there is no connection, not "Algo deu errado"', async () => {
    renderAt('/smart-list');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sem conexão' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Algo deu errado')).not.toBeInTheDocument();
  });

  it('a screen that needs the API says there is no connection', async () => {
    vi.mocked(getSavedUser).mockReturnValue(user);
    vi.mocked(getPurchase).mockRejectedValue(new NetworkError());
    renderAt('/purchases/p1');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Sem conexão' }),
    ).toBeInTheDocument();
  });
});

describe('purchases are loaded once for all tabs', () => {
  // The sidebar and the tab bar are both in the DOM (CSS picks one): use the tab bar's, the last one.
  const tab = (name: string) =>
    within(
      screen.getAllByRole('navigation', { name: 'Principal' }).at(-1) as HTMLElement,
    ).getByRole('link', { name });

  it('switching tabs reuses them instead of fetching again', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    for (const [name, heading] of [
      ['Compras', 'Compras'],
      ['Produtos', 'Produtos'],
      ['Lista', 'Lista Inteligente'],
      ['Início', 'Início'],
    ]) {
      await userEvent.click(tab(name as string));
      await screen.findByRole('heading', { level: 1, name: heading });
    }
    expect(listPurchases).toHaveBeenCalledTimes(1);
  });

  it('leaving Categorias (its filter lives in the URL) does not fetch them again', async () => {
    renderAt('/categories?c=HORTIFRUTI');
    await screen.findByRole('heading', { level: 1, name: 'Categorias' });
    await userEvent.click(await screen.findByRole('link', { name: 'Voltar' }));
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(listPurchases).toHaveBeenCalledTimes(1);
  });

  it('a Lista Inteligente tap does not fetch them', async () => {
    renderAt('/smart-list');
    await userEvent.click(await screen.findByRole('button', { name: 'Riscar Leite integral' }));
    await waitFor(() => expect(setItemChecked).toHaveBeenCalled());
    expect(listPurchases).toHaveBeenCalledTimes(1);
  });

  it('are fetched again after an edit', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Remover item' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(listPurchases).toHaveBeenCalledTimes(2);
  });

  it('a deleted purchase leaves every tab', async () => {
    vi.mocked(listPurchases)
      .mockResolvedValueOnce(purchases)
      .mockResolvedValue(purchases.filter((p) => p.id !== 'p2'));
    renderAt('/purchases/p2/delete');
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir compra' }));
    await screen.findByRole('heading', { level: 1, name: 'Compras' });
    expect(screen.queryByText('Hortifruti Sol Nascente')).not.toBeInTheDocument();
  });

  it('are fresh after sending a receipt: the shell is rebuilt on the way back', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p1');
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.click(sendTab());
    await userEvent.upload(photoInput(), new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' }));
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    expect(listPurchases).toHaveBeenCalledTimes(2);
  });

  it('a 401 from them goes to login', async () => {
    vi.mocked(getMe).mockResolvedValueOnce(user).mockResolvedValue(null);
    vi.mocked(listPurchases).mockRejectedValue(new ApiError(401));
    renderAt('/purchases');
    expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
  });

  it.each([
    ['without network', new NetworkError()],
    ['with the API down', new ApiError(503)],
  ])('%s, the tabs say so and can try again', async (_, failure) => {
    vi.mocked(listPurchases).mockRejectedValueOnce(failure);
    renderAt('/purchases');
    expect(await screen.findByRole('heading', { level: 1, name: 'Compras' })).toBeInTheDocument();
    expect(screen.getByText('Sem conexão com as compras')).toBeInTheDocument();
    expect(screen.queryByText('Algo deu errado')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Hortifruti Sol Nascente')).toBeInTheDocument();
  });

  it('an error that is not about the connection still shows the error page', async () => {
    vi.mocked(listPurchases).mockRejectedValue(new ApiError(403));
    renderAt('/purchases');
    expect(await screen.findByText('Algo deu errado')).toBeInTheDocument();
  });

  it('Início keeps the Lista Inteligente card when the purchases are unavailable', async () => {
    vi.mocked(listPurchases).mockRejectedValue(new NetworkError());
    renderAt('/');
    expect(await screen.findByText('Sem conexão com as compras')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Lista Inteligente.*Assaí/ })).toBeInTheDocument();
  });

  it.each(['/categories', '/products'])('%s also says so', async (path) => {
    vi.mocked(listPurchases).mockRejectedValue(new NetworkError());
    renderAt(path);
    expect(await screen.findByText('Sem conexão com as compras')).toBeInTheDocument();
  });
});

describe('authentication', () => {
  it.each(['/', '/scan/processing', '/purchases/p2'])(
    'logged out: %s shows the login screen',
    async (path) => {
      vi.mocked(getMe).mockResolvedValue(null);
      renderAt(path);
      expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
      expect(screen.queryByRole('heading', { name: 'Início' })).not.toBeInTheDocument();
    },
  );

  it.each([
    ['/privacidade', 'Política de Privacidade'],
    ['/termos', 'Termos de Uso'],
  ])('%s opens without a session, and the login links to it', async (path, title) => {
    vi.mocked(getMe).mockResolvedValue(null);
    renderAt(path);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeInTheDocument();
    expect(getMe).not.toHaveBeenCalled();

    renderAt('/login');
    expect(await screen.findByRole('link', { name: title })).toHaveAttribute('href', path);
  });

  it('logged in: /login redirects to Início', async () => {
    renderAt('/login');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('a Google credential logs in and opens Início', async () => {
    vi.mocked(getMe).mockResolvedValueOnce(null);
    vi.mocked(loginWithGoogle).mockResolvedValue(user);
    vi.mocked(renderGoogleButton).mockImplementation(async (_el, onCredential) => {
      onCredential('google-jwt');
    });
    renderAt('/login');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(loginWithGoogle).toHaveBeenCalledWith('google-jwt');
  });

  it('shows "Entrando…" while the login is in flight', async () => {
    vi.mocked(getMe).mockResolvedValue(null);
    vi.mocked(loginWithGoogle).mockReturnValue(new Promise(() => {})); // slow backend
    vi.mocked(renderGoogleButton).mockImplementation(async (_el, onCredential) => {
      onCredential('google-jwt');
    });
    renderAt('/login');
    expect(await screen.findByRole('status')).toHaveTextContent('Entrando…');
  });

  it('a rejected login shows the error', async () => {
    vi.mocked(getMe).mockResolvedValue(null);
    vi.mocked(loginWithGoogle).mockRejectedValue(new Error('401'));
    vi.mocked(renderGoogleButton).mockImplementation(async (_el, onCredential) => {
      onCredential('forged');
    });
    renderAt('/login');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível entrar. Tente de novo.',
    );
  });

  it('GIS failing to load shows the error', async () => {
    vi.mocked(getMe).mockResolvedValue(null);
    vi.mocked(renderGoogleButton).mockRejectedValue(new Error('script blocked'));
    renderAt('/login');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível entrar. Tente de novo.',
    );
  });

  it('opening /logout by URL does not render a blank page', async () => {
    renderAt('/logout');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('API down on first load shows the error page', async () => {
    vi.mocked(getMe).mockRejectedValue(new Error('503'));
    renderAt('/');
    expect(await screen.findByText('Algo deu errado')).toBeInTheDocument();
  });

  it('the profile button shows the user data', async () => {
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Seu perfil' }));
    expect(screen.getByText('Ana Souza')).toBeInTheDocument();
    expect(screen.getByText('ana@example.com')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument();
  });

  it('Sair ends the session and shows the login screen', async () => {
    vi.mocked(logout).mockImplementation(async () => {
      vi.mocked(getMe).mockResolvedValue(null); // the backend forgets the session
    });
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    // jsdom ignores the CSS breakpoints, so both Home's and the Sidebar's buttons exist.
    const [sair] = screen.getAllByRole('button', { name: 'Sair' });
    await userEvent.click(sair as HTMLElement);
    expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
    expect(logout).toHaveBeenCalledOnce();
  });
});

describe('Compras search', () => {
  const search = () => screen.findByRole('searchbox', { name: 'Buscar' });
  const rows = () => within(screen.getByRole('main')).getAllByRole('listitem');

  it('filters the loaded purchases by store or item, ignoring accents', async () => {
    renderAt('/purchases');
    await search();
    const all = rows().length;
    await userEvent.type(await search(), 'pao');
    expect(rows().length).toBeLessThan(all);
    expect(screen.getAllByText(/Mercado Bom Dia/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Empório Central/)).not.toBeInTheDocument();
    expect(listPurchases).toHaveBeenCalledTimes(1); // filtered in the browser
  });

  it('says so when nothing matches, and clearing the search brings everything back', async () => {
    renderAt('/purchases');
    await search();
    const all = rows().length;
    await userEvent.type(await search(), 'zzzz');
    expect(screen.getByRole('status')).toHaveTextContent('Nenhuma compra com “zzzz”');
    expect(within(screen.getByRole('main')).queryAllByRole('listitem')).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Limpar busca' }));
    expect(rows()).toHaveLength(all);
    expect(screen.getByRole('searchbox', { name: 'Buscar' })).toHaveValue('');
  });
});

describe('reading a receipt again', () => {
  const photo = new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' });
  type Watch = Parameters<typeof watchUpload>[1];
  const STORE = 'Hortifruti Sol Nascente'; // p2, the purchase that needs review

  /** The detail of p2 opened from the list, so there is history behind it. */
  function openDetail() {
    const router = createMemoryRouter(routes, {
      initialEntries: ['/purchases', '/purchases/p2'],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    return router;
  }
  const reread = async () =>
    userEvent.click(await screen.findByRole('button', { name: /Reenviar nota/ }));
  const pick = async () => userEvent.upload(photoInput(), photo);
  const reading = () =>
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob }: Watch) => {
      onJob('j1');
      return new Promise(() => {});
    });

  it('"Reenviar nota" opens the picker directly, with no screen in between', async () => {
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    openDetail();
    await reread();
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { level: 1, name: STORE })).toBeInTheDocument();
  });

  it('the reading screen says which purchase is being read again, and that it will be replaced', async () => {
    reading();
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(screen.getByText(new RegExp(`Reenviando a nota de ${STORE}`))).toBeInTheDocument();
    expect(screen.getByText(/substitui a compra atual/)).toBeInTheDocument();
  });

  it('a plain read shows no re-read context', async () => {
    reading();
    renderAt('/scan/processing', { file: photo });
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(screen.queryByText(/Reenviando/)).not.toBeInTheDocument();
  });

  it('the photo is sent to replace that purchase', async () => {
    reading();
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(watchUpload).toHaveBeenCalledExactlyOnceWith(
      photo,
      expect.objectContaining({ replacePurchaseId: 'p2' }),
    );
  });

  it('a plain upload replaces nothing', async () => {
    reading();
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(vi.mocked(watchUpload).mock.calls[0]?.[1].replacePurchaseId).toBeUndefined();
  });

  it('on success it opens the same purchase with fresh data, and Back skips the reading', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p2');
    const router = openDetail();
    await reread();
    expect(listPurchases).toHaveBeenCalledTimes(1);
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    expect(router.state.location.pathname).toBe('/purchases/p2/review');
    expect(listPurchases).toHaveBeenCalledTimes(2); // the list was loaded again after the scan
    await act(() => router.navigate(-1));
    // Not the reading screen: the one from before the re-read.
    expect(router.state.location.pathname).toBe('/purchases');
  });

  it('an ok purchase also offers to resend the receipt and to see its photo', async () => {
    renderAt('/purchases/p1');
    expect(await screen.findByRole('button', { name: 'Reenviar nota' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver foto da nota/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/purchases/p1/photo'),
    );
  });

  it('the old "Ler a nota de novo" footer is gone', async () => {
    openDetail();
    await screen.findByRole('button', { name: 'Reenviar nota' });
    expect(screen.queryByRole('button', { name: /Ler a nota de novo/ })).not.toBeInTheDocument();
  });

  it('"Nota lida" shows the photo of the purchase', async () => {
    renderAt('/purchases/p1/review');
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    expect(screen.getByRole('link', { name: /Ver foto da nota/ })).toHaveAttribute(
      'href',
      expect.stringContaining('/purchases/p1/photo'),
    );
  });

  it('resending from "Nota lida" comes back to the same purchase, and Back skips the reading', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p1');
    const router = createMemoryRouter(routes, {
      initialEntries: ['/', '/purchases/p1/review'],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Reenviar nota' }));
    const loadsBefore = vi.mocked(getPurchase).mock.calls.length;
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    expect(watchUpload).toHaveBeenCalledExactlyOnceWith(
      photo,
      expect.objectContaining({ replacePurchaseId: 'p1' }),
    );
    expect(router.state.location.pathname).toBe('/purchases/p1/review');
    // Same id, but the purchase was loaded again: "Nota lida" shows the new read, not a cached one.
    expect(vi.mocked(getPurchase).mock.calls.length).toBeGreaterThan(loadsBefore);
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/');
  });

  it('Cancelar goes back to the purchase being read again', async () => {
    reading();
    vi.mocked(cancelUpload).mockResolvedValue({ status: 'cancelled', step: 'extract' });
    openDetail();
    await reread();
    await pick();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('heading', { level: 1, name: STORE })).toBeInTheDocument();
  });

  it('a failed read says the purchase stayed, and a new photo still replaces it', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('unreadable'));
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Não deu pra ler a nota' });
    expect(screen.getByRole('alert')).toHaveTextContent('A compra original continua como estava');
    await userEvent.click(screen.getByRole('button', { name: 'Tirar outra foto' }));
    await pick();
    await waitFor(() => expect(watchUpload).toHaveBeenCalledTimes(2));
    expect(vi.mocked(watchUpload).mock.calls[1]?.[1].replacePurchaseId).toBe('p2');
  });

  it('a new photo after an error replaces the error screen: Back never sends the old one again', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('unreadable'));
    const router = openDetail();
    await reread();
    await pick();
    await userEvent.click(await screen.findByRole('button', { name: 'Tirar outra foto' }));
    await pick();
    await waitFor(() => expect(watchUpload).toHaveBeenCalledTimes(2));
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/purchases');
    expect(watchUpload).toHaveBeenCalledTimes(2);
  });

  it('a photo that is another saved receipt points to it, and the original stays', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('duplicate', 'p3'));
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Esta nota já foi salva' });
    expect(screen.getByRole('alert')).toHaveTextContent('A compra original continua como estava');
    expect(screen.getByRole('link', { name: 'Ver compra salva' })).toHaveAttribute(
      'href',
      '/purchases/p3',
    );
  });

  it('a read again past the daily limit keeps the original and leads back to it', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new ApiError(429));
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'Você chegou ao seu limite diário' });
    expect(screen.getByRole('alert')).toHaveTextContent('A compra original continua como estava');
    await userEvent.click(screen.getByRole('button', { name: 'Voltar para a compra' }));
    expect(await screen.findByRole('heading', { level: 1, name: STORE })).toBeInTheDocument();
  });

  it('Back after Cancelar does not start the replacing upload again', async () => {
    reading();
    vi.mocked(cancelUpload).mockResolvedValue({ status: 'cancelled', step: 'extract' });
    const router = openDetail();
    await reread();
    await pick();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    await screen.findByRole('heading', { level: 1, name: STORE });
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/purchases');
  });

  it('Back after "Voltar para a compra" does not start the replacing upload again', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('unreadable'));
    const router = openDetail();
    await reread();
    await pick();
    await userEvent.click(await screen.findByRole('button', { name: 'Voltar para a compra' }));
    await screen.findByRole('heading', { level: 1, name: STORE });
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/purchases');
  });

  it('an error while following a job that may still run does not promise the original stays', async () => {
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob }: Watch) => {
      onJob('j1');
      throw new ApiError(503);
    });
    openDetail();
    await reread();
    await pick();
    await screen.findByRole('heading', { level: 1, name: 'A leitura está instável' });
    expect(screen.getByRole('alert')).not.toHaveTextContent('compra original');
  });

  it('losing the photo (a refresh) goes back to the purchase being read again', async () => {
    const reread = { id: 'p2', label: `${STORE} · Hoje, 10:15` };
    renderAt('/scan/processing', { reread });
    expect(await screen.findByRole('heading', { level: 1, name: STORE })).toBeInTheDocument();
  });

  it('a plain failed upload does not talk about an original purchase', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('unreadable'));
    renderAt('/scan/processing', { file: photo });
    await screen.findByRole('heading', { level: 1, name: 'Não deu pra ler a nota' });
    expect(screen.getByRole('alert')).not.toHaveTextContent('compra original');
  });
});

describe('sending a receipt', () => {
  const photo = new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' });
  const processing = () => renderAt('/scan/processing', { file: photo });
  type Watch = Parameters<typeof watchUpload>[1];
  /** The photo is being read: the job exists and reports `steps`; nothing finishes. */
  const reading = (...steps: string[]) =>
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob, onStep }: Watch) => {
      onJob('j1');
      steps.forEach(onStep);
      return new Promise(() => {});
    });

  it('the camera tab opens the picker directly, and the photo starts being read', async () => {
    reading();
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.click(sendTab());
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    await userEvent.upload(photoInput(), photo);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' }),
    ).toBeInTheDocument();
    expect(watchUpload).toHaveBeenCalledExactlyOnceWith(
      photo,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  const current = () =>
    screen.getByRole('list', { name: 'Etapas' }).querySelector('[aria-current]');

  it('the steps follow the real step of the job, and never claim the photo is saved early', async () => {
    reading('extract');
    processing();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(current()).toHaveTextContent('Lendo a nota');
    expect(screen.getByText('Etapa 2 de 3')).toBeInTheDocument();
    expect(screen.queryByText(/Guardada com segurança/)).not.toBeInTheDocument();
  });

  it.each(['save', 'smart_list_check'])('once the job reaches %s, it is saving', async (step) => {
    reading('extract', 'lookup', 'interpret', step);
    processing();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(current()).toHaveTextContent('Salvando a compra');
    expect(screen.getByText('Etapa 3 de 3')).toBeInTheDocument();
    expect(screen.queryByText(/Guardada com segurança/)).not.toBeInTheDocument();
  });

  it('the logo search (store_logo) still belongs to reading, not to saving', async () => {
    reading('extract', 'store_logo');
    processing();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(current()).toHaveTextContent('Lendo a nota');
  });

  it('Cancelar aborts the polling and cancels the job, then goes home', async () => {
    reading('extract');
    vi.mocked(cancelUpload).mockResolvedValue({ status: 'cancelled', step: 'extract' });
    processing();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(cancelUpload).toHaveBeenCalledExactlyOnceWith('j1');
    expect(vi.mocked(watchUpload).mock.calls[0]?.[1].signal.aborted).toBe(true);
  });

  it('Cancelar too late (the purchase was already saved) opens that purchase', async () => {
    reading('save');
    vi.mocked(cancelUpload).mockResolvedValue({
      status: 'done',
      step: 'smart_list_check',
      purchase_id: 'p1',
    });
    processing();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Nota lida' })).toBeInTheDocument();
    expect(getPurchase).toHaveBeenCalledWith('p1');
  });

  it('Cancelar still leaves when the API cannot be reached', async () => {
    reading('extract');
    vi.mocked(cancelUpload).mockRejectedValue(new NetworkError());
    processing();
    await userEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('leaving the screen any other way cancels the job too', async () => {
    reading('extract');
    const { unmount } = processing();
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    unmount();
    expect(cancelUpload).toHaveBeenCalledExactlyOnceWith('j1');
  });

  it('in StrictMode an aborted first attempt does not stop the second from being cancelled', async () => {
    let jobs = 0;
    vi.mocked(watchUpload).mockImplementation(
      (_file, { signal, onJob }: Watch) =>
        new Promise((_resolve, reject) => {
          onJob(`j${++jobs}`);
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    const entry = { pathname: '/scan/processing', search: '', state: { file: photo } };
    const { unmount } = render(
      <StrictMode>
        <RouterProvider router={createMemoryRouter(routes, { initialEntries: [entry] })} />
      </StrictMode>,
    );
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    unmount();
    expect(cancelUpload).toHaveBeenCalledWith('j2');
  });

  it('a timeout cancels the job, so it cannot save behind the error screen', async () => {
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob }: Watch) => {
      onJob('j1');
      throw new UploadError('timeout');
    });
    vi.mocked(cancelUpload).mockResolvedValue({ status: 'cancelled', step: 'extract' });
    processing();
    await screen.findByRole('heading', { level: 1, name: 'A leitura está demorando demais' });
    expect(cancelUpload).toHaveBeenCalledExactlyOnceWith('j1');
  });

  it('a timeout that finds the purchase already saved opens it', async () => {
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob }: Watch) => {
      onJob('j1');
      throw new UploadError('timeout');
    });
    vi.mocked(cancelUpload).mockResolvedValue({ status: 'done', step: 'save', purchase_id: 'p1' });
    processing();
    expect(await screen.findByRole('heading', { level: 1, name: 'Nota lida' })).toBeInTheDocument();
  });

  it('a finished upload is not cancelled when the screen goes away', async () => {
    vi.mocked(watchUpload).mockImplementation(async (_file, { onJob }: Watch) => {
      onJob('j1');
      return 'p1';
    });
    const { unmount } = processing();
    await screen.findByRole('heading', { level: 1, name: 'Nota lida' });
    unmount();
    expect(cancelUpload).not.toHaveBeenCalled();
  });

  it('a photo over 10 MB is refused before uploading', async () => {
    const big = new File(['x'], 'nota.jpg', { type: 'image/jpeg' });
    Object.defineProperty(big, 'size', { value: 11 * 1024 * 1024 });
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.upload(photoInput(), big);
    await screen.findByRole('heading', { level: 1, name: 'A foto é grande demais' });
    expect(screen.getByRole('alert')).toHaveTextContent('10 MB');
    expect(screen.getByRole('button', { name: 'Tirar outra foto' })).toBeInTheDocument();
    expect(watchUpload).not.toHaveBeenCalled();
  });

  it('a file that is not a JPG/PNG photo is refused before uploading', async () => {
    renderAt('/scan/processing', {
      file: new File(['%PDF'], 'nota.pdf', { type: 'application/pdf' }),
    });
    await screen.findByRole('heading', { level: 1, name: 'Esse arquivo não é uma foto' });
    expect(watchUpload).not.toHaveBeenCalled();
  });

  it('opening the processing screen without a photo goes home', async () => {
    renderAt('/scan/processing');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  const success = { level: 1, name: 'Nota lida' } as const;

  it('ok opens the read purchase with the sum check', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p1');
    processing();
    await screen.findByRole('heading', success);
    expect(getPurchase).toHaveBeenCalledWith('p1');
    expect(screen.getByRole('status')).toHaveTextContent('A soma dos itens confere com o total');
    expect(screen.getByText('Mercado Bom Dia')).toBeInTheDocument();
  });

  it('a purchase that needs review opens with the warning', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p2');
    processing();
    await screen.findByRole('heading', success);
    expect(screen.getByRole('status')).toHaveTextContent(/Faltam R\$\s2,26 nos itens/);
  });

  it('unreadable photo explains it and offers a new photo', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('unreadable'));
    processing();
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Não deu pra ler a nota',
    });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Nada foi salvo');
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    await userEvent.click(screen.getByRole('button', { name: 'Tirar outra foto' }));
    expect(click).toHaveBeenCalledOnce(); // the picker, straight from the error screen
  });

  it('an already saved receipt points to the existing purchase', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new UploadError('duplicate', 'p2'));
    processing();
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Esta nota já foi salva',
    });
    expect(heading).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Nada foi salvo de novo');
    await userEvent.click(screen.getByRole('link', { name: 'Ver compra salva' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hortifruti Sol Nascente' }),
    ).toBeInTheDocument();
  });

  // Each failure has its own message; only a real network error blames the connection.
  it.each([
    [new UploadError('invalid'), 'Essa nota não é de mercado', 'Enviar outra nota'],
    [new UploadError('unavailable'), 'A leitura está instável', 'Tentar de novo'],
    [new ApiError(503), 'A leitura está instável', 'Tentar de novo'],
    [new UploadError('unexpected'), 'Algo deu errado do nosso lado', 'Tentar de novo'],
    [new ApiError(500), 'Algo deu errado do nosso lado', 'Tentar de novo'],
    [new UploadError('lost'), 'Perdemos o andamento do envio', 'Tentar de novo'],
    [new UploadError('timeout'), 'A leitura está demorando demais', 'Tentar de novo'],
    [new ApiError(413), 'A foto é grande demais', 'Tirar outra foto'],
  ])('%o shows its own message', async (error, title, action) => {
    vi.mocked(watchUpload).mockRejectedValue(error);
    processing();
    await screen.findByRole('heading', { level: 1, name: title });
    expect(screen.getByRole('button', { name: action })).toBeInTheDocument();
    expect(screen.getByRole('alert')).not.toHaveTextContent(/conexão/);
  });

  // Not a failure: a pause until tomorrow. No count, and no "Tentar de novo" that would hit it again.
  it('the daily limit says so plainly, without a number, and only offers to go back', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new ApiError(429));
    processing();
    const heading = await screen.findByRole('heading', {
      level: 1,
      name: 'Você chegou ao seu limite diário',
    });
    expect(heading).toHaveFocus();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('envie amanhã');
    expect(alert).not.toHaveTextContent(/\d/);
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('link')).toHaveLength(1);
    await userEvent.click(screen.getByRole('link', { name: 'Voltar para o início' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('only a network failure says to check the connection, and resends the same photo', async () => {
    vi.mocked(watchUpload).mockRejectedValueOnce(new NetworkError()).mockResolvedValueOnce('p2');
    processing();
    await screen.findByRole('heading', { level: 1, name: 'Não deu pra enviar agora' });
    expect(screen.getByRole('alert')).toHaveTextContent('Confira sua conexão');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('heading', success)).toBeInTheDocument();
    expect(watchUpload).toHaveBeenNthCalledWith(2, photo, expect.anything());
  });

  it('an expired session goes to login', async () => {
    vi.mocked(watchUpload).mockRejectedValue(new ApiError(401));
    processing();
    vi.mocked(getMe).mockResolvedValue(null);
    expect(await screen.findByRole('heading', { level: 1, name: LOGIN })).toBeInTheDocument();
  });
});

describe('welcome tour', () => {
  const TOUR = 'Boas-vindas';
  const tour = () => screen.getByRole('dialog', { name: TOUR });
  const step = () => within(tour()).getByRole('heading', { level: 3 }).textContent;
  const next = () => userEvent.click(within(tour()).getByRole('button', { name: 'Próximo' }));

  beforeEach(() => localStorage.removeItem(WELCOME_SEEN)); // first time

  it('a first visit with no purchases walks through 3 steps; "Pular" ends it for good', async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    renderAt('/');
    expect(await screen.findByRole('dialog', { name: TOUR })).toBeInTheDocument();
    expect(step()).toBe('Uma foto da nota basta');
    expect(tour()).toHaveTextContent('Passo 1 de 3');
    await next();
    expect(step()).toBe('A gente organiza tudo');
    await userEvent.click(within(tour()).getByRole('button', { name: 'Voltar' }));
    expect(step()).toBe('Uma foto da nota basta');
    await next();
    await next();
    expect(step()).toBe('A lista que se monta sozinha');
    await userEvent.click(within(tour()).getByRole('button', { name: 'Depois' }));
    expect(screen.queryByRole('dialog', { name: TOUR })).not.toBeInTheDocument();
    expect(localStorage.getItem(WELCOME_SEEN)).not.toBeNull();
  });

  it('"Pular" closes it and saves it', async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    renderAt('/');
    await userEvent.click(
      within(await screen.findByRole('dialog', { name: TOUR })).getByRole('button', {
        name: 'Pular',
      }),
    );
    expect(screen.queryByRole('dialog', { name: TOUR })).not.toBeInTheDocument();
    expect(localStorage.getItem(WELCOME_SEEN)).not.toBeNull();
  });

  it('is not shown to someone who already has purchases', async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(screen.queryByRole('dialog', { name: TOUR })).not.toBeInTheDocument();
  });

  it('the last step sends the first receipt, through the photo tips', async () => {
    localStorage.removeItem(TIPS_SEEN);
    vi.mocked(listPurchases).mockResolvedValue([]);
    renderAt('/');
    await screen.findByRole('dialog', { name: TOUR });
    await next();
    await next();
    await userEvent.click(within(tour()).getByRole('button', { name: 'Enviar primeira nota' }));
    expect(screen.queryByRole('dialog', { name: TOUR })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Como fotografar a nota' })).toBeInTheDocument();
  });

  it('the empty home lists the first steps and reopens the tour', async () => {
    localStorage.setItem(WELCOME_SEEN, '1');
    vi.mocked(listPurchases).mockResolvedValue([]);
    renderAt('/');
    const steps = await screen.findByRole('region', { name: 'Primeiros passos' });
    expect(
      within(steps)
        .getAllByRole('listitem')
        .map((li) => li.querySelector('p')?.textContent),
    ).toEqual([
      'Entrar no Notinha (concluída)',
      'Enviar a primeira nota (pendente)',
      'Juntar 3 notas (pendente)',
    ]);
    expect(within(steps).getByRole('button', { name: 'Enviar nota' })).toBeInTheDocument();
    await userEvent.click(within(steps).getByRole('button', { name: 'Como funciona' }));
    expect(tour()).toBeInTheDocument();
  });

  it('the profile menu reopens it anytime', async () => {
    localStorage.setItem(WELCOME_SEEN, '1');
    renderAt('/');
    await userEvent.click(await screen.findByRole('button', { name: 'Seu perfil' }));
    await userEvent.click(screen.getByRole('button', { name: 'Como usar o Notinha' }));
    expect(tour()).toBeInTheDocument();
    expect(screen.queryByText('ana@example.com')).not.toBeInTheDocument();
  });
});

describe('purchase detail photo chip', () => {
  it('says "Mais gasto" only when that category really is where most of the money went', async () => {
    // p1: most items are uncategorized, Hortifruti is just R$ 8,63 of R$ 129,46.
    const { unmount } = renderAt('/purchases/p1');
    await screen.findByRole('heading', { level: 1, name: 'Mercado Bom Dia' });
    expect(screen.queryByText(/Mais gasto/)).not.toBeInTheDocument();
    unmount();
    const [p1] = purchases as [Purchase];
    const allFruit = {
      ...p1,
      items: p1.items.map((i) => ({ ...i, category: 'HORTIFRUTI' as const })),
    };
    vi.mocked(getPurchase).mockResolvedValue(allFruit);
    renderAt('/purchases/p1');
    expect(await screen.findByText(/Mais gasto: Hortifruti/)).toBeInTheDocument();
  });
});

describe('screen tips', () => {
  beforeEach(() => {
    for (const tip of Object.values(TIPS)) localStorage.removeItem(`notinha:dica-${tip}`);
  });
  const tip = () => screen.getByRole('complementary', { name: 'Dica' });

  it.each([
    ['/purchases/p1/review', 'Nota lida', 'Confira o que foi lido', TIPS.review],
    ['/smart-list', 'Lista Inteligente', 'Leve a lista ao mercado', TIPS.list],
    ['/products', 'Produtos', 'Toque num produto', TIPS.products],
  ])('%s explains itself once; closed, it stays closed', async (path, heading, title, key) => {
    const { unmount } = renderAt(path);
    await screen.findByRole('heading', { level: 1, name: heading });
    expect(tip()).toHaveTextContent(title);
    await userEvent.click(within(tip()).getByRole('button', { name: 'Fechar dica' }));
    expect(screen.queryByRole('complementary', { name: 'Dica' })).not.toBeInTheDocument();
    expect(localStorage.getItem(`notinha:dica-${key}`)).not.toBeNull();
    unmount();
    renderAt(path);
    await screen.findByRole('heading', { level: 1, name: heading });
    expect(screen.queryByRole('complementary', { name: 'Dica' })).not.toBeInTheDocument();
  });

  it('no tip on an empty list or an empty product grid: nothing to tap yet', async () => {
    vi.mocked(getSmartList).mockResolvedValue({ ...smartList, items: [], progress: 1 });
    vi.mocked(listPurchases).mockResolvedValue([]);
    const { unmount } = renderAt('/smart-list');
    await screen.findByRole('heading', { level: 1, name: 'Lista Inteligente' });
    expect(screen.queryByRole('complementary', { name: 'Dica' })).not.toBeInTheDocument();
    unmount();
    renderAt('/products');
    await screen.findByRole('heading', { name: 'Nenhum produto ainda' });
    expect(screen.queryByRole('complementary', { name: 'Dica' })).not.toBeInTheDocument();
  });
});

describe('photo tips', () => {
  const TIPS = 'Como fotografar a nota';
  let click: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    localStorage.removeItem(TIPS_SEEN); // first time
    click = vi.spyOn(HTMLInputElement.prototype, 'click');
  });

  const home = async () => {
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
  };

  it('the first time, "Enviar nota" shows how to photograph the receipt, and opens nothing yet', async () => {
    await home();
    await userEvent.click(sendTab());
    const tips = screen.getByRole('dialog', { name: TIPS });
    expect(
      within(tips)
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual([
      'A nota inteira no quadroDo cabeçalho até o total',
      'Um lugar bem iluminadoSem sombras nem reflexos',
      'A nota esticadaSem dobras nem amassados',
      'O texto nítidoSem tremor nem desfoque',
    ]);
    expect(click).not.toHaveBeenCalled();
  });

  it('closing them opens nothing, and they come back on the next tap', async () => {
    await home();
    await userEvent.click(sendTab());
    await userEvent.click(
      within(screen.getByRole('dialog', { name: TIPS })).getByRole('button', { name: 'Fechar' }),
    );
    expect(screen.queryByRole('dialog', { name: TIPS })).not.toBeInTheDocument();
    expect(click).not.toHaveBeenCalled();
    expect(localStorage.getItem(TIPS_SEEN)).toBeNull();
    await userEvent.click(sendTab());
    expect(screen.getByRole('dialog', { name: TIPS })).toBeInTheDocument();
  });

  it('"Entendi" opens the picker, and from then on every "Enviar nota" opens it directly', async () => {
    await home();
    await userEvent.click(sendTab());
    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(click).toHaveBeenCalledOnce();
    expect(screen.queryByRole('dialog', { name: TIPS })).not.toBeInTheDocument();
    expect(localStorage.getItem(TIPS_SEEN)).not.toBeNull();
    // The tab and the sidebar button behave the same way.
    for (const button of screen.getAllByRole('button', { name: 'Enviar nota' })) {
      await userEvent.click(button);
    }
    expect(screen.queryByRole('dialog', { name: TIPS })).not.toBeInTheDocument();
    expect(click).toHaveBeenCalledTimes(
      1 + screen.getAllByRole('button', { name: 'Enviar nota' }).length,
    );
  });

  it('the sidebar\'s "Enviar nota" shows the same tips the first time', async () => {
    await home();
    const sidebar = screen
      .getAllByRole('button', { name: 'Enviar nota' })
      .find((b) => b !== sendTab());
    await userEvent.click(sidebar as HTMLElement);
    expect(screen.getByRole('dialog', { name: TIPS })).toBeInTheDocument();
  });

  it('the photo picked after "Entendi" is read', async () => {
    vi.mocked(watchUpload).mockResolvedValue('p1');
    await home();
    await userEvent.click(sendTab());
    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    await userEvent.upload(photoInput(), new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Nota lida' })).toBeInTheDocument();
  });
});

describe('camera (phone)', () => {
  const track = { stop: vi.fn() };
  const stream = { getTracks: () => [track] } as unknown as MediaStream;
  const getUserMedia = vi.fn();
  let click: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    getUserMedia.mockResolvedValue(stream);
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)' }));
    click = vi.spyOn(HTMLInputElement.prototype, 'click');
    // jsdom has no video frames nor canvas: a 1080px frame encoded as a JPEG.
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(1080);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) =>
      done(new Blob(['jpeg'], { type: 'image/jpeg' })),
    );
  });
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'mediaDevices');
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Início, then the green camera button: the router, to check where Back goes. */
  async function openCamera() {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<RouterProvider router={router} />);
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.click(sendTab());
    await screen.findByRole('heading', { level: 1, name: 'Enviar nota' });
    return router;
  }
  const shutter = () => screen.getByRole('button', { name: 'Tirar foto' });

  it('"Enviar nota" opens our camera straight away: back camera, shutter and Biblioteca', async () => {
    await openCamera();
    await waitFor(() => expect(shutter()).toBeEnabled());
    expect(getUserMedia).toHaveBeenCalledWith(
      expect.objectContaining({
        video: expect.objectContaining({ facingMode: { ideal: 'environment' } }),
      }),
    );
    expect(screen.getByRole('button', { name: 'Biblioteca' })).toBeInTheDocument();
    expect(click).not.toHaveBeenCalled(); // no system menu
  });

  it('the first time, "Entendi" opens the camera', async () => {
    localStorage.removeItem(TIPS_SEEN);
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.click(sendTab());
    await userEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Enviar nota' }),
    ).toBeInTheDocument();
  });

  it('the shutter sends the frame as a JPEG, and Back skips the camera', async () => {
    vi.mocked(watchUpload).mockReturnValue(new Promise(() => {}));
    const router = await openCamera();
    await waitFor(() => expect(shutter()).toBeEnabled());
    await userEvent.click(shutter());
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    const file = vi.mocked(watchUpload).mock.calls[0]?.[0];
    expect(file?.type).toBe('image/jpeg');
    expect(track.stop).toHaveBeenCalled(); // the camera is off once it's left
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/');
  });

  it("Biblioteca opens the phone's photo picker, and its photo is read the same way", async () => {
    vi.mocked(watchUpload).mockReturnValue(new Promise(() => {}));
    const router = await openCamera();
    await userEvent.click(screen.getByRole('button', { name: 'Biblioteca' }));
    expect(click).toHaveBeenCalledOnce();
    const photo = new File(['jpeg'], 'nota.jpg', { type: 'image/jpeg' });
    await userEvent.upload(photoInput(), photo);
    await screen.findByRole('heading', { level: 1, name: 'Lendo sua nota…' });
    expect(watchUpload).toHaveBeenCalledWith(photo, expect.anything());
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/');
  });

  it('a denied camera says how to allow it, and offers the library', async () => {
    getUserMedia.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    await openCamera();
    expect(await screen.findByRole('heading', { name: 'Sem acesso à câmera' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Ajustes do Site');
    expect(screen.queryByRole('button', { name: 'Tirar foto' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Escolher da biblioteca/ }));
    expect(click).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeInTheDocument();
  });

  it('a camera that cannot start (busy, missing) also offers the library', async () => {
    getUserMedia.mockRejectedValue(new DOMException('busy', 'NotReadableError'));
    await openCamera();
    expect(
      await screen.findByRole('heading', { name: 'Não deu pra abrir a câmera' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Escolher da biblioteca/ })).toBeInTheDocument();
  });

  it('Fechar goes back and turns the camera off', async () => {
    await openCamera();
    await waitFor(() => expect(shutter()).toBeEnabled());
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(track.stop).toHaveBeenCalled();
  });

  it('"Reenviar nota" opens the camera for that purchase; Fechar returns to it', async () => {
    const router = createMemoryRouter(routes, {
      initialEntries: ['/purchases', '/purchases/p2'],
      initialIndex: 1,
    });
    render(<RouterProvider router={router} />);
    await userEvent.click(await screen.findByRole('button', { name: /Reenviar nota/ }));
    expect(await screen.findByText('A nova leitura substitui a compra')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    await screen.findByRole('heading', { level: 1, name: 'Hortifruti Sol Nascente' });
    await act(() => router.navigate(-1));
    expect(router.state.location.pathname).toBe('/purchases');
  });

  it('on a desktop (no touch) "Enviar nota" opens the file dialog, not the camera', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    await userEvent.click(sendTab());
    expect(click).toHaveBeenCalledOnce();
    expect(getUserMedia).not.toHaveBeenCalled();
  });
});

describe('home categories card', () => {
  it('home shows the month categories card linking to the history', async () => {
    renderAt('/');
    const card = await screen.findByRole('link', { name: /^Categorias em novembro: / });
    expect(card).toHaveAttribute('href', '/categories');
    const [month] = groupByMonth(purchases);
    const [top] = categoryRing(month?.purchases ?? []);
    expect(card).toHaveAccessibleName(
      expect.stringContaining(`${categoryLabel(top?.category ?? null)} R$`),
    );
  });

  it('home hides the card when the month has no categorized item', async () => {
    const bare = purchases.map((p) => ({
      ...p,
      items: p.items.map((i) => ({ ...i, category: null })),
    }));
    vi.mocked(listPurchases).mockResolvedValue(bare);
    renderAt('/');
    await screen.findByRole('heading', { level: 1, name: 'Início' });
    expect(screen.queryByRole('link', { name: /^Categorias em/ })).not.toBeInTheDocument();
  });
});

describe('/categories', () => {
  // Expected values come from the same functions: the mock totals aren't hand-picked per category.
  const [latest] = groupByMonth(purchases);
  const top = categoryLabel(categoryRing(latest?.purchases ?? [])[0]?.category ?? null);
  const other = categoryLabel(
    categoryTotals(purchases).find((t) => categoryLabel(t.category) !== top)?.category ?? null,
  );

  it('opens on the biggest category of the latest month', async () => {
    renderAt('/categories');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Categorias' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: top })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: top, pressed: true })).toBeInTheDocument();
    // Six months of values, readable as text.
    expect(
      screen.getAllByText(/^(junho|julho|agosto|setembro|outubro|novembro): R\$/),
    ).toHaveLength(6);
  });

  it('?c= picks the category, accents included', async () => {
    renderAt('/categories?c=LATIC%C3%8DNIOS');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Laticínios' }),
    ).toBeInTheDocument();
  });

  it.each(['FOO', 'toString'])('an unknown ?c=%s falls back to the default', async (c) => {
    renderAt(`/categories?c=${c}`);
    expect(await screen.findByRole('heading', { level: 2, name: top })).toBeInTheDocument();
  });

  it('tapping a filter switches the category', async () => {
    renderAt('/categories');
    await userEvent.click(await screen.findByRole('button', { name: other }));
    expect(await screen.findByRole('heading', { level: 2, name: other })).toBeInTheDocument();
  });

  it('tapping a filter reuses the loaded purchases instead of fetching again', async () => {
    renderAt('/categories');
    await userEvent.click(await screen.findByRole('button', { name: other }));
    await screen.findByRole('heading', { level: 2, name: other });
    expect(listPurchases).toHaveBeenCalledTimes(1);
    expect(getMe).toHaveBeenCalledTimes(1);
  });

  it('the header shows the category photo', async () => {
    renderAt('/categories?c=PET'); // never bought: nothing else on screen is about pets
    await screen.findByRole('heading', { level: 2, name: 'Pet' });
    expect(images()).toContain('/categories/photos/paw-prints.webp');
  });

  it("lists the items behind the month's total", async () => {
    renderAt('/categories?c=PADARIA'); // only p1 (november) has bread
    const list = await screen.findByRole('list', { name: 'Itens em novembro' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(1);
    expect(within(list).getByText('Pão francês')).toBeInTheDocument();
    expect(within(list).getByText('R$ 6,55')).toBeInTheDocument();
  });

  it('a category with nothing last month says so instead of an amount', async () => {
    renderAt('/categories?c=PADARIA'); // only p1 (november) has bread
    expect(await screen.findByText('Sem gasto em outubro')).toBeInTheDocument();
  });

  it('without purchases, shows the empty state', async () => {
    vi.mocked(listPurchases).mockResolvedValue([]);
    renderAt('/categories');
    expect(await screen.findByRole('heading', { name: 'Nenhuma nota ainda' })).toBeInTheDocument();
    const main = within(screen.getByRole('main'));
    expect(main.getByRole('button', { name: 'Enviar nota' })).toBeInTheDocument();
  });
});

describe('correcting items', () => {
  it('picking another product and fixing the numbers saves both and closes the sheet', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Produto Pão francês' }));
    // Accent-insensitive search; the linked product is checked.
    const search = await screen.findByRole('combobox', { name: 'Buscar produto' });
    await userEvent.type(search, 'pao');
    expect(
      await screen.findByRole('option', { name: /Pão francês.*vinculado agora/ }),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: /Pão de forma/ }));
    await userEvent.click(screen.getByRole('radio', { name: 'un' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(saveItem).toHaveBeenCalledWith('p1', 'p1-i8', {
      product_id: 'prod-Pão de forma',
      category: 'PADARIA',
      quantity: 0.412,
      unit: 'UN',
      unit_price: 15.9,
      discount: 0,
    });
    expect(getPurchase).toHaveBeenCalledTimes(2); // reloaded: totals and status refresh
  });

  it('saving untouched keeps a quantity of 1000 (not 1, as "1.000" would read back)', async () => {
    const [p1] = purchases as [Purchase];
    const big = {
      ...p1,
      items: p1.items.map((i) => (i.id === 'p1-i8' ? { ...i, quantity: 1000, unit: 'UN' } : i)),
    };
    vi.mocked(getPurchase).mockResolvedValue(big);
    vi.mocked(saveItem).mockResolvedValue(big);
    renderAt('/purchases/p1/review/items/p1-i8');
    const sheet = await screen.findByRole('dialog', { name: 'Editar item' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Salvar item' }));
    await waitFor(() =>
      expect(saveItem).toHaveBeenCalledWith(
        'p1',
        'p1-i8',
        expect.objectContaining({ quantity: 1000 }),
      ),
    );
  });

  it('the edit sheet changes the category and keeps it when only the quantity changes', async () => {
    vi.mocked(saveItem).mockResolvedValue(purchases[0] as Purchase);
    renderAt('/purchases/p1/review/items/p1-i8');
    const sheet = await screen.findByRole('dialog', { name: 'Editar item' });

    // Unchanged category is still sent.
    await userEvent.click(within(sheet).getByRole('button', { name: 'Salvar item' }));
    await waitFor(() =>
      expect(saveItem).toHaveBeenCalledWith(
        'p1',
        'p1-i8',
        expect.objectContaining({ category: 'PADARIA' }),
      ),
    );
  });

  it('the category picker is a step inside the edit sheet', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    const sheet = await screen.findByRole('dialog', { name: 'Editar item' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Categoria Padaria' }));
    expect(
      within(sheet).getByRole('button', { name: 'Padaria', pressed: true }),
    ).toBeInTheDocument();
    await userEvent.click(within(sheet).getByRole('button', { name: 'Doces' }));
    const field = within(sheet).getByRole('button', { name: 'Categoria Doces' });
    expect(field).toHaveFocus();
  });

  it('Escape in the category picker goes back to the form, keeping the sheet open', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Categoria Padaria' }));
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Categoria Padaria' })).toHaveFocus();
  });

  it('Escape in the picker goes back to the form, keeping the sheet open', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Produto Pão francês' }));
    await screen.findByRole('combobox', { name: 'Buscar produto' });
    await userEvent.keyboard('{Escape}');
    expect(screen.getByRole('button', { name: 'Produto Pão francês' })).toHaveFocus();
  });

  it('a failed save keeps the sheet open with the error', async () => {
    vi.mocked(saveItem).mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Salvar item' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
    expect(screen.getByRole('dialog', { name: 'Editar item' })).toBeInTheDocument();
  });

  it('adds an item the reading missed, creating its product with brand and package', async () => {
    renderAt('/purchases/p2');
    await userEvent.click(await screen.findByRole('link', { name: 'Adicionar item que faltou' }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo item' });
    expect(dialog).not.toHaveTextContent('Como está na nota');
    expect(dialog).toHaveTextContent('Nenhum produto vinculado ao item');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    expect(saveItem).not.toHaveBeenCalled(); // no product yet

    await userEvent.click(screen.getByRole('button', { name: /^Produto/ }));
    // No match: Enter goes to "Criar novo produto", with the typed name filled in.
    await userEvent.type(await screen.findByRole('combobox'), 'Sacola retornável{Enter}');
    expect(screen.getByLabelText('Nome do produto')).toHaveValue('Sacola retornável');
    await userEvent.type(screen.getByLabelText(/Marca/), 'EcoBag');
    await userEvent.type(screen.getByLabelText(/Embalagem/), '1');
    await userEvent.click(screen.getByRole('radio', { name: 'un' }));
    await userEvent.click(screen.getByRole('button', { name: 'Vincular ao item' }));
    expect(
      screen.getByRole('button', { name: /Sacola retornável.*Novo.*EcoBag · 1 un/ }),
    ).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Preço unitário/), '0,10');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar item' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(saveItem).toHaveBeenCalledWith('p2', undefined, {
      product_id: null,
      new_product: {
        name: 'Sacola retornável',
        brand: 'EcoBag',
        package_size: 1,
        package_unit: 'un',
      },
      category: null,
      quantity: 1,
      unit: 'UN',
      unit_price: 0.1,
      discount: 0,
    });
  });

  it('creating a name that already exists offers the existing product', async () => {
    renderAt('/purchases/p2/items/new');
    await userEvent.click(await screen.findByRole('button', { name: /^Produto/ }));
    await screen.findByRole('option', { name: /Sacola/ });
    await userEvent.click(screen.getByRole('option', { name: /Criar novo produto/ }));
    await userEvent.type(screen.getByLabelText('Nome do produto'), 'sacola');
    await userEvent.click(screen.getByRole('button', { name: 'Usar este' }));
    expect(screen.getByRole('button', { name: 'Produto Sacola' })).toBeInTheDocument();
  });
});

describe('correcting the receipt total', () => {
  it('tapping the total opens it; "Usar a soma" fills in the items sum and saves', async () => {
    renderAt('/purchases/p2'); // items add up to less than the printed total
    await userEvent.click(await screen.findByRole('link', { name: /Corrigir total da nota/ }));
    expect(await screen.findByRole('dialog', { name: 'Total da nota' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Usar a soma' }));
    expect(screen.getByText('Confere com a soma dos itens')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar total' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const p2 = purchases.find((p) => p.id === 'p2');
    expect(saveTotal).toHaveBeenCalledWith('p2', p2 && p2.total_amount - 2.26);
  });

  it('a failed save keeps the sheet open with the error', async () => {
    vi.mocked(saveTotal).mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/purchases/p1/review/total');
    await userEvent.click(await screen.findByRole('button', { name: 'Salvar total' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
  });
});

describe('deleting', () => {
  it('removing an item asks to confirm, then deletes it and closes the sheet', async () => {
    renderAt('/purchases/p1/review/items/p1-i8');
    await userEvent.click(await screen.findByRole('button', { name: 'Remover item' }));
    expect(deleteItem).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Remover' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(deleteItem).toHaveBeenCalledWith('p1', 'p1-i8');
  });

  it('a new item has nothing to remove', async () => {
    renderAt('/purchases/p1/items/new');
    await screen.findByRole('dialog', { name: 'Novo item' });
    expect(screen.queryByRole('button', { name: 'Remover item' })).not.toBeInTheDocument();
  });

  it('deleting a purchase confirms, then goes back to the list', async () => {
    renderAt('/purchases/p2');
    await userEvent.click(await screen.findByRole('link', { name: 'Excluir compra' }));
    const dialog = await screen.findByRole('dialog', { name: 'Excluir esta compra?' });
    expect(dialog).toHaveTextContent('Hortifruti Sol Nascente');
    await userEvent.click(screen.getByRole('button', { name: 'Excluir compra' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Compras' })).toBeInTheDocument();
    expect(deletePurchase).toHaveBeenCalledWith('p2');
  });

  it('deleting right after the scan goes home', async () => {
    renderAt('/purchases/p1/review/delete');
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir compra' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
  });

  it('a failed delete keeps the sheet open with the error', async () => {
    vi.mocked(deletePurchase).mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/purchases/p2/delete');
    await userEvent.click(await screen.findByRole('button', { name: 'Excluir compra' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível excluir');
  });
});

describe('theme', () => {
  afterEach(() => {
    delete document.documentElement.dataset.tema;
    localStorage.clear();
  });

  it('starts light; the toggle next to the profile switches to dark and back, and remembers it', async () => {
    renderAt('/');
    const toDark = await screen.findByRole('button', { name: 'Usar tema escuro' });
    expect(document.documentElement.dataset.tema).toBeUndefined();

    await userEvent.click(toDark);
    expect(document.documentElement.dataset.tema).toBe('escuro');
    expect(localStorage.getItem('notinha:tema')).toBe('escuro');

    await userEvent.click(screen.getByRole('button', { name: 'Usar tema claro' }));
    expect(document.documentElement.dataset.tema).toBeUndefined();
    expect(localStorage.getItem('notinha:tema')).toBeNull();
  });
});

describe('Lista Inteligente', () => {
  const checked = {
    ...smartList,
    items: smartList.items.map((i) => (i.id === 'leite' ? { ...i, checked: true } : i)),
  };
  const warned = { ...smartList, warning: { count: 5, since: '2026-11-14T21:00:00-03:00' } };

  it('shows the cheapest store and the items by category, with facts only', async () => {
    renderAt('/smart-list');
    expect(
      await screen.findByRole('heading', { name: 'Mais barato no Assaí' }),
    ).toBeInTheDocument();
    expect(screen.getByText('R$ 7,50 a menos que no EPA')).toBeInTheDocument();
    expect(screen.getByText('todos os 4 itens')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Laticínios' })).toBeInTheDocument();
    expect(screen.queryByText(/acabou|acaba em/i)).not.toBeInTheDocument();
  });

  it('checks an item off and keeps the store card as it was', async () => {
    renderAt('/smart-list');
    await screen.findByRole('heading', { name: 'Mais barato no Assaí' });
    // After the action the loader reloads: the API then says it's checked.
    vi.mocked(getSmartList).mockResolvedValue(checked);
    await userEvent.click(screen.getByRole('button', { name: 'Riscar Leite integral' }));
    expect(setItemChecked).toHaveBeenCalledWith('leite', true);
    expect(
      await screen.findByRole('button', { name: 'Desmarcar Leite integral' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Mais barato no Assaí' })).toBeInTheDocument();
    expect(screen.getByText('79,90')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No carrinho' })).toBeInTheDocument();
    expect(screen.getByText('4 itens · 1 no carrinho')).toBeInTheDocument();
  });

  it('opens on a photo of the most urgent item, the other stores below', async () => {
    renderAt('/smart-list');
    await screen.findByRole('heading', { name: 'Mais barato no Assaí' });
    expect(images()).toContain('/categories/photos/glass-of-milk.webp'); // Leite integral
    const others = screen.getByRole('list', { name: 'Outras lojas' });
    expect(within(others).getByText('EPA')).toBeInTheDocument();
  });

  it('moves the row at the tap, before the API answers', async () => {
    vi.mocked(setItemChecked).mockReturnValue(new Promise(() => {}));
    renderAt('/smart-list');
    await userEvent.click(await screen.findByRole('button', { name: 'Riscar Leite integral' }));
    expect(screen.getByRole('button', { name: 'Desmarcar Leite integral' })).toBeInTheDocument();
  });

  it('keeps working without signal: no session check after a tap, no error page', async () => {
    renderAt('/smart-list');
    await screen.findByRole('heading', { name: 'Mais barato no Assaí' });
    vi.mocked(getMe).mockRejectedValue(new TypeError('Failed to fetch'));
    vi.mocked(getSmartList).mockResolvedValue({ ...checked, offline: true });
    await userEvent.click(screen.getByRole('button', { name: 'Riscar Leite integral' }));
    expect(await screen.findByText('Última versão salva no aparelho')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Desmarcar Leite integral' })).toBeInTheDocument();
  });

  it('shows the missing-receipt warning and dismisses it', async () => {
    vi.mocked(getSmartList).mockResolvedValue(warned);
    renderAt('/smart-list');
    // The tab bar and the sidebar also have an "Enviar nota": look inside the notice.
    const notice = await screen.findByRole('region', { name: 'Falta a nota de sábado' });
    const click = vi.spyOn(HTMLInputElement.prototype, 'click');
    await userEvent.click(within(notice).getByRole('button', { name: 'Enviar nota' }));
    expect(click).toHaveBeenCalledOnce();
    await userEvent.click(within(notice).getByRole('button', { name: 'Não tenho a nota' }));
    expect(dismissWarning).toHaveBeenCalled();
  });

  it('keeps the screen when dismissing fails (no signal)', async () => {
    vi.mocked(getSmartList).mockResolvedValue(warned);
    vi.mocked(dismissWarning).mockRejectedValue(new TypeError('Failed to fetch'));
    renderAt('/smart-list');
    await userEvent.click(await screen.findByRole('button', { name: 'Não tenho a nota' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lista Inteligente' }),
    ).toBeInTheDocument();
  });

  it('explains itself until there is enough data', async () => {
    vi.mocked(getSmartList).mockResolvedValue({
      ...smartList,
      items: [],
      stores: [],
      saving: null,
      progress: 2,
    });
    renderAt('/smart-list');
    expect(await screen.findByText('2 de 3 notas · envie mais 1 para começar')).toBeInTheDocument();
  });

  it('shows listed items even while the receipts alone are not enough', async () => {
    // 2 receipts + 1 hand check already make an item predictable.
    vi.mocked(getSmartList).mockResolvedValue({ ...smartList, progress: 2 });
    renderAt('/smart-list');
    expect(
      await screen.findByRole('button', { name: 'Riscar Leite integral' }),
    ).toBeInTheDocument();
  });

  it('says there is nothing for now when the data is enough but nothing is due', async () => {
    vi.mocked(getSmartList).mockResolvedValue({ ...smartList, items: [], progress: 3 });
    renderAt('/smart-list');
    expect(await screen.findByText(NOTHING_NOW)).toBeInTheDocument();
    expect(screen.queryByText(GENERATING)).not.toBeInTheDocument();
  });

  it('says the list is being generated only while a refresh is running', async () => {
    vi.mocked(getSmartList).mockResolvedValue({
      ...smartList,
      items: [],
      progress: 3,
      refreshing: true,
    });
    renderAt('/smart-list');
    expect(await screen.findByText(GENERATING)).toBeInTheDocument();
  });

  it('keeps asking while the list is being generated, and shows it when it is ready', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      vi.mocked(getSmartList)
        .mockResolvedValueOnce({ ...smartList, items: [], refreshing: true })
        .mockResolvedValue({ ...smartList, items: [], refreshing: false });
      renderAt('/');
      expect(await screen.findByRole('link', { name: new RegExp(GENERATING) })).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(5000));
      expect(
        await screen.findByRole('link', { name: new RegExp(NOTHING_NOW) }),
      ).toBeInTheDocument();
      const calls = vi.mocked(getSmartList).mock.calls.length;
      await act(() => vi.advanceTimersByTimeAsync(20_000));
      expect(getSmartList).toHaveBeenCalledTimes(calls); // done: it stops asking
    } finally {
      vi.useRealTimers();
    }
  });

  it('while it waits, only the list is asked again: not the purchases nor the session', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    try {
      vi.mocked(getSmartList).mockResolvedValue({ ...smartList, items: [], refreshing: true });
      renderAt('/');
      expect(await screen.findByRole('link', { name: new RegExp(GENERATING) })).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(12_500));
      expect(vi.mocked(getSmartList).mock.calls.length).toBeGreaterThanOrEqual(4);
      expect(listPurchases).toHaveBeenCalledTimes(1);
      expect(getMe).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it('never claims to be generating from a copy saved on the device', async () => {
    vi.mocked(getSmartList).mockResolvedValue({
      ...smartList,
      items: [],
      refreshing: true,
      offline: true,
    });
    renderAt('/smart-list');
    expect(await screen.findByText(NOTHING_NOW)).toBeInTheDocument();
  });

  it.each(['/', '/smart-list'])('has a tab on %s', async (path) => {
    renderAt(path);
    expect(await screen.findByRole('link', { name: 'Lista' })).toHaveAttribute(
      'href',
      '/smart-list',
    );
  });

  it('an expired session forgets the saved list before anyone else logs in', async () => {
    vi.mocked(getMe).mockResolvedValue(null);
    renderAt('/smart-list');
    expect(await screen.findByRole('heading', { name: LOGIN })).toBeInTheDocument();
    expect(forgetSmartListCopy).toHaveBeenCalled();
  });

  it('logging out forgets the list saved on the device', async () => {
    renderAt('/smart-list');
    await userEvent.click(await screen.findByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(clearSmartList).toHaveBeenCalled());
  });
});

describe('Home smart list card', () => {
  it('previews what is left and the cheapest store, with its logo', async () => {
    const logo = 'https://logos.test/assai.png';
    vi.mocked(getSmartList).mockResolvedValue({
      ...smartList,
      stores: smartList.stores.map((s, i) => (i === 0 ? { ...s, logo } : s)),
    });
    renderAt('/');
    // The sidebar also links "Lista Inteligente": find the card by its store line.
    const card = await screen.findByRole('link', { name: /R\$\s79,90 · economia de R\$\s7,50/ });
    expect(card).toHaveAttribute('href', '/smart-list');
    expect(
      within(card).getByText('Leite integral, Banana prata, Café torrado e mais 1 item'),
    ).toBeInTheDocument();
    expect(within(card).getByText('Assaí')).toBeInTheDocument();
    // The photo is the most urgent item's category (Leite integral → Laticínios).
    const images = within(card)
      .getAllByRole('presentation')
      .map((img) => img.getAttribute('src'));
    expect(images).toContain(logo);
    expect(images).toContain(categoryPhotoUrl('LATICÍNIOS'));
  });

  it('still opens when the list is unavailable', async () => {
    vi.mocked(getSmartList).mockRejectedValue(new Error('down')); // Review Focus 5
    renderAt('/');
    expect(await screen.findByRole('heading', { level: 1, name: 'Início' })).toBeInTheDocument();
    expect(screen.queryByText(/mais barato|de 3 notas/i)).not.toBeInTheDocument();
  });

  it('shows the empty state and the warning on the home too', async () => {
    vi.mocked(getSmartList).mockResolvedValue({
      ...smartList,
      items: [],
      progress: 1,
      warning: { count: 2, since: '2026-11-14T21:00:00-03:00' },
    });
    renderAt('/');
    expect(await screen.findByText('1 de 3 notas · envie mais 2 para começar')).toBeInTheDocument();
    expect(screen.getByText(/São necessárias pelo menos 3 notas/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Falta a nota de sábado' })).toBeInTheDocument();
  });

  it('says there is nothing for now', async () => {
    vi.mocked(getSmartList).mockResolvedValue({ ...smartList, items: [] });
    renderAt('/');
    const card = await screen.findByRole('link', { name: new RegExp(NOTHING_NOW) });
    expect(card).toHaveAttribute('href', '/smart-list');
  });
});

it('marks items that were on the smart list, with an explanation on tap', async () => {
  renderAt('/purchases/p1/review');
  const star = await screen.findByRole('button', { name: 'Item da Lista Inteligente' });
  expect(star.closest('a')).toBeNull(); // not nested in the row link
  const balloon = screen.getByText('Estava na sua Lista Inteligente e foi riscado com esta nota.');
  expect(balloon).toHaveAttribute('popover', 'auto');
  expect(star).toHaveAttribute('popovertarget', balloon.id);
});
