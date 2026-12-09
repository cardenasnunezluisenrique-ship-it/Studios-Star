import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  linkWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  unlink,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  CheckCircle2,
  FileCheck2,
  Link2,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Unlink,
  X,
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

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  hasAcceptedTerms?: boolean;
  onAfterRegister?: (registeredUser: User, provider: 'google' | 'email') => void;
  onOpenTerms?: () => void;
  onAccountUpdated?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  user,
  studioThemeId,
  customColors,
  hasAcceptedTerms = false,
  onAfterRegister,
  onOpenTerms,
  onAccountUpdated,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const mapAuthError = (err: unknown): string => {
    const code = (err as { code?: string })?.code ?? '';
    switch (code) {
      case 'auth/popup-closed-by-user':
      case 'auth/cancelled-popup-request':
        return 'Cerraste la ventana antes de completar el acceso.';
      case 'auth/account-exists-with-different-credential':
        return 'Ese correo ya existe con otro método. Inicia sesión con tu cuenta actual.';
      case 'auth/credential-already-in-use':
        return 'Esa cuenta externa ya está vinculada a otro usuario de Studios Star.';
      case 'auth/provider-already-linked':
        return 'Ese proveedor ya está vinculado a tu cuenta.';
      case 'auth/requires-recent-login':
        return 'Por seguridad, vuelve a iniciar sesión antes de modificar este vínculo.';
      case 'auth/operation-not-allowed':
        return 'El acceso con correo y contraseña aún no está habilitado en Firebase Console. Puedes entrar con Google.';
      case 'auth/unauthorized-domain':
        return 'Este dominio aún no está autorizado en Firebase Console (Authentication > Settings > Authorized domains).';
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
        return err instanceof Error ? err.message : 'No se pudo completar la operación.';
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
      onClose();
      if (needsTerms) {
        onAfterRegister?.(cred.user, 'google');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await linkWithPopup(auth.currentUser, googleProvider);
      await reload(auth.currentUser);
      if (auth.currentUser.emailVerified) {
        await upsertUserProfile(auth.currentUser);
      }
      onAccountUpdated?.();
      setInfoMsg('¡Cuenta Google vinculada correctamente!');
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (!auth.currentUser) return;
    if ((auth.currentUser.providerData?.length ?? 0) <= 1) {
      setErrorMsg('Mantén al menos un método de acceso activo en tu cuenta.');
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);
    try {
      await unlink(auth.currentUser, 'google.com');
      await reload(auth.currentUser);
      onAccountUpdated?.();
      setInfoMsg('Cuenta Google desvinculada.');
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
        onClose();
        onAfterRegister?.(cred.user, 'email');
        return;
      }

      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      if (cred.user.emailVerified) {
        const needsTerms = await checkNeedsTerms(cred.user);
        await upsertUserProfile(cred.user);
        onClose();
        if (needsTerms) {
          onAfterRegister?.(cred.user, 'email');
        }
      } else {
        setInfoMsg(
          'Tu sesión está abierta, pero necesitas confirmar tu correo electrónico para publicar cartas remotas.'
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
        setInfoMsg('¡Correo verificado correctamente!');
        onClose();
        if (needsTerms) {
          onAfterRegister?.(auth.currentUser, 'email');
        }
      } else {
        setErrorMsg('Aún aparece pendiente de verificación. Abre el enlace de tu correo e inténtalo de nuevo.');
      }
    } catch (err) {
      setErrorMsg(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setInfoMsg(null);
    setErrorMsg(null);
  };

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-md rounded-2xl border p-6 shadow-xl space-y-5"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="font-editorial text-2xl font-semibold">
              {user ? 'Tu cuenta de Studios Star' : 'Iniciar sesión'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              {user
                ? 'Administra tus cartas en la nube y vincula tu cuenta Google.'
                : 'Entra con Google o tu correo para seguir tus cartas y modificarlas desde cualquier lugar.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de cuenta"
            style={{ color: uiTheme.textMuted }}
            className="rounded-lg p-1.5 hover:opacity-75 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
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

        {user ? (
          <div className="space-y-4">
            <div
              style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
              className="rounded-xl border p-4 flex items-center gap-3"
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Usuario'}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-full object-cover shrink-0"
                />
              ) : (
                <div
                  style={{ backgroundColor: uiTheme.accent }}
                  className="w-11 h-11 rounded-full flex items-center justify-center text-white font-semibold shrink-0"
                >
                  {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold truncate">
                  {user.displayName || 'Usuario de Studios Star'}
                </p>
                <p className="text-xs truncate" style={{ color: uiTheme.textMuted }}>
                  {user.email}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium">
                  <CheckCircle2
                    className="w-3.5 h-3.5"
                    style={{ color: user.emailVerified ? '#16a34a' : uiTheme.accent }}
                  />
                  <span>
                    {user.emailVerified
                      ? 'Correo verificado · Seguimiento remoto activo'
                      : 'Pendiente de verificar correo electrónico'}
                  </span>
                </p>
              </div>
            </div>

            {!user.emailVerified && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleResendVerification}
                  style={{ backgroundColor: uiTheme.softControlBg }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Reenviar verificación</span>
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleCheckVerified}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Ya verifiqué</span>
                </button>
              </div>
            )}

            {(() => {
              const providers = user.providerData ?? [];
              const googleInfo = providers.find((p) => p.providerId === 'google.com');
              const passwordInfo = providers.find((p) => p.providerId === 'password');
              const canUnlink = providers.length > 1;

              return (
                <div
                  style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                  className="rounded-xl border p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                      <Link2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                      <span>Cuentas vinculadas</span>
                    </span>
                    <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                      {providers.length} {providers.length === 1 ? 'método' : 'métodos'}
                    </span>
                  </div>

                  {/* Google row */}
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#EA4335"
                          d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-2H12z"
                        />
                      </svg>
                      <span className="truncate">
                        Google{googleInfo?.email ? ` · ${googleInfo.email}` : ''}
                      </span>
                    </div>
                    {googleInfo ? (
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-medium text-emerald-600">Vinculada</span>
                        {canUnlink && (
                          <button
                            type="button"
                            disabled={loading}
                            onClick={() => void handleUnlinkGoogle()}
                            style={{ color: uiTheme.textMuted }}
                            className="inline-flex items-center gap-1 text-[11px] hover:text-red-600 cursor-pointer"
                            title="Desvincular Google"
                          >
                            <Unlink className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleLinkGoogle()}
                        style={{ color: uiTheme.accent }}
                        className="text-[11px] font-semibold hover:underline cursor-pointer shrink-0"
                      >
                        Vincular
                      </button>
                    )}
                  </div>

                  {passwordInfo && (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.textMuted }} />
                        <span className="truncate">Correo y contraseña</span>
                      </div>
                      <span className="text-[11px] font-medium text-emerald-600 shrink-0">
                        Activo
                      </span>
                    </div>
                  )}
                </div>
              );
            })()}

            {onOpenTerms && (
              <div
                style={{ backgroundColor: uiTheme.cardBg, borderColor: uiTheme.border }}
                className="rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2 text-xs">
                  <FileCheck2
                    className="w-4 h-4 shrink-0"
                    style={{ color: hasAcceptedTerms ? '#16a34a' : uiTheme.accent }}
                  />
                  <span style={{ color: uiTheme.textMuted }}>
                    {hasAcceptedTerms
                      ? 'Términos oficiales v1.0 aceptados'
                      : 'Términos oficiales v1.0 pendientes'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenTerms();
                  }}
                  style={{ color: uiTheme.accent }}
                  className="text-xs font-semibold hover:underline cursor-pointer shrink-0"
                >
                  {hasAcceptedTerms ? 'Ver T y C' : 'Aceptar'}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSignOut}
              style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border text-xs font-medium hover:opacity-80 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Cerrar sesión</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="space-y-2.5">
              {/* Google Sign-In Button */}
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
                  <label htmlFor="auth-name" className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Tu nombre
                  </label>
                  <input
                    id="auth-name"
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
                <label htmlFor="auth-email" className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Correo electrónico
                </label>
                <input
                  id="auth-email"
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
                  <label htmlFor="auth-password" className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                    Contraseña
                  </label>
                  <input
                    id="auth-password"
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

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1" style={{ color: uiTheme.textMuted }}>
              {mode === 'login' ? (
                <>
                  <button type="button" onClick={() => setMode('register')} className="hover:underline cursor-pointer">
                    Crear cuenta nueva
                  </button>
                  <button type="button" onClick={() => setMode('reset')} className="hover:underline cursor-pointer">
                    Olvidé mi contraseña
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => setMode('login')} className="hover:underline cursor-pointer">
                  Volver a iniciar sesión
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
