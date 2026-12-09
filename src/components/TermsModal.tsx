import React, { useEffect, useState } from 'react';
import { Check, FileCheck2, ShieldCheck, X } from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  requireAcceptance?: boolean;
  onAccept?: () => Promise<void> | void;
  acceptedAt?: Date | null;
  userEmail?: string | null;
  postRegisterProvider?: 'google' | 'email' | null;
}

export const TermsModal: React.FC<TermsModalProps> = ({
  isOpen,
  onClose,
  studioThemeId,
  customColors,
  requireAcceptance = false,
  onAccept,
  acceptedAt = null,
  userEmail = null,
  postRegisterProvider = null,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setChecked(false);
    setErrorMsg(null);
  }, [isOpen, requireAcceptance]);

  useEffect(() => {
    if (!isOpen) return;
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !requireAcceptance) {
        onClose();
      }
    };
    window.addEventListener('keydown', onEsc);
    return () => window.removeEventListener('keydown', onEsc);
  }, [isOpen, onClose, requireAcceptance]);

  if (!isOpen) return null;

  const sections = [
    {
      title: '1. Objeto y alcance del servicio',
      text: 'Studios Star es una plataforma digital para redactar, ilustrar, musicalizar y compartir archivos epistolares interactivos multipágina. El acceso y uso del servicio tras el registro de tu cuenta implica la aceptación plena y vinculante de los presentes Términos y Condiciones Oficiales.',
    },
    {
      title: '2. Registro, veracidad y seguridad de la cuenta',
      text: 'Al crear una cuenta mediante Google o correo electrónico, te comprometes a proporcionar datos veraces y mantener la confidencialidad de tus credenciales. La publicación de cartas en la nube y el seguimiento remoto requieren verificación previa de tu dirección de correo electrónico.',
    },
    {
      title: '3. Uso permitido y responsabilidad de contenido',
      text: 'Queda prohibido utilizar Studios Star para enviar contenido ilícito, difamatorio, fraudulento, abusivo o que vulnere derechos de terceros. Eres el único responsable del texto, fotografías, capturas de cámara y videos MP4 que decidas incorporar o compartir.',
    },
    {
      title: '4. Propiedad intelectual del usuario',
      text: 'Conservas íntegros todos los derechos de autor y propiedad sobre las cartas, textos, imágenes y videos que crees o subas a la plataforma. Nos concedes únicamente la licencia técnica indispensable para almacenar, mostrar y sincronizar tus cartas con los destinatarios a quienes envíes el enlace.',
    },
    {
      title: '5. Enlaces compartidos, seguimiento y edición remota',
      text: 'Cada carta publicada en la nube genera un identificador único de acceso. El sistema registra la primera apertura, la última lectura, el conteo de aperturas y las reacciones enviadas por el destinatario. Puedes modificar el contenido o eliminar tus cartas remotas en cualquier momento desde la sección «Mis cartas».',
    },
    {
      title: '6. Música integrada y servicios externos',
      text: 'La inserción de pistas o listas de reproducción de Spotify, YouTube o YouTube Music se realiza mediante reproductores oficiales integrados y está sujeta a la disponibilidad y términos vigentes de cada proveedor externo.',
    },
    {
      title: '7. Privacidad, almacenamiento local e IA INCOGNIT opcional',
      text: 'Los borradores sin publicar se almacenan localmente en tu navegador, mientras que las cartas en la nube permanecen vinculadas exclusivamente a tu cuenta autenticada. INCOGNIT (nuestra IA editorial integrada) y los enlaces opcionales con IAs aliadas (Gemini, Nano Banana, ChatGPT y Meta AI) son opcionales y solo procesan información cuando decides activarlos.',
    },
    {
      title: '8. Vigencia y actualizaciones',
      text: 'Estos Términos y Condiciones Oficiales entran en vigor desde su fecha de publicación (Versión 1.0 · 24 de noviembre de 2026). Ante cambios sustanciales en las condiciones del servicio, se notificará dentro de la aplicación para su revisión.',
    },
  ];

  const handleConfirmAccept = async () => {
    if (!checked || !onAccept) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onAccept();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No pudimos registrar tu aceptación. Intenta nuevamente.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={() => {
        if (!requireAcceptance) onClose();
      }}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Términos y Condiciones Oficiales"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-2xl rounded-2xl border shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
      >
        {/* Header */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="px-6 py-4 border-b flex items-start justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <FileCheck2 className="w-5 h-5 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
            <div>
              <h2 className="font-editorial text-2xl font-semibold leading-tight">
                Términos y Condiciones Oficiales
              </h2>
              <p className="text-[11px] mt-0.5" style={{ color: uiTheme.textMuted }}>
                Versión oficial 1.0 · Vigentes desde el 24 de noviembre de 2026 · Studios Star
              </p>
            </div>
          </div>

          {!requireAcceptance && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar términos y condiciones"
              style={{ color: uiTheme.textMuted }}
              className="p-2 rounded-lg hover:opacity-75 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Post-registration contextual banner */}
        {requireAcceptance && (
          <div
            style={{
              backgroundColor: uiTheme.softControlBg,
              borderColor: uiTheme.border,
            }}
            className="px-6 py-3 border-b text-xs leading-relaxed flex items-start gap-2.5"
          >
            <ShieldCheck className="w-4 h-4 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
            <div>
              <span className="font-semibold">
                {postRegisterProvider === 'email'
                  ? '¡Bienvenido a Studios Star! Tu cuenta fue registrada'
                  : '¡Registro completado con éxito!'}
              </span>
              {userEmail ? ` (${userEmail}). ` : '. '}
              {postRegisterProvider === 'email'
                ? 'Antes de continuar, lee y acepta los Términos y Condiciones oficiales. Recuerda también confirmar el enlace que enviamos a tu correo electrónico para publicar cartas en la nube.'
                : 'Para activar tu cuenta y comenzar a publicar cartas en la nube, revisa y acepta los Términos y Condiciones oficiales.'}
            </div>
          </div>
        )}

        {/* Clauses */}
        <div className="p-6 overflow-y-auto studio-scroll space-y-5">
          {sections.map((sec) => (
            <section key={sec.title} className="space-y-1.5">
              <h3 className="text-sm font-semibold">{sec.title}</h3>
              <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {sec.text}
              </p>
            </section>
          ))}
        </div>

        {/* Footer: Acceptance Mode vs View Mode */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="px-6 py-4 border-t space-y-3"
        >
          {errorMsg && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-600">
              {errorMsg}
            </div>
          )}

          {requireAcceptance ? (
            <>
              <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(e) => setChecked(e.target.checked)}
                  style={{ accentColor: uiTheme.accent }}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer"
                />
                <span className="leading-relaxed">
                  He leído y acepto los{' '}
                  <strong className="font-semibold">
                    Términos y Condiciones Oficiales (v1.0)
                  </strong>{' '}
                  de Studios Star para el uso de mi cuenta.
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  style={{ color: uiTheme.textMuted }}
                  className="px-3 py-2 text-xs font-medium hover:underline cursor-pointer"
                >
                  Revisar más tarde
                </button>
                <button
                  type="button"
                  disabled={!checked || submitting}
                  onClick={handleConfirmAccept}
                  style={{ backgroundColor: uiTheme.accent }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    {submitting ? 'Registrando aceptación...' : 'Aceptar Términos y Condiciones'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                {acceptedAt
                  ? `Aceptados en tu cuenta el ${acceptedAt.toLocaleDateString('es-ES', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}.`
                  : 'Documento oficial vigente de Studios Star.'}
              </span>
              <button
                type="button"
                onClick={onClose}
                style={{ backgroundColor: uiTheme.accent }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 shrink-0"
              >
                Entendido
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
