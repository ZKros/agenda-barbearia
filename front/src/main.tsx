import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createHashRouter, Navigate, RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { ApiError } from '@/api';
import { AuthProvider, RequireAdmin, RequireAuth } from '@/auth/auth';
import { AdminLayout } from '@/components/layouts/admin-layout';
import { PublicLayout } from '@/components/layouts/public-layout';
import { AgendarPage } from '@/pages/publico/agendar';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // Não insiste em erros do cliente (validação, sessão expirada, não encontrado).
      retry: (count, error) => !(error instanceof ApiError && error.status > 0 && error.status < 500) && count < 2,
    },
  },
});

// HashRouter: as rotas funcionam no GitHub Pages sem configuração de servidor.
const router = createHashRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <AgendarPage /> },
      { path: 'agendamento/:codigo', lazy: () => import('@/pages/publico/agendamento').then((m) => ({ Component: m.AgendamentoPage })) },
    ],
  },
  { path: 'admin/login', lazy: () => import('@/pages/admin/login').then((m) => ({ Component: m.LoginPage })) },
  {
    path: 'admin',
    element: <RequireAuth />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          // Cada tela é carregada só quando acessada (code splitting por rota).
          { index: true, lazy: () => import('@/pages/admin/agenda').then((m) => ({ Component: m.AgendaPage })) },
          { path: 'bloqueios', lazy: () => import('@/pages/admin/bloqueios').then((m) => ({ Component: m.BloqueiosPage })) },
          {
            element: <RequireAdmin />,
            children: [
              { path: 'servicos', lazy: () => import('@/pages/admin/servicos').then((m) => ({ Component: m.ServicosPage })) },
              { path: 'profissionais', lazy: () => import('@/pages/admin/profissionais').then((m) => ({ Component: m.ProfissionaisPage })) },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
      <Toaster richColors position="top-center" />
    </QueryClientProvider>
  </StrictMode>,
);
