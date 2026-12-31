import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { api } from '@/api';
import { tokenStorage } from '@/api/token';
import type { LoginInput, Usuario } from '@/api/types';
import { Spinner } from '@/components/ui/spinner';

interface AuthState {
  usuario: Usuario | null;
  carregando: boolean;
  entrar(input: LoginInput): Promise<void>;
  sair(): void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(() => !!tokenStorage.get());

  // Ao abrir a página com um token salvo, confirma a sessão com o servidor.
  useEffect(() => {
    if (!tokenStorage.get()) return;
    api.auth
      .me()
      .then(setUsuario)
      .catch(() => tokenStorage.clear())
      .finally(() => setCarregando(false));
  }, []);

  const entrar = useCallback(async (input: LoginInput) => {
    const { token, usuario } = await api.auth.login(input);
    tokenStorage.set(token);
    setUsuario(usuario);
  }, []);

  const sair = useCallback(() => {
    tokenStorage.clear();
    setUsuario(null);
    queryClient.clear();
  }, [queryClient]);

  const value = useMemo(() => ({ usuario, carregando, entrar, sair }), [usuario, carregando, entrar, sair]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>');
  return ctx;
}

/** Protege a área da equipe: sem sessão, manda para o login e volta depois. */
export function RequireAuth() {
  const { usuario, carregando } = useAuth();
  const location = useLocation();
  if (carregando) return <Spinner label="Verificando sessão…" />;
  if (!usuario) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

/** Telas só do administrador (serviços e profissionais). */
export function RequireAdmin() {
  const { usuario } = useAuth();
  if (usuario?.papel !== 'ADMIN') return <Navigate to="/admin" replace />;
  return <Outlet />;
}
