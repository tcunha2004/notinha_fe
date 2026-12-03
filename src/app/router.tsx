import { Outlet, redirect, ScrollRestoration, type RouteObject } from 'react-router';
import { Categories } from '../pages/Categories';
import { DeletePurchaseSheet } from '../pages/DeletePurchaseSheet';
import { EditItemSheet } from '../pages/EditItemSheet';
import { ErrorPage } from '../pages/ErrorPage';
import { Home } from '../pages/Home';
import { Login } from '../pages/Login';
import { Privacy } from '../pages/Privacy';
import { Processing } from '../pages/Processing';
import { Products } from '../pages/Products';
import { ProductSheet } from '../pages/ProductSheet';
import { PurchaseDetail } from '../pages/PurchaseDetail';
import { Purchases } from '../pages/Purchases';
import { Review } from '../pages/Review';
import { Scan } from '../pages/Scan';
import { Terms } from '../pages/Terms';
import { SmartList } from '../pages/SmartList';
import { TotalSheet } from '../pages/TotalSheet';
import { ReceiptPicker } from '../components/domain/ReceiptPicker';
import { AppShell } from './AppShell';
import {
  deletePurchaseAction,
  homeLoader,
  itemAction,
  loginLoader,
  logoutAction,
  purchaseLoader,
  purchasesLoader,
  requireUser,
  smartListAction,
  smartListLoader,
  totalAction,
} from './loaders';

const editItemRoute: RouteObject = {
  path: 'items/:itemId',
  action: itemAction,
  element: <EditItemSheet />,
};
const totalRoute: RouteObject = { path: 'total', action: totalAction, element: <TotalSheet /> };
const deleteRoute: RouteObject = {
  path: 'delete',
  action: deletePurchaseAction,
  element: <DeletePurchaseSheet />,
};
// Sheets that open over both the detail and the review screen.
const sheetRoutes = [editItemRoute, totalRoute, deleteRoute];

export const routes: RouteObject[] = [
  {
    element: (
      // Inside the router (it navigates), around every screen (any of them can send a receipt).
      <ReceiptPicker>
        <Outlet />
        <ScrollRestoration />
      </ReceiptPicker>
    ),
    errorElement: <ErrorPage />,
    HydrateFallback: () => null,
    children: [
      { path: 'login', loader: loginLoader, element: <Login /> },
      // Public, no session check: Google's consent screen links here.
      { path: 'privacidade', element: <Privacy /> },
      { path: 'termos', element: <Terms /> },
      { path: 'logout', loader: () => redirect('/'), action: logoutAction },
      {
        id: 'auth',
        loader: requireUser,
        // The list is used without signal: neither its taps nor its screen re-check the session
        // (that request would fail and replace the screen with the error page).
        shouldRevalidate: ({ formAction, nextUrl, defaultShouldRevalidate }) =>
          formAction !== '/smart-list' &&
          nextUrl.pathname !== '/smart-list' &&
          defaultShouldRevalidate,
        children: [
          {
            id: 'shell',
            element: <AppShell />,
            // All the tabs read the purchases from here: a tab change doesn't fetch them again.
            // Mutations (any action) and leaving the shell (scan -> review) do refresh them. The list's
            // taps never touch purchases, and offline they would wipe what is on screen.
            loader: purchasesLoader,
            // A changed `?search` alone (Categorias keeps its filter in the URL) is not a reason either.
            shouldRevalidate: ({
              currentUrl,
              nextUrl,
              formMethod,
              formAction,
              defaultShouldRevalidate,
            }) =>
              formAction !== '/smart-list' &&
              (Boolean(formMethod) || currentUrl.pathname === nextUrl.pathname) &&
              defaultShouldRevalidate,
            children: [
              { index: true, loader: homeLoader, element: <Home /> },
              { path: 'purchases', element: <Purchases /> },
              { path: 'categories', element: <Categories /> },
              {
                path: 'smart-list',
                id: 'smart-list',
                loader: smartListLoader,
                action: smartListAction,
                element: <SmartList />,
              },
              {
                path: 'products',
                element: <Products />,
                children: [{ path: ':productKey', element: <ProductSheet /> }],
              },
              {
                path: 'purchases/:id',
                id: 'purchase',
                loader: purchaseLoader,
                children: [
                  {
                    element: <PurchaseDetail />,
                    children: [{ index: true, element: null }, ...sheetRoutes],
                  },
                  { path: 'review', element: <Review />, children: sheetRoutes },
                ],
              },
            ],
          },
          { path: 'scan', element: <Scan /> },
          { path: 'scan/processing', element: <Processing /> },
        ],
      },
    ],
  },
];
