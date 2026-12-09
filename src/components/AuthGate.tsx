import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  FileCheck2,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { auth, googleProvider } from '../firebase';
import { CustomStudioColors, StudioThemeId } from '../types/letter';
import {
  getLocalTermsAcceptance,
  getUserProfile,
  OFFICIAL_TERMS_VERSION,
  upsertUserProfile,
} from '../utils/cloudLetters';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGateProps {
  user: User | null;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onAfterRegister?: (registeredUser: User, provider: 'google' | 'email') => void;
  onOpenTerms: () => void;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  user,
  studioThemeId,
  customColors,
  onAfterRegister,
  onOpenTerms,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Cerraste la ventana antes de completar el acceso.';
      case 'auth/account-exists-with-different-credential':
        return 'Ese correo ya está registrado con otro método (por ejemplo Google o correo/contraseña). Inicia sesión con ese método.';
      case 'auth/operation-not-allowed':
        return 'El acceso con correo y contraseña aún no está habilitado en Firebase Console. Puedes entrar al instante con Google.';
      case 'auth/unauthorized-domain':
        return typeof window !== 'undefined' &&
          window.location.hostname === 'appassets.androidplatform.net'
          ? 'Para usar Google dentro del APK local, agrega appassets.androidplatform.net a Dominios autorizados en Firebase o inicia sesión con correo y contraseña.'
          : 'Este dominio aún no está autorizado en Firebase Console (Authentication > Settings > Authorized domains).';
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
        return 'El correo o la contraseña no coinciden. Verifica tus datos.';
      case 'auth/email-already-in-use':
        return 'Ya existe una cuenta registrada con ese correo electrónico.';
      case 'auth/weak-password':
        return 'Usa una contraseña de al menos 6 caracteres.';
      case 'auth/invalid-email':
        return 'Escribe un correo electrónico válido.';
      default:
        return err instanceof Error ? err.message : 'No se pudo completar el inicio de sesión.';
    }
  };

  const checkNeedsTerms = async (targetUser: User): Promise<boolean> => {
    if (getLocalTermsAcceptance(targetUser.uid, OFFICIAL_TERMS_VERSION)) {
      return false;
    }
    if (!targetUser.emailVerified) {
      return true;
    }
    try {
      const profile = await getUserProfile(targetUser.uid);
      return profile?.acceptedTermsVersion !== OFFICIAL_TERMS_VERSION;
    } catch {
      return true;
    }
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const needsTerms = await checkNeedsTerms(cred.user);
      await upsertUserProfile(cred.user);
      if (needsTerms) {
        onAfterRegister?.(cred.user, 'google');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (mode === 'reset') {
        await sendPasswordResetEmail(auth, email.trim());
        setInfoMsg('Te enviamos un enlace para restablecer tu contraseña.');
        setMode('login');
        return;
      }

      if (mode === 'register') {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim().slice(0, 80) });
        }
        await sendEmailVerification(cred.user);
        setInfoMsg(
          'Cuenta creada. Revisa tu bandeja de entrada y confirma tu correo para entrar al estudio.'
        );
        onAfterRegister?.(cred.user, 'email');
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        const needsTerms = await checkNeedsTerms(cred.user);
        await upsertUserProfile(cred.user);
        if (needsTerms) {
          onAfterRegister?.(cred.user, 'email');
        }
      } else {
        setInfoMsg(
          'Tu correo aún está pendiente de verificación. Confirma el enlace que te enviamos y pulsa «Ya verifiqué».'
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await sendEmailVerification(auth.currentUser);
      setInfoMsg('Correo de verificación reenviado. Revisa también tu carpeta de spam.');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleCheckVerified = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      await reload(auth.currentUser);
      if (auth.currentUser.emailVerified) {
        const needsTerms = await checkNeedsTerms(auth.currentUser);
        await upsertUserProfile(auth.currentUser);
        if (needsTerms) {
          onAfterRegister?.(auth.currentUser, 'email');
        }
      } else {
        setErrorMsg(
          'Aún aparece pendiente de verificación. Abre el enlace de tu correo e inténtalo de nuevo.'
        );
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-screen w-full flex flex-col justify-between px-5 py-8 sm:py-12"
    >
      <div className="mx-auto w-full max-w-md my-auto space-y-6">
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src="/assets/aistudio/teamhuman-profile__2__3306441f.jpg"
            alt="Studios Star"
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-full object-cover shadow-md ring-1 ring-black/10"
          />
          <div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight">
              Studios Star
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Edición 5.5 · Planes oficiales COP, permisos nativos y push, ventana Empresas, animación IA y audio clásico.
            </p>
          </div>
        </div>

        <div
          style={{
            backgroundColor: uiTheme.panelBg,
            borderColor: uiTheme.border,
          }}
          className="rounded-2xl border p-6 shadow-xl space-y-5"
        >
          <div className="flex items-start gap-2.5">
            <Lock className="w-4 h-4 mt-1 shrink-0" style={{ color: uiTheme.accent }} />
            <div>
              <h2 className="font-editorial text-xl font-semibold leading-tight">
                {user && !user.emailVerified
                  ? 'Verifica tu correo electrónico'
                  : 'Inicia sesión para entrar al estudio'}
              </h2>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {user && !user.emailVerified
                  ? `Enviamos un enlace de confirmación a ${user.email || 'tu correo'}. Confírmalo para habilitar el acceso.`
                  : 'El acceso al taller, las plantillas, la cámara y la inteligencia artificial requiere una cuenta verificada.'}
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-600 leading-relaxed">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div
              style={{ borderColor: uiTheme.accent, backgroundColor: uiTheme.softControlBg }}
              className="rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed"
            >
              {infoMsg}
            </div>
          )}

          {user && !user.emailVerified ? (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Reenviar enlace</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckVerified}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Ya verifiqué</span>
                </button>
              </div>

              <button
                type="button"
                onClick={handleSignOut}
                style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium hover:opacity-80 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Cambiar de cuenta</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleGoogleSignIn}
                  style={{
                    backgroundColor: uiTheme.cardBg,
                    borderColor: uiTheme.border,
                    color: uiTheme.textPrimary,
                  }}
                  className="w-full flex items-center justify-center gap-2.5 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-opacity hover:opacity-85 disabled:opacity-50 cursor-pointer"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-2H12z"
                    />
                  </svg>
                  <span>Continuar con Google</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs" style={{ color: uiTheme.textMuted }}>
                <span className="h-px flex-1" style={{ backgroundColor: uiTheme.border }} />
                <span>o con tu correo</span>
                <span className="h-px flex-1" style={{ backgroundColor: uiTheme.border }} />
              </div>

              <form onSubmit={handleEmailSubmit} className="space-y-3">
                {mode === 'register' && (
                  <div>
                    <label
                      htmlFor="gate-name"
                      className="block text-xs font-medium mb-1"
                      style={{ color: uiTheme.textMuted }}
                    >
                      Tu nombre
                    </label>
                    <input
                      id="gate-name"
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ej. Mateo"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="gate-email"
                    className="block text-xs font-medium mb-1"
                    style={{ color: uiTheme.textMuted }}
                  >
                    Correo electrónico
                  </label>
                  <input
                    id="gate-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="tucorreo@ejemplo.com"
                    style={inputStyle}
                    className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                  />
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label
                      htmlFor="gate-password"
                      className="block text-xs font-medium mb-1"
                      style={{ color: uiTheme.textMuted }}
                    >
                      Contraseña
                    </label>
                    <input
                      id="gate-password"
                      type="password"
                      required
                      minLength={6}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Mínimo 6 caracteres"
                      style={inputStyle}
                      className="w-full rounded-xl border px-3 py-2 text-sm focus:outline-none"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>
                    {loading
                      ? 'Procesando...'
                      : mode === 'login'
                      ? 'Entrar con correo'
                      : mode === 'register'
                      ? 'Crear cuenta con correo'
                      : 'Enviar enlace de recuperación'}
                  </span>
                </button>
              </form>

              <div
                className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1"
                style={{ color: uiTheme.textMuted }}
              >
                {mode === 'login' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setMode('register')}
                      className="hover:underline cursor-pointer"
                    >
                      Crear cuenta nueva
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('reset')}
                      className="hover:underline cursor-pointer"
                    >
                      Olvidé mi contraseña
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="hover:underline cursor-pointer"
                  >
                    Volver a iniciar sesión
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div
          className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs"
          style={{ color: uiTheme.textMuted }}
        >
          <button
            type="button"
            onClick={onOpenTerms}
            className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
          >
            <FileCheck2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
            <span>Términos y Condiciones</span>
          </button>
          <PWAInstallButton
            studioThemeId={studioThemeId}
            customColors={customColors}
            variant="inline"
          />
          {typeof navigator === 'undefined' || !navigator.userAgent.includes('StudiosStarApp') ? (
            <a
              href="/downloads/StudiosStar.apk"
              download="StudiosStar.apk"
              className="inline-flex items-center gap-1.5 hover:underline cursor-pointer"
            >
              <span>Descargar APK (Android)</span>
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
};
