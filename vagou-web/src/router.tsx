import { Outlet, type RouteObject } from 'react-router';
import type { Session } from './api/session.ts';
import { AppLayout } from './layouts/AppLayout.tsx';
import { CondoLayout, condoLoader } from './layouts/CondoLayout.tsx';
import { PublicLayout } from './layouts/PublicLayout.tsx';
import { AdminPage, adminAction, adminLoader } from './pages/admin/AdminPage.tsx';
import { AppErrorPage } from './pages/AppErrorPage.tsx';
import { ForgotPasswordPage, forgotPasswordAction } from './pages/auth/ForgotPasswordPage.tsx';
import { LoginPage, loginAction, loginLoader } from './pages/auth/LoginPage.tsx';
import { ResetPasswordPage, resetPasswordAction } from './pages/auth/ResetPasswordPage.tsx';
import { CondoHomePage, condoHomeAction, condoHomeLoader } from './pages/condo/CondoHomePage.tsx';
import { HomePage, homeLoader } from './pages/home/HomePage.tsx';
import { FrontDeskPage, frontDeskAction, frontDeskLoader } from './pages/manager/FrontDeskPage.tsx';
import { QrPosterPage, qrPosterLoader } from './pages/manager/QrPosterPage.tsx';
import {
  CondoSettingsPage,
  condoSettingsAction,
  condoSettingsLoader,
} from './pages/manager/CondoSettingsPage.tsx';
import { InvitesPage, invitesAction, invitesLoader } from './pages/manager/InvitesPage.tsx';
import { ResidentsPage, residentsAction, residentsLoader } from './pages/manager/ResidentsPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { ShowcasePage } from './pages/ShowcasePage.tsx';
import { InvitePage, inviteAction } from './pages/signup/InvitePage.tsx';
import { QrSignupPage, qrSignupAction, qrSignupLoader } from './pages/signup/QrSignupPage.tsx';
import { SessionProvider } from './session-context.tsx';

/**
 * Rotas do web (plano 001, seção 3). Recebem a sessão (as `action`s e os `loader`s usam a
 * mesma das telas) e são exportadas sem o roteador para os testes montarem com
 * `createMemoryRouter`.
 */
export function createRoutes({
  session,
  dev = import.meta.env.DEV,
}: {
  session: Session;
  dev?: boolean;
}): RouteObject[] {
  return [
    {
      id: 'root',
      // Ao abrir o app, recupera a sessão pelo cookie uma única vez (W3).
      loader: () => session.ready().then(() => null),
      shouldRevalidate: () => false,
      HydrateFallback: () => null,
      element: (
        <SessionProvider session={session}>
          <Outlet />
        </SessionProvider>
      ),
      children: [
        {
          element: <PublicLayout />,
          errorElement: <AppErrorPage />,
          children: [
            {
              path: '/entrar',
              loader: loginLoader(session),
              action: loginAction(session),
              element: <LoginPage />,
            },
            {
              path: '/esqueci-senha',
              action: forgotPasswordAction(session),
              element: <ForgotPasswordPage />,
            },
            {
              path: '/redefinir-senha',
              action: resetPasswordAction(session),
              element: <ResetPasswordPage mode="reset" />,
            },
            {
              path: '/definir-senha',
              action: resetPasswordAction(session),
              element: <ResetPasswordPage mode="set" />,
            },
            {
              path: '/c/:code',
              loader: qrSignupLoader(session),
              action: qrSignupAction(session),
              element: <QrSignupPage />,
            },
            { path: '/convite', action: inviteAction(session), element: <InvitePage /> },
            ...(dev ? [{ path: '/vitrine', element: <ShowcasePage /> }] : []),
            { path: '*', element: <NotFoundPage /> },
          ],
        },
        {
          // Área com login.
          element: <AppLayout />,
          errorElement: <AppErrorPage />,
          children: [
            { path: '/', loader: homeLoader(session), element: <HomePage /> },
            {
              path: '/admin',
              loader: adminLoader(session),
              action: adminAction(session),
              element: <AdminPage />,
            },
            {
              id: 'condo',
              path: '/condominios/:cid',
              loader: condoLoader(session),
              element: <CondoLayout />,
              errorElement: <AppErrorPage />,
              children: [
                {
                  index: true,
                  loader: condoHomeLoader(session),
                  action: condoHomeAction(session),
                  element: <CondoHomePage />,
                },
                {
                  path: 'moradores',
                  loader: residentsLoader(session),
                  action: residentsAction(session),
                  element: <ResidentsPage />,
                },
                {
                  path: 'convites',
                  loader: invitesLoader(session),
                  action: invitesAction(session),
                  element: <InvitesPage />,
                },
                {
                  path: 'condominio',
                  loader: condoSettingsLoader(session),
                  action: condoSettingsAction(session),
                  element: <CondoSettingsPage />,
                },
                {
                  path: 'portaria',
                  loader: frontDeskLoader(session),
                  action: frontDeskAction(session),
                  element: <FrontDeskPage />,
                },
                { path: 'qr-code', loader: qrPosterLoader(session), element: <QrPosterPage /> },
              ],
            },
          ],
        },
      ],
    },
  ];
}
