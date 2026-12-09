import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bot,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  ExternalLink,
  Film,
  Landmark,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import {
  ENTERPRISE_PLAN_DEFINITION,
  OFFICIAL_DISCORD_INVITE_URL,
  OFFICIAL_NEQUI_DISPLAY,
  OFFICIAL_NEQUI_NUMBER,
  PaidPlanId,
  PlanId,
  SPECIALIZED_FEATURE_PLANS_PREVIEW,
  STUDIO_PLAN_LIST,
  STUDIO_PLANS,
} from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import {
  CustomStudioColors,
  NequiPaymentRecord,
  StudioThemeId,
} from '../types/letter';
import {
  adminUpdateUserPlan,
  requestUserPlanUpgrade,
  submitNequiPaymentProof,
  subscribeUserNequiPayments,
} from '../utils/cloudLetters';

export interface PseSubscriptionSummary {
  planId: PaidPlanId;
  transactionId: string;
  reference: string;
  approvedAt: string;
  expiresAt: string;
  bankName: string;
  amount: number;
}

export interface PsePaymentReturnInfo {
  status?: string | null;
  transactionId?: string | null;
  planId?: string | null;
}

interface PseBankOption {
  financial_institution_code: string;
  financial_institution_name: string;
}

interface PlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  currentPlanId: PlanId;
  requestedPlanId?: PaidPlanId;
  aiVideosUsed: number;
  isAdmin: boolean;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  pseSubscription?: PseSubscriptionSummary | null;
  psePaymentReturn?: PsePaymentReturnInfo | null;
  onClearPsePaymentReturn?: () => void;
  onOpenAuth: () => void;
  onOpenConsultBot?: () => void;
  onOpenEmpresas?: () => void;
  onPlanChanged?: (nextPlan: PlanId, pseSub?: PseSubscriptionSummary | null) => void;
  onPlanRequested?: (targetPlan: PaidPlanId) => void;
}

function isSafeHttpsBankUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host.startsWith('10.') || host.startsWith('192.168.')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export const PlansModal: React.FC<PlansModalProps> = ({
  isOpen,
  onClose,
  user,
  currentPlanId,
  requestedPlanId,
  aiVideosUsed,
  isAdmin,
  studioThemeId,
  customColors,
  pseSubscription = null,
  psePaymentReturn = null,
  onClearPsePaymentReturn,
  onOpenAuth,
  onOpenConsultBot,
  onOpenEmpresas,
  onPlanChanged,
  onPlanRequested,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedSummary, setCopiedSummary] = useState(false);

  const [pseConfigured, setPseConfigured] = useState<boolean | null>(null);
  const [pseBanks, setPseBanks] = useState<PseBankOption[]>([]);
  const [acceptancePermalink, setAcceptancePermalink] = useState<string | null>(null);

  // Inline direct Nequi & optional PSE checkout form state
  const [nequiFormPlan, setNequiFormPlan] = useState<PaidPlanId | null>(null);
  const [nequiPhone, setNequiPhone] = useState<string>('');
  const [nequiReference, setNequiReference] = useState<string>('');
  const [copiedNequi, setCopiedNequi] = useState<boolean>(false);
  const [userNequiPayments, setUserNequiPayments] = useState<NequiPaymentRecord[]>([]);

  const [pseFormPlan, setPseFormPlan] = useState<'pro' | 'elite' | null>(null);
  const [bankCode, setBankCode] = useState<string>('');
  const [userType, setUserType] = useState<'0' | '1'>('0');
  const [legalIdType, setLegalIdType] = useState<'CC' | 'CE' | 'NIT' | 'TI' | 'PP'>('CC');
  const [legalId, setLegalId] = useState<string>('');
  const [fullName, setFullName] = useState<string>(() => user?.displayName || '');

  const [readyPseCheckout, setReadyPseCheckout] = useState<{
    planId: 'pro' | 'elite';
    transactionId: string;
    bankUrl: string | null;
    bankName: string;
    amount: number;
  } | null>(null);
  const [verifyingPayment, setVerifyingPayment] = useState(false);

  const isAndroidApp =
    typeof navigator !== 'undefined' && navigator.userAgent.includes('StudiosStarApp');

  useEffect(() => {
    if (user?.displayName && !fullName) {
      setFullName(user.displayName);
    }
  }, [user?.displayName, fullName]);

  useEffect(() => {
    if (!isOpen || !user || !user.emailVerified) {
      setUserNequiPayments([]);
      return;
    }
    const unsub = subscribeUserNequiPayments(
      user.uid,
      (rows) => setUserNequiPayments(rows),
      () => {}
    );
    return () => unsub();
  }, [isOpen, user, user?.uid, user?.emailVerified]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    Promise.all([
      fetch('/api/payments/pse/status').then((r) => (r.ok ? r.json() : null)),
      fetch('/api/payments/pse/banks').then((r) => (r.ok ? r.json() : null)),
    ])
      .then(
        ([statusData, banksData]: [
          { configured?: boolean } | null,
          { configured?: boolean; banks?: PseBankOption[]; acceptancePermalink?: string | null } | null,
        ]) => {
          if (cancelled) return;
          if (statusData) {
            setPseConfigured(Boolean(statusData.configured));
          }
          if (banksData) {
            const list = Array.isArray(banksData.banks) ? banksData.banks : [];
            setPseBanks(list);
            if (list.length > 0) {
              setBankCode((prev) => prev || list[0].financial_institution_code);
            }
            setAcceptancePermalink(banksData.acceptancePermalink ?? null);
          }
        }
      )
      .catch(() => {
        if (!cancelled) setPseConfigured(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleVerifyPsePayment = useCallback(
    async (explicitTransactionId?: string | null) => {
      if (!user || !user.emailVerified) {
        onClose();
        onOpenAuth();
        return;
      }
      setVerifyingPayment(true);
      setErrorMsg(null);
      try {
        const idToken = await user.getIdToken();
        const resp = await fetch('/api/payments/pse/verify', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            ...(explicitTransactionId ? { transactionId: explicitTransactionId } : {}),
          }),
        });
        const data = (await resp.json()) as {
          verified?: boolean;
          status?: string;
          activePlanId?: PlanId;
          subscription?: PseSubscriptionSummary | null;
          message?: string;
          error?: string;
        };

        if (!resp.ok) {
          setErrorMsg(data.error || 'No se pudo verificar tu transacción PSE.');
          return;
        }

        if (data.verified && data.activePlanId && data.activePlanId !== 'basico') {
          onPlanChanged?.(data.activePlanId, data.subscription ?? null);
          setReadyPseCheckout(null);
          setNequiFormPlan(null);
          setPseFormPlan(null);
          setFeedback(
            data.message ||
              `¡Pago aprobado! Plan ${STUDIO_PLANS[data.activePlanId].name} activado.`
          );
        } else if (data.status === 'DECLINED' || data.status === 'VOIDED' || data.status === 'ERROR') {
          setErrorMsg(
            data.message || 'El pago PSE fue rechazado o cancelado por tu banco. Inténtalo de nuevo.'
          );
        } else {
          setFeedback(
            data.message ||
              'Tu pago PSE aún está pendiente de confirmación bancaria. Espera unos segundos y pulsa verificar de nuevo.'
          );
        }
      } catch {
        setErrorMsg('Error de conexión al consultar tu pago PSE.');
      } finally {
        setVerifyingPayment(false);
      }
    },
    [onClose, onOpenAuth, onPlanChanged, user]
  );

  useEffect(() => {
    if (!isOpen || !psePaymentReturn) return;
    const status = (psePaymentReturn.status || '').toLowerCase();
    const txId = psePaymentReturn.transactionId;

    if (status === 'declined' || status === 'voided' || status === 'error') {
      setErrorMsg('El pago PSE fue cancelado o rechazado por tu banco.');
      onClearPsePaymentReturn?.();
      return;
    }

    if (user && user.emailVerified) {
      void handleVerifyPsePayment(txId).finally(() => {
        onClearPsePaymentReturn?.();
      });
    } else {
      setFeedback('Inicia sesión con tu cuenta verificada para aplicar tu pago PSE.');
      onClearPsePaymentReturn?.();
    }
  }, [handleVerifyPsePayment, isOpen, onClearPsePaymentReturn, psePaymentReturn, user]);

  if (!isOpen) return null;

  const activePlan = STUDIO_PLANS[currentPlanId];
  const limitLabel =
    activePlan.monthlyVideoLimit === null
      ? `${aiVideosUsed} videos creados este mes · Ilimitados`
      : `${aiVideosUsed} / ${activePlan.monthlyVideoLimit} videos este mes`;

  const handleAdminSwitchPlan = async (targetId: PlanId) => {
    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }
    setErrorMsg(null);
    setFeedback(null);
    setBusyPlan(targetId);
    try {
      await adminUpdateUserPlan(user.uid, targetId, false);
      onPlanChanged?.(targetId);
      setFeedback(`Plan actualizado a ${STUDIO_PLANS[targetId].name} en tu cuenta.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo cambiar el plan en este momento.'
      );
    } finally {
      setBusyPlan(null);
    }
  };

  const handleOpenNequiForm = (targetId: PaidPlanId) => {
    setErrorMsg(null);
    setFeedback(null);
    setReadyPseCheckout(null);
    setPseFormPlan(null);
    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }
    setNequiFormPlan(targetId);
  };

  const handleCopyNequiNumber = async () => {
    try {
      await navigator.clipboard.writeText(OFFICIAL_NEQUI_NUMBER);
      setCopiedNequi(true);
      setTimeout(() => setCopiedNequi(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmitNequi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nequiFormPlan) return;
    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }

    setErrorMsg(null);
    setFeedback(null);
    setBusyPlan(nequiFormPlan);
    try {
      const targetPlan = nequiFormPlan;
      const cleanPhone = nequiPhone;
      const cleanReference = nequiReference;
      const paymentId = await submitNequiPaymentProof(user, targetPlan, cleanPhone, cleanReference);
      onPlanRequested?.(targetPlan);

      // Ask Bot Autopilot to validate Nequi proof automatically if enabled
      let botActivated = false;
      let botMessage: string | null = null;
      try {
        const idToken = await user.getIdToken();
        const botResp = await fetch('/api/bot/evaluate-nequi', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            paymentId,
            planId: targetPlan,
            senderPhone: cleanPhone,
            referenceCode: cleanReference,
          }),
        });
        if (botResp.ok) {
          const botData = (await botResp.json()) as {
            autoApproved?: boolean;
            activePlanId?: PlanId;
            subscription?: PseSubscriptionSummary | null;
            message?: string;
          };
          if (botData.message) {
            botMessage = botData.message;
          }
          if (botData.autoApproved && botData.activePlanId && botData.activePlanId !== 'basico') {
            botActivated = true;
            onPlanChanged?.(botData.activePlanId, botData.subscription ?? null);
          }
        }
      } catch {
        // Fallback smoothly to manual review queue if server check fails
      }

      if (botActivated) {
        setFeedback(
          botMessage ||
            `¡Bot Autopilot verificó tu comprobante y activó ${STUDIO_PLANS[targetPlan].name} al instante!`
        );
      } else {
        setFeedback(
          botMessage ||
            `Comprobante Nequi enviado para ${STUDIO_PLANS[targetPlan].name}. El administrador validará la transferencia a ${OFFICIAL_NEQUI_DISPLAY} y activará tu plan.`
        );
      }
      setNequiFormPlan(null);
      setNequiReference('');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo registrar tu comprobante de Nequi.'
      );
    } finally {
      setBusyPlan(null);
    }
  };

  const handleOpenPseForm = (targetId: 'pro' | 'elite') => {
    setErrorMsg(null);
    setFeedback(null);
    setReadyPseCheckout(null);
    setNequiFormPlan(null);
    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }
    setPseFormPlan(targetId);
  };

  const handleSubmitPseTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pseFormPlan) return;
    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }

    const cleanDoc = legalId.replace(/[^0-9A-Za-z]/g, '').trim();
    if (cleanDoc.length < 4) {
      setErrorMsg('Ingresa un número de documento válido para continuar con PSE.');
      return;
    }
    if (!bankCode) {
      setErrorMsg('Selecciona tu banco o billetera PSE.');
      return;
    }

    setErrorMsg(null);
    setFeedback(null);
    setBusyPlan(pseFormPlan);
    try {
      const selectedBank = pseBanks.find((b) => b.financial_institution_code === bankCode);
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/payments/pse/create-transaction', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          planId: pseFormPlan,
          userType: Number(userType),
          legalIdType,
          legalId: cleanDoc,
          financialInstitutionCode: bankCode,
          bankName: selectedBank?.financial_institution_name || 'Banco PSE',
          fullName: fullName.trim() || user.displayName || 'Usuario Studios Star',
        }),
      });

      const data = (await resp.json()) as {
        transactionId?: string;
        bankUrl?: string | null;
        bankName?: string;
        amount?: number;
        error?: string;
      };

      if (!resp.ok || !data.transactionId) {
        if (resp.status === 503) {
          setPseConfigured(false);
        }
        setErrorMsg(
          data.error ||
            'No se pudo iniciar la transacción PSE. Revisa tus datos o solicita activación manual.'
        );
        return;
      }

      if (data.bankUrl && !isSafeHttpsBankUrl(data.bankUrl)) {
        setErrorMsg('El enlace bancario devuelto por PSE no es válido.');
        return;
      }

      setReadyPseCheckout({
        planId: pseFormPlan,
        transactionId: data.transactionId,
        bankUrl: data.bankUrl || null,
        bankName: data.bankName || selectedBank?.financial_institution_name || 'tu banco',
        amount: Number(data.amount || STUDIO_PLANS[pseFormPlan].priceAmount),
      });
      setPseFormPlan(null);
      setFeedback(
        data.bankUrl
          ? `Transacción PSE lista en ${data.bankName || 'tu banco'}. Autoriza el débito bancario y luego verifica tu plan.`
          : 'Transacción PSE registrada. Pulsa «Verificar PSE» para comprobar el estado bancario.'
      );
    } catch {
      setErrorMsg('Error al conectar con la pasarela PSE. Inténtalo de nuevo.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleManualRequestPlan = async (targetId: PaidPlanId) => {
    setErrorMsg(null);
    setFeedback(null);

    if (!user || !user.emailVerified) {
      onClose();
      onOpenAuth();
      return;
    }

    setBusyPlan(targetId);
    try {
      await requestUserPlanUpgrade(user, targetId);
      onPlanRequested?.(targetId);
      setFeedback(
        `Solicitud manual registrada para ${STUDIO_PLANS[targetId].name} (${STUDIO_PLANS[targetId].priceLabel}). El administrador activará tu cuenta en breve.`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No se pudo enviar tu solicitud de plan.'
      );
    } finally {
      setBusyPlan(null);
    }
  };

  const handleCopyRequestSummary = async () => {
    const planWanted = requestedPlanId ? STUDIO_PLANS[requestedPlanId] : STUDIO_PLANS.pro;
    const text = [
      'Solicitud de plan Studios Star v5.5',
      `Plan: ${planWanted.name} (${planWanted.priceLabel})`,
      `Correo: ${user?.email || 'Sin correo'}`,
      `UID: ${user?.uid || 'Sin UID'}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const inputStyle = {
    backgroundColor: uiTheme.panelBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Planes oficiales Studios Star 5.5"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="w-full max-w-4xl rounded-2xl border p-5 sm:p-7 shadow-2xl space-y-5 max-h-[92vh] overflow-y-auto studio-scroll"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: uiTheme.accent }}
            >
              <Crown className="w-3.5 h-3.5" />
              <span>Studios Star 5.5 · Nequi {OFFICIAL_NEQUI_DISPLAY}</span>
            </div>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold leading-tight">
              Elige el plan perfecto para tu estudio
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Plan actual: <strong style={{ color: uiTheme.textPrimary }}>{activePlan.name}</strong> ({activePlan.priceLabel}) ·{' '}
              <span className="font-mono-tabular">{limitLabel}</span>
            </p>
            {pseSubscription && currentPlanId === pseSubscription.planId && (
              <p className="text-[11px] font-medium text-emerald-700 inline-flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Suscripción ({pseSubscription.bankName}) activa hasta el{' '}
                  {new Date(pseSubscription.expiresAt).toLocaleDateString('es-CO')}
                </span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar planes"
            style={{ color: uiTheme.textMuted }}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STUDIO_PLAN_LIST.map((plan) => {
            const isCurrent = currentPlanId === plan.id;
            const isRequested = requestedPlanId === plan.id && !isCurrent;
            const isBusy = busyPlan === plan.id;

            return (
              <div
                key={plan.id}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: isCurrent || plan.id === 'pro' ? uiTheme.accent : uiTheme.border,
                }}
                className="rounded-2xl border p-5 flex flex-col justify-between gap-4 relative"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-editorial text-xl font-semibold">{plan.name}</span>
                    {isCurrent ? (
                      <span
                        style={{ color: uiTheme.accent }}
                        className="text-[10px] font-semibold uppercase tracking-widest"
                      >
                        Activo
                      </span>
                    ) : plan.highlightBadge ? (
                      <span
                        style={{ color: uiTheme.accent }}
                        className="text-[10px] font-semibold uppercase tracking-widest"
                      >
                        {plan.highlightBadge}
                      </span>
                    ) : null}
                  </div>

                  <div>
                    <p className="font-mono-tabular text-2xl font-bold tracking-tight">
                      {plan.priceLabel}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: uiTheme.textMuted }}>
                      {plan.resolution} · {plan.aiSpeedLabel}
                    </p>
                  </div>

                  <div
                    style={{ borderColor: uiTheme.border }}
                    className="pt-3 border-t space-y-2 text-xs"
                  >
                    {plan.features.map((feat) => (
                      <div key={feat} className="flex items-start gap-2">
                        <Check
                          className="w-3.5 h-3.5 mt-0.5 shrink-0"
                          style={{ color: uiTheme.accent }}
                        />
                        <span className="leading-snug">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 space-y-2">
                  {isCurrent ? (
                    <div
                      style={{
                        backgroundColor: uiTheme.softControlBg,
                        borderColor: uiTheme.accent,
                        color: uiTheme.accent,
                      }}
                      className="w-full py-2.5 px-3 rounded-xl border text-center text-xs font-semibold"
                    >
                      Tu plan actual
                    </div>
                  ) : plan.id === 'basico' ? (
                    isAdmin ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleAdminSwitchPlan('basico')}
                        style={{
                          borderColor: uiTheme.border,
                          color: uiTheme.textPrimary,
                        }}
                        className="w-full py-2.5 px-3 rounded-xl border text-xs font-semibold hover:opacity-80 cursor-pointer disabled:opacity-50"
                      >
                        {isBusy ? 'Cambiando...' : 'Cambiar a Básico (Admin)'}
                      </button>
                    ) : (
                      <div
                        style={{
                          borderColor: uiTheme.border,
                          color: uiTheme.textMuted,
                        }}
                        className="w-full py-2.5 px-3 rounded-xl border text-center text-xs font-medium"
                      >
                        Incluido gratis
                      </div>
                    )
                  ) : isAdmin ? (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleAdminSwitchPlan(plan.id)}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                    >
                      {plan.id === 'elite' ? (
                        <Zap className="w-3.5 h-3.5" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {isBusy ? 'Procesando...' : `Activar ${plan.name} (Admin)`}
                      </span>
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleOpenNequiForm(plan.id as 'pro' | 'elite')}
                        style={{
                          backgroundColor: '#DA0081',
                          color: '#FFFFFF',
                        }}
                        className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                      >
                        <Smartphone className="w-3.5 h-3.5 shrink-0" />
                        <span>Pagar con Nequi</span>
                      </button>

                      {pseConfigured === true && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleOpenPseForm(plan.id as 'pro' | 'elite')}
                          style={{
                            backgroundColor: '#1D4ED8',
                            color: '#FFFFFF',
                          }}
                          className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-60"
                        >
                          <Landmark className="w-3.5 h-3.5 shrink-0" />
                          <span>{isBusy ? 'Procesando...' : 'Pagar con PSE'}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleManualRequestPlan(plan.id as 'pro' | 'elite')}
                        style={{
                          borderColor: uiTheme.border,
                          color: uiTheme.textMuted,
                        }}
                        className="w-full py-1.5 px-3 rounded-xl border text-[11px] font-medium hover:opacity-85 cursor-pointer disabled:opacity-50"
                      >
                        {isRequested
                          ? `Solicitud enviada (${plan.name})`
                          : 'Solicitar activación manual'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Enterprise Subscription Tier ($50.000 / mes) */}
        <div
          style={{
            backgroundColor: uiTheme.cardBg,
            borderColor: uiTheme.accent,
          }}
          className="rounded-2xl border p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-xl">
              <p
                className="text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: uiTheme.accent }}
              >
                {ENTERPRISE_PLAN_DEFINITION.audienceLabel} · Tarifa oficial v5.5
              </p>
              <h3 className="font-editorial text-xl font-semibold leading-snug">
                {ENTERPRISE_PLAN_DEFINITION.name}
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {ENTERPRISE_PLAN_DEFINITION.tagline}
              </p>
            </div>
            <div className="text-left sm:text-right">
              <p className="font-mono-tabular text-2xl font-bold" style={{ color: uiTheme.accent }}>
                {ENTERPRISE_PLAN_DEFINITION.priceLabel}
              </p>
              <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                {ENTERPRISE_PLAN_DEFINITION.statusLabel}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
            {ENTERPRISE_PLAN_DEFINITION.deliverables.slice(0, 4).map((feat) => (
              <div key={feat} className="flex items-start gap-2">
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
                <span className="leading-snug">{feat}</span>
              </div>
            ))}
          </div>

          <div className="pt-1 flex flex-wrap items-center justify-end gap-2">
            {currentPlanId === 'empresas' ? (
              <span
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  borderColor: uiTheme.accent,
                  color: uiTheme.accent,
                }}
                className="px-3.5 py-2 rounded-xl border text-xs font-semibold"
              >
                Plan Empresas activo
              </span>
            ) : isAdmin ? (
              <button
                type="button"
                disabled={busyPlan === 'empresas'}
                onClick={() => void handleAdminSwitchPlan('empresas')}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{busyPlan === 'empresas' ? 'Activando...' : 'Activar Plan Empresas (Admin)'}</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={busyPlan === 'empresas'}
                  onClick={() => handleOpenNequiForm('empresas')}
                  style={{ backgroundColor: '#DA0081', color: '#FFFFFF' }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>Pagar $50.000 con Nequi</span>
                </button>
                <button
                  type="button"
                  disabled={busyPlan === 'empresas'}
                  onClick={() => void handleManualRequestPlan('empresas')}
                  style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                  className="px-3.5 py-2 rounded-xl border text-xs font-medium hover:opacity-85 cursor-pointer disabled:opacity-50"
                >
                  {requestedPlanId === 'empresas' ? 'Solicitud enviada' : 'Solicitar activación'}
                </button>
              </>
            )}

            {onOpenEmpresas && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenEmpresas();
                }}
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold hover:opacity-85 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
                <span>Abrir ventana Empresas</span>
              </button>
            )}
          </div>
        </div>

        {/* Active Specialized Per-Feature Plans (v5.5) */}
        <div
          style={{
            backgroundColor: uiTheme.cardBg,
            borderColor: uiTheme.border,
          }}
          className="rounded-2xl border p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p
                className="text-[10px] font-semibold uppercase tracking-widest"
                style={{ color: uiTheme.accent }}
              >
                Planes Especializados · Activos v5.5
              </p>
              <h3 className="font-editorial text-lg font-semibold leading-snug">
                Planes individuales por característica
              </h3>
            </div>
            <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
              Activa exactamente el módulo que necesitas en Nequi {OFFICIAL_NEQUI_DISPLAY}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {SPECIALIZED_FEATURE_PLANS_PREVIEW.map((mod) => {
              const isModCurrent = currentPlanId === mod.id;
              const isModRequested = requestedPlanId === mod.id && !isModCurrent;
              const isModBusy = busyPlan === mod.id;
              return (
                <div
                  key={mod.id}
                  style={{
                    backgroundColor: uiTheme.panelBg,
                    borderColor: isModCurrent ? uiTheme.accent : uiTheme.border,
                  }}
                  className="rounded-xl border p-3.5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: uiTheme.accent }}>
                        {mod.moduleName}
                      </span>
                      <span className="font-mono-tabular text-xs font-bold" style={{ color: uiTheme.textPrimary }}>
                        {mod.priceLabel}
                      </span>
                    </div>
                    <p className="text-xs font-semibold leading-snug">{mod.headline}</p>
                    <p className="text-[11px] leading-relaxed" style={{ color: uiTheme.textMuted }}>
                      {mod.summary}
                    </p>
                    <p className="text-[10px] font-medium" style={{ color: uiTheme.textMuted }}>
                      Alcance: {mod.targetCapability}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isModCurrent ? (
                      <span
                        style={{
                          backgroundColor: uiTheme.softControlBg,
                          borderColor: uiTheme.accent,
                          color: uiTheme.accent,
                        }}
                        className="w-full py-1.5 px-3 rounded-lg border text-center text-[11px] font-semibold"
                      >
                        Módulo activo
                      </span>
                    ) : isAdmin ? (
                      <button
                        type="button"
                        disabled={isModBusy}
                        onClick={() => void handleAdminSwitchPlan(mod.id)}
                        style={{ backgroundColor: uiTheme.accent }}
                        className="w-full py-1.5 px-3 rounded-lg text-[11px] font-semibold text-white hover:opacity-90 cursor-pointer disabled:opacity-50"
                      >
                        {isModBusy ? 'Activando...' : `Activar ${mod.priceLabel} (Admin)`}
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isModBusy}
                          onClick={() => handleOpenNequiForm(mod.id)}
                          style={{ backgroundColor: '#DA0081', color: '#FFFFFF' }}
                          className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg text-[11px] font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
                        >
                          <Smartphone className="w-3 h-3" />
                          <span>Pagar con Nequi</span>
                        </button>
                        <button
                          type="button"
                          disabled={isModBusy}
                          onClick={() => void handleManualRequestPlan(mod.id)}
                          style={{ borderColor: uiTheme.border, color: uiTheme.textMuted }}
                          className="py-1.5 px-2.5 rounded-lg border text-[11px] font-medium hover:opacity-85 cursor-pointer disabled:opacity-50"
                        >
                          {isModRequested ? 'Solicitado' : 'Solicitar'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Direct Nequi Transfer Panel (No Gateway Needed) */}
        {!isAdmin && nequiFormPlan && (
          <form
            onSubmit={(e) => void handleSubmitNequi(e)}
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: '#DA0081',
            }}
            className="rounded-xl border-2 p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                <Smartphone className="w-4 h-4 text-[#DA0081]" />
                <span>
                  Transferir por Nequi · {STUDIO_PLANS[nequiFormPlan].name} (COP $
                  {STUDIO_PLANS[nequiFormPlan].priceAmount.toLocaleString('es-CO')})
                </span>
              </p>
              <button
                type="button"
                onClick={() => setNequiFormPlan(null)}
                style={{ color: uiTheme.textMuted }}
                className="text-[11px] font-medium hover:underline cursor-pointer"
              >
                Cancelar
              </button>
            </div>

            <div
              style={{
                backgroundColor: uiTheme.panelBg,
                borderColor: uiTheme.border,
              }}
              className="rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2"
            >
              <div className="space-y-0.5 text-xs">
                <p style={{ color: uiTheme.textMuted }} className="text-[11px]">
                  Envía exacto COP ${STUDIO_PLANS[nequiFormPlan].priceAmount.toLocaleString('es-CO')} a este número Nequi:
                </p>
                <p className="font-mono-tabular text-base font-bold tracking-wide text-[#DA0081]">
                  {OFFICIAL_NEQUI_DISPLAY}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyNequiNumber()}
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold hover:opacity-85 cursor-pointer"
              >
                {copiedNequi ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedNequi ? 'Número copiado' : 'Copiar Nequi'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="tel"
                required
                inputMode="numeric"
                maxLength={13}
                value={nequiPhone}
                onChange={(e) => setNequiPhone(e.target.value)}
                placeholder="Tu celular Nequi (ej. 3001234567)"
                style={inputStyle}
                className="rounded-xl border px-3 py-2 text-xs focus:outline-none"
              />
              <input
                type="text"
                required
                minLength={3}
                maxLength={60}
                value={nequiReference}
                onChange={(e) => setNequiReference(e.target.value)}
                placeholder="Referencia / comprobante Nequi (ej. M123456)"
                style={inputStyle}
                className="rounded-xl border px-3 py-2 text-xs focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] inline-flex items-center gap-1.5" style={{ color: uiTheme.textMuted }}>
                <Bot className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
                <span>El Bot Autopilot valida comprobantes válidos al instante; si requiere revisión pasa al admin.</span>
              </span>
              <button
                type="submit"
                disabled={busyPlan !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#DA0081] text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{busyPlan ? 'Validando...' : 'Ya transferí · Validar comprobante'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Recent Direct Nequi Transfers Status */}
        {!isAdmin && userNequiPayments.length > 0 && (
          <div
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: uiTheme.border,
            }}
            className="rounded-xl border p-3.5 space-y-2"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: uiTheme.textMuted }}>
              Tus pagos reportados por Nequi
            </p>
            <div className="space-y-1.5">
              {userNequiPayments.slice(0, 3).map((item) => (
                <div
                  key={item.paymentId}
                  style={{ borderColor: uiTheme.border }}
                  className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1.5 first:pt-0 first:border-t-0 border-t"
                >
                  <div>
                    <span className="font-semibold">{STUDIO_PLANS[item.planId].name}</span>{' '}
                    <span style={{ color: uiTheme.textMuted }}>
                      · Ref: <span className="font-mono-tabular">{item.referenceCode}</span> · Desde{' '}
                      <span className="font-mono-tabular">{item.senderPhone}</span>
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${
                      item.status === 'approved'
                        ? 'bg-emerald-500/15 text-emerald-700'
                        : item.status === 'rejected'
                        ? 'bg-red-500/15 text-red-600'
                        : 'bg-amber-500/15 text-amber-700'
                    }`}
                  >
                    {item.status === 'approved'
                      ? 'Aprobado'
                      : item.status === 'rejected'
                      ? 'Rechazado'
                      : 'En revisión'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline PSE Colombia Checkout Form */}
        {!isAdmin && pseFormPlan && (
          <form
            onSubmit={(e) => void handleSubmitPseTransaction(e)}
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: '#1D4ED8',
            }}
            className="rounded-xl border-2 p-4 sm:p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-blue-700" />
                  <span>
                    Pago PSE Colombia · {STUDIO_PLANS[pseFormPlan].name} ({STUDIO_PLANS[pseFormPlan].priceLabel})
                  </span>
                </p>
                <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                  Ingresa tus datos de cuenta bancaria o billetera (Nequi, Daviplata, Bancolombia, etc.) para ir a PSE.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPseFormPlan(null)}
                style={{ color: uiTheme.textMuted }}
                className="text-[11px] font-medium hover:underline cursor-pointer"
              >
                Cancelar
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="pse-bank" className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Banco o billetera PSE
                </label>
                <select
                  id="pse-bank"
                  value={bankCode}
                  onChange={(e) => setBankCode(e.target.value)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                  required
                >
                  {pseBanks.map((bank) => (
                    <option key={bank.financial_institution_code} value={bank.financial_institution_code}>
                      {bank.financial_institution_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="pse-user-type" className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Tipo de persona
                </label>
                <select
                  id="pse-user-type"
                  value={userType}
                  onChange={(e) => setUserType(e.target.value === '1' ? '1' : '0')}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                >
                  <option value="0">Persona Natural</option>
                  <option value="1">Persona Jurídica</option>
                </select>
              </div>

              <div>
                <label htmlFor="pse-doc-type" className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Tipo de documento
                </label>
                <select
                  id="pse-doc-type"
                  value={legalIdType}
                  onChange={(e) =>
                    setLegalIdType(e.target.value as 'CC' | 'CE' | 'NIT' | 'TI' | 'PP')
                  }
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                >
                  <option value="CC">Cédula de Ciudadanía (CC)</option>
                  <option value="CE">Cédula de Extranjería (CE)</option>
                  <option value="NIT">NIT</option>
                  <option value="TI">Tarjeta de Identidad (TI)</option>
                  <option value="PP">Pasaporte (PP)</option>
                </select>
              </div>

              <div>
                <label htmlFor="pse-doc-num" className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Número de documento
                </label>
                <input
                  id="pse-doc-num"
                  type="text"
                  required
                  minLength={4}
                  maxLength={20}
                  value={legalId}
                  onChange={(e) => setLegalId(e.target.value)}
                  placeholder="Ej. 1020304050"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="pse-full-name" className="block text-[11px] font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Nombre completo del titular
                </label>
                <input
                  id="pse-full-name"
                  type="text"
                  required
                  maxLength={90}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Nombre y apellidos"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              {acceptancePermalink ? (
                <a
                  href={acceptancePermalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] underline"
                  style={{ color: uiTheme.textMuted }}
                >
                  Autorización de tratamiento de datos PSE
                </a>
              ) : (
                <span className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                  Débito directo en COP desde tu entidad bancaria.
                </span>
              )}

              <button
                type="submit"
                disabled={busyPlan !== null}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50"
              >
                <Landmark className="w-3.5 h-3.5" />
                <span>
                  {busyPlan ? 'Conectando con PSE...' : 'Continuar al banco por PSE'}
                </span>
              </button>
            </div>
          </form>
        )}

        {/* Ready PSE Bank Redirect + Verification Bar */}
        {readyPseCheckout && (
          <div
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: '#1D4ED8',
            }}
            className="rounded-xl border-2 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold">
                  Pago PSE listo · {STUDIO_PLANS[readyPseCheckout.planId].name} ({readyPseCheckout.bankName})
                </p>
                <p className="text-[11px]" style={{ color: uiTheme.textMuted }}>
                  Autoriza el pago en tu banco y al finalizar pulsa «Ya pagué · Verificar PSE».
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-blue-700/10 text-blue-700 text-[11px] font-semibold">
                COP ${readyPseCheckout.amount.toLocaleString('es-CO')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {readyPseCheckout.bankUrl && (
                <a
                  href={readyPseCheckout.bankUrl}
                  target={isAndroidApp ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:opacity-90"
                >
                  <span>Ir a mi banco (PSE)</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}

              <button
                type="button"
                disabled={verifyingPayment}
                onClick={() => void handleVerifyPsePayment(readyPseCheckout.transactionId)}
                style={{
                  backgroundColor: uiTheme.softControlBg,
                  color: uiTheme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold hover:opacity-85 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${verifyingPayment ? 'animate-spin' : ''}`} />
                <span>{verifyingPayment ? 'Verificando...' : 'Ya pagué · Verificar PSE'}</span>
              </button>
            </div>
          </div>
        )}

        {/* Standalone payment verification helper if user already paid */}
        {!isAdmin && !readyPseCheckout && pseConfigured && currentPlanId !== 'elite' && user?.emailVerified && (
          <div
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: uiTheme.border,
            }}
            className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
          >
            <span style={{ color: uiTheme.textMuted }}>
              ¿Acabas de completar tu transferencia en PSE?
            </span>
            <button
              type="button"
              disabled={verifyingPayment}
              onClick={() => void handleVerifyPsePayment()}
              style={{ color: uiTheme.accent }}
              className="inline-flex items-center gap-1.5 font-semibold hover:underline cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${verifyingPayment ? 'animate-spin' : ''}`} />
              <span>{verifyingPayment ? 'Consultando...' : 'Verificar pago PSE'}</span>
            </button>
          </div>
        )}

        {(feedback || errorMsg || requestedPlanId) && (
          <div
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: errorMsg ? '#DC2626' : uiTheme.accent,
            }}
            className="rounded-xl border p-3.5 space-y-2 text-xs"
          >
            {feedback && (
              <p className="font-medium flex items-center gap-2" style={{ color: uiTheme.accent }}>
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{feedback}</span>
              </p>
            )}
            {errorMsg && <p className="font-medium text-red-600">{errorMsg}</p>}
            {!isAdmin && requestedPlanId && currentPlanId !== requestedPlanId && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <p style={{ color: uiTheme.textMuted }}>
                  Solicitud pendiente para{' '}
                  <strong style={{ color: uiTheme.textPrimary }}>
                    {STUDIO_PLANS[requestedPlanId].name}
                  </strong>
                  . Puedes copiar tus datos para confirmación rápida:
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopyRequestSummary()}
                  style={{
                    backgroundColor: uiTheme.softControlBg,
                    color: uiTheme.textPrimary,
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer hover:opacity-85"
                >
                  {copiedSummary ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{copiedSummary ? 'Datos copiados' : 'Copiar datos de solicitud'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        <div
          className="flex flex-wrap items-center justify-between gap-3 text-[11px] pt-2 border-t"
          style={{ color: uiTheme.textMuted, borderColor: uiTheme.border }}
        >
          <span className="inline-flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
            <span>Pagos directos a Nequi {OFFICIAL_NEQUI_DISPLAY} en COP · Bot Autopilot activo.</span>
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={OFFICIAL_DISCORD_INVITE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline"
            >
              <Users className="w-3.5 h-3.5" />
              <span>Unirse al Discord</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            {onOpenConsultBot && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenConsultBot();
                }}
                className="inline-flex items-center gap-1.5 font-semibold text-indigo-600 hover:underline cursor-pointer"
              >
                <Bot className="w-3.5 h-3.5" />
                <span>¿Dudas? Bot de Consultas</span>
              </button>
            )}
            <span>Studios Star v5.5</span>
          </div>
        </div>
      </div>
    </div>
  );
};
