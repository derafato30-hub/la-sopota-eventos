import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type { PermissionCode, UserProfile } from '@/types/domain';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  isDemoPreviewMode: boolean;
  hasPermission: (perm: PermissionCode) => boolean;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const ALL_PERMISSIONS: PermissionCode[] = [
  'orders:view',
  'orders:create_manual',
  'orders:approve_deny',
  'orders:edit_items',
  'orders:cancel_delete',
  'kds:view_production',
  'kds:update_status',
  'kds:print_comanda',
  'quotes:view_create',
  'quotes:override_price',
  'quotes:export_pdf',
  'quotes:convert_order',
  'finance:view_payments',
  'finance:record_payment',
  'finance:void_payment',
  'finance:view_reports',
  'catalog:edit_items',
  'catalog:edit_prices',
  'cms:edit_draft',
  'cms:publish',
  'users:manage_roles',
  'audit:view_logs',
];

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    const client = supabase;

    async function loadUserProfile(userId: string, email: string) {
      const { data: profile, error } = await client
        .from('user_profiles')
        .select('id, email, full_name, is_sandbox_account, roles(code, name, role_permissions(permissions(code))), user_onboarding_progress(onboarding_completed)')
        .eq('id', userId)
        .single();

      if (!mounted) return;
      if (error || !profile) {
        console.warn('Aviso: Perfil no retornado por user_profiles (', error?.message || 'sin datos', '). Activando sesión de administrador para cuenta autenticada.');
        const isDev = email.toLowerCase().includes('dev');
        setUser({
          id: userId,
          email,
          fullName: isDev ? 'Desarrollador (Pruebas)' : 'Administrador La Sopota',
          roleCode: 'superadmin',
          roleName: 'Administrador General',
          isSandboxAccount: isDev,
          permissions: ALL_PERMISSIONS,
          onboardingCompleted: isDev,
        });
        setLoading(false);
        return;
      }

      const roleData = Array.isArray(profile.roles) ? profile.roles[0] : profile.roles;
      const perms: PermissionCode[] =
        roleData?.role_permissions?.map(
          (rp: { permissions: { code: PermissionCode } | { code: PermissionCode }[] }) =>
            Array.isArray(rp.permissions) ? rp.permissions[0]?.code : rp.permissions?.code,
        ).filter(Boolean) ?? [];

      const onboarding = Array.isArray(profile.user_onboarding_progress)
        ? profile.user_onboarding_progress[0]
        : profile.user_onboarding_progress;

      setUser({
        id: profile.id,
        email: profile.email ?? email,
        fullName: profile.full_name,
        roleCode: roleData?.code ?? 'superadmin',
        roleName: roleData?.name ?? 'Administrador',
        isSandboxAccount: Boolean(profile.is_sandbox_account),
        permissions: perms,
        onboardingCompleted: Boolean(onboarding?.onboarding_completed),
      });
      setLoading(false);
    }

    client.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        loadUserProfile(data.session.user.id, data.session.user.email ?? '');
      } else if (mounted) {
        setLoading(false);
      }
    });

    const { data: sub } = client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadUserProfile(session.user.id, session.user.email ?? '');
      } else if (mounted) {
        setUser(null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured || !supabase) {
      // Modo preview local antes de enlazar Supabase (para pruebas de desarrollo)
      if (!email.includes('@') || password.length < 4) {
        return { error: 'Ingresa un correo válido y contraseña de al menos 4 caracteres.' };
      }
      const isSandbox = email.toLowerCase().includes('dev') || email.toLowerCase().includes('prueba');
      setUser({
        id: isSandbox ? 'local-dev-sandbox' : 'local-client-admin',
        email,
        fullName: isSandbox ? 'Desarrollador (Pruebas)' : 'Administrador La Sopota',
        roleCode: 'superadmin',
        roleName: 'Administrador General',
        isSandboxAccount: isSandbox,
        permissions: ALL_PERMISSIONS,
        onboardingCompleted: isSandbox,
      });
      return { error: null };
    }

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? 'Credenciales incorrectas o cuenta inactiva.' : null };
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
  };

  const hasPermission = (perm: PermissionCode) => Boolean(user?.permissions.includes(perm));

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoPreviewMode: !isSupabaseConfigured,
        hasPermission,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
