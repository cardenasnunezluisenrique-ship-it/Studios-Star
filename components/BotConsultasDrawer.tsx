import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bot,
  Crown,
  ExternalLink,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import {
  OFFICIAL_DISCORD_INVITE_URL,
  OFFICIAL_DISCORD_LABEL,
  OFFICIAL_NEQUI_DISPLAY,
} from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

interface BotConsultasDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onOpenPlans: () => void;
}

interface DiscordBotStatusResponse {
  version: string;
  discordInviteUrl: string;
  discordBotConfigured: boolean;
  discordWebhookConfigured: boolean;
  autopilotEnabled: boolean;
  autoApproveNequi: boolean;
  autoModerateLetters: boolean;
  discordBotEnabled: boolean;
  awayMessage: string;
}

interface ChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  inviteUrl?: string;
}

const QUICK_QUESTIONS = [
  '¿Cuáles son los planes de Studios Star 5.5 y el Plan Empresas ($50.000)?',
  `¿Cómo pago por Nequi al ${OFFICIAL_NEQUI_DISPLAY} y cuánto tarda la activación?`,
  '¿Cómo funciona el Bot Autopilot cuando no está el administrador?',
  '¿Cómo entro al canal de Discord y qué comandos tiene el bot?',
];

export const BotConsultasDrawer: React.FC<BotConsultasDrawerProps> = ({
  isOpen,
  onClose,
  user,
  studioThemeId,
  customColors,
  onOpenPlans,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const [statusInfo, setStatusInfo] = useState<DiscordBotStatusResponse | null>(null);
  const [question, setQuestion] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Hola. Soy el Bot de Consultas de Studios Star. Puedo orientarte sobre planes, pagos directos por Nequi (${OFFICIAL_NEQUI_DISPLAY}), cartas en la nube o la app Android, e invitarte a nuestra comunidad oficial en Discord (${OFFICIAL_DISCORD_LABEL}).`,
      timestamp: new Date().toISOString(),
      inviteUrl: OFFICIAL_DISCORD_INVITE_URL,
    },
  ]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    fetch('/api/bot/discord-status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: DiscordBotStatusResponse | null) => {
        if (!cancelled && data) {
          setStatusInfo(data);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const discordInviteUrl = statusInfo?.discordInviteUrl || OFFICIAL_DISCORD_INVITE_URL;

  const sendConsultation = async (rawQuestion: string) => {
    const clean = rawQuestion.trim();
    if (!clean || sending) return;

    setErrorMsg(null);
    setSending(true);
    const userEntry: ChatEntry = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    const nextHistory = [...messages, userEntry];
    setMessages(nextHistory);
    setQuestion('');

    try {
      const resp = await fetch('/api/bot/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: clean,
          userName: user?.displayName || user?.email?.split('@')[0] || 'Visitante',
          history: nextHistory.slice(-4).map((m) => ({
            role: m.role,
            text: m.text,
          })),
        }),
      });
      const data = (await resp.json()) as {
        answer?: string;
        discordInviteUrl?: string;
        error?: string;
      };

      if (!resp.ok || !data.answer) {
        setErrorMsg(
          data.error ||
            'No se pudo obtener respuesta ahora mismo. Puedes unirte directo al canal de Discord.'
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: data.answer!,
          timestamp: new Date().toISOString(),
          inviteUrl: data.discordInviteUrl || discordInviteUrl,
        },
      ]);
    } catch {
      setErrorMsg(
        'Sin conexión con el servidor del Bot. Intenta de nuevo o únete al canal oficial de Discord.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendConsultation(question);
  };

  return (
    <div
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Bot de Consultas y Discord Studios Star"
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: uiTheme.panelBg,
          borderColor: uiTheme.border,
          color: uiTheme.textPrimary,
        }}
        className="h-full w-full max-w-md border-l shadow-2xl flex flex-col"
      >
        {/* Header */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="px-5 py-4 border-b flex items-start justify-between gap-3"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest text-indigo-600">
              <Bot className="w-3.5 h-3.5" />
              <span>Bot &amp; Canal Discord · {OFFICIAL_DISCORD_LABEL}</span>
            </div>
            <h2 className="font-editorial text-2xl font-semibold leading-tight">
              Centro de Consultas 5.5
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Respuestas inmediatas sobre planes, Nequi, cartas digitales, novedades y avisos en Discord.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar consultas"
            style={{ color: uiTheme.textMuted }}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Direct Discord Invite Banner */}
        <div
          style={{
            backgroundColor: uiTheme.softControlBg,
            borderColor: uiTheme.border,
          }}
          className="px-5 py-3 border-b flex items-center justify-between gap-3"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold truncate" style={{ color: uiTheme.textPrimary }}>
              Comunidad oficial de Studios Star
            </p>
            <p className="text-[11px] truncate" style={{ color: uiTheme.textMuted }}>
              Novedades, mantenimiento en vivo y soporte en Discord
            </p>
          </div>
          <a
            href={discordInviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5" />
            <span>Unirme al canal</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Autopilot live notice */}
        {statusInfo?.autopilotEnabled && (
          <div
            style={{
              backgroundColor: uiTheme.cardBg,
              borderColor: uiTheme.border,
            }}
            className="px-5 py-2.5 border-b flex items-start gap-2.5 text-xs"
          >
            <Bot className="w-4 h-4 mt-0.5 shrink-0" style={{ color: uiTheme.accent }} />
            <div className="space-y-0.5">
              <p className="font-semibold" style={{ color: uiTheme.textPrimary }}>
                Bot Autopilot activo (atención continua)
              </p>
              <p className="leading-relaxed" style={{ color: uiTheme.textMuted }}>
                {statusInfo.awayMessage}
              </p>
            </div>
          </div>
        )}

        {/* Quick Questions */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="px-5 py-3 border-b space-y-2"
        >
          <p
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: uiTheme.textMuted }}
          >
            Consultas rápidas
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => void sendConsultation(q)}
                style={{
                  backgroundColor: uiTheme.cardBg,
                  borderColor: uiTheme.border,
                  color: uiTheme.textPrimary,
                }}
                className="text-left px-2.5 py-2 rounded-lg border text-[11px] font-medium leading-snug hover:opacity-85 cursor-pointer disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto studio-scroll px-5 py-4 space-y-3">
          {messages.map((entry) => {
            const isUser = entry.role === 'user';
            return (
              <div
                key={entry.id}
                className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div
                  style={{
                    backgroundColor: isUser ? uiTheme.accent : uiTheme.cardBg,
                    borderColor: isUser ? uiTheme.accent : uiTheme.border,
                    color: isUser ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="max-w-[90%] rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider opacity-80">
                    {isUser ? (
                      <span>Tú</span>
                    ) : (
                      <>
                        <Sparkles className="w-3 h-3" />
                        <span>Bot Studios Star</span>
                      </>
                    )}
                  </div>
                  <p className="whitespace-pre-line">{entry.text}</p>
                  {!isUser && entry.inviteUrl && (
                    <a
                      href={entry.inviteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:underline pt-0.5"
                    >
                      <span>Unirse al canal de Discord</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}

          {sending && (
            <div className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
              Consultando con el asistente...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/10 px-3 py-2 text-xs text-red-600">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Input & Direct Discord Channel Action */}
        <div
          style={{ borderColor: uiTheme.border }}
          className="p-4 border-t space-y-3"
        >
          <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              maxLength={400}
              placeholder="Escribe tu duda sobre planes, Nequi o cartas..."
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="flex-1 rounded-xl border px-3 py-2.5 text-xs focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !question.trim()}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center justify-center px-3.5 py-2.5 rounded-xl text-white text-xs font-semibold hover:opacity-90 cursor-pointer disabled:opacity-50 shrink-0"
              aria-label="Enviar consulta"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={discordInviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:opacity-90 whitespace-nowrap"
            >
              <Users className="w-4 h-4 shrink-0" />
              <span>Unirse al canal de Discord</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>

            <button
              type="button"
              onClick={onOpenPlans}
              style={{
                backgroundColor: uiTheme.cardBg,
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border text-xs font-semibold hover:opacity-85 cursor-pointer whitespace-nowrap"
            >
              <Crown className="w-3.5 h-3.5" style={{ color: uiTheme.accent }} />
              <span>Planes 5.5</span>
            </button>
          </div>

          <p
            className="text-[11px] inline-flex items-center gap-1.5"
            style={{ color: uiTheme.textMuted }}
          >
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: uiTheme.accent }} />
            <span>
              {statusInfo?.discordWebhookConfigured || statusInfo?.discordBotConfigured
                ? 'Canal y Bot de Discord conectados para avisos y comandos.'
                : 'Bot activo en la app y enlace directo a nuestra comunidad de Discord.'}
            </span>
          </p>
        </div>
      </aside>
    </div>
  );
};
