import { useState, type FormEvent } from 'react';
import { Lock, ShieldCheck, AlertCircle, Mail, KeyRound } from 'lucide-react';
import { useAuth } from './AuthContext';
import { GlassInput } from '@/lib/components/GlassInput';

export function OpsLoginPage() {
  const { signIn, isDemoPreviewMode } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    const res = await signIn(email.trim(), password);
    if (res.error) setError(res.error);
    setSubmitting(false);
  };

  return (
    <div className="min-h-screen bg-[#141311] text-[#F7F5F0] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Resplandor ambiental de fondo */}
      <div className="absolute top-1/4 -left-20 w-80 h-80 bg-[#D4AF37]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-80 h-80 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#1E1C19]/80 backdrop-blur-2xl p-8 shadow-2xl shadow-black/50 relative z-10">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-12 h-12 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center mb-4 backdrop-blur-md">
            <Lock className="w-6 h-6 text-[#D4AF37]" />
          </div>
          <span className="text-xs uppercase tracking-[0.25em] text-[#D4AF37] font-semibold">
            Sistema Reservado
          </span>
          <h1 className="font-serif text-2xl font-semibold mt-1">La Sopota Ops</h1>
          <p className="text-sm text-[#A69F92] mt-1">
            Acceso exclusivo para administración y operaciones.
          </p>
        </div>

        {isDemoPreviewMode && (
          <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex gap-2">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
            <span>
              <strong>Modo Preview Local:</strong> Supabase aún no está enlazado en <code>.env</code>. Usa{' '}
              <code>dev@lasopotaeventos.com</code> o <code>admin@lasopotaeventos.com</code>.
            </span>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <GlassInput
            label="Correo autorizado"
            type="email"
            required
            autoComplete="username"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            icon={<Mail className="w-4 h-4" />}
          />

          <GlassInput
            label="Contraseña"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            icon={<KeyRound className="w-4 h-4" />}
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#D4AF37] hover:bg-[#E7C967] disabled:opacity-60 text-[#141311] font-semibold py-3.5 text-sm transition cursor-pointer shadow-lg shadow-[#D4AF37]/15 mt-2"
          >
            {submitting ? 'Verificando acceso...' : 'Ingresar al Panel Privado'}
          </button>
        </form>
      </div>
    </div>
  );
}
