import React from 'react';
import { User } from 'firebase/auth';
import { Bell, Bot, UserCircle2 } from 'lucide-react';
import { PlanId, STUDIO_PLANS } from '../data/plans';
import { resolveStudioTheme } from '../data/presets';
import { CustomStudioColors, StudioThemeId } from '../types/letter';

export type StudioSection =
  | 'inicio'
  | 'redactar'
  | 'diseno'
  | 'imagen'
  | 'video'
  | 'animacion'
  | 'camara'
  | 'plantillas'
  | 'empresas'
  | 'amigos'
  | 'seguimiento'
  | 'admin';

interface TopBarProps {
  activeSection: StudioSection;
  onSelectSection: (section: StudioSection) => void;
  onOpenShare: () => void;
  isRecipientMode: boolean;
  onExitRecipientMode: () => void;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  user: User | null;
  onOpenAuth: () => void;
  onOpenConsultBot?: () => void;
  openedNoticeCount?: number;
  friendsCount?: number;
  isAdmin?: boolean;
  imageStudioEnabled?: boolean;
  planId?: PlanId;
  onOpenPlans?: () => void;
  unreadNotificationsCount?: number;
  pendingPermissionsCount?: number;
  onOpenNotifications?: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeSection,
  onSelectSection,
  onOpenShare,
  isRecipientMode,
  onExitRecipientMode,
  studioThemeId,
  customColors,
  user,
  onOpenAuth,
  onOpenConsultBot,
  openedNoticeCount = 0,
  friendsCount = 0,
  isAdmin = false,
  imageStudioEnabled = true,
  planId = 'basico',
  unreadNotificationsCount = 0,
  pendingPermissionsCount = 0,
  onOpenNotifications,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);
  const currentPlanName = STUDIO_PLANS[planId]?.name ?? 'Básico';

  const brandIcon = (
    <img
      src="/assets/aistudio/teamhuman-profile__2__3306441f.jpg"
      alt="Studios Star"
      referrerPolicy="no-referrer"
      className="h-8 w-8 rounded-full object-cover shrink-0 ring-1 ring-black/15"
    />
  );

  if (isRecipientMode) {
    return (
      <header
        style={{
          borderColor: uiTheme.border,
          backgroundColor: uiTheme.panelBg,
          color: uiTheme.textPrimary,
        }}
        className="no-print w-full border-b backdrop-blur-sm"
      >
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-6 px-5 sm:px-7 py-3">
          <button
            type="button"
            onClick={onExitRecipientMode}
            className="inline-flex items-center gap-2.5 font-editorial text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 rounded-lg"
          >
            {brandIcon}
            <span>Studios Star</span>
          </button>

          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-xs uppercase tracking-widest font-medium"
          >
            <span className="whitespace-nowrap shrink-0" style={{ color: uiTheme.textMuted }}>
              Archivo epistolar recibido
            </span>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onExitRecipientMode}
              style={{ backgroundColor: uiTheme.accent }}
              className="px-4 py-2 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2"
            >
              Crear mi carta
            </button>
          </div>
        </div>
      </header>
    );
  }

  const isMultimediaActive =
    activeSection === 'imagen' ||
    activeSection === 'video' ||
    activeSection === 'animacion' ||
    activeSection === 'camara';

  const navItems: {
    id: StudioSection;
    label: string;
    isCurrent: boolean;
    count?: number;
  }[] = [
    { id: 'inicio', label: 'Inicio', isCurrent: activeSection === 'inicio' },
    {
      id: 'redactar',
      label: 'Taller',
      isCurrent: activeSection === 'redactar' || activeSection === 'diseno',
    },
    {
      id: imageStudioEnabled || isAdmin ? 'imagen' : 'video',
      label: 'Multimedia',
      isCurrent: isMultimediaActive,
    },
    { id: 'plantillas', label: 'Plantillas', isCurrent: activeSection === 'plantillas' },
    { id: 'empresas', label: 'Empresas', isCurrent: activeSection === 'empresas' },
    {
      id: 'amigos',
      label: 'Amigos',
      isCurrent: activeSection === 'amigos',
      count: friendsCount > 0 ? friendsCount : undefined,
    },
    {
      id: 'seguimiento',
      label: 'Mis cartas',
      isCurrent: activeSection === 'seguimiento',
      count: openedNoticeCount > 0 ? openedNoticeCount : undefined,
    },
    ...(isAdmin
      ? [{ id: 'admin' as const, label: 'Admin', isCurrent: activeSection === 'admin' }]
      : []),
  ];

  return (
    <header
      style={{
        borderColor: uiTheme.border,
        backgroundColor: uiTheme.panelBg,
        color: uiTheme.textPrimary,
      }}
      className="no-print sticky top-0 z-30 w-full border-b backdrop-blur-md transition-colors duration-300"
    >
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 sm:gap-8 px-4 sm:px-7 py-2.5">
        {/* Zone 1: Brand (Studios Star + Circular Logo Preserved) */}
        <a
          href="#inicio"
          onClick={(e) => {
            e.preventDefault();
            onSelectSection('inicio');
          }}
          className="inline-flex items-center gap-2.5 font-editorial text-xl sm:text-2xl font-semibold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 rounded-lg"
        >
          {brandIcon}
          <span>Studios Star</span>
        </a>

        {/* Zone 2: Clean Single-Row Navigation */}
        <nav
          aria-label="Secciones del estudio"
          className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
        >
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              style={{ color: item.isCurrent ? uiTheme.textPrimary : uiTheme.textMuted }}
              className="relative py-2 text-xs sm:text-[13px] font-medium transition-colors hover:opacity-85 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 inline-flex items-center gap-1.5"
            >
              <span>{item.label}</span>
              {item.count !== undefined && (
                <span
                  style={{ color: uiTheme.accent }}
                  className="font-mono-tabular text-[11px] font-semibold"
                >
                  ({item.count})
                </span>
              )}
              {item.isCurrent && (
                <span
                  aria-hidden="true"
                  style={{ backgroundColor: uiTheme.accent }}
                  className="absolute inset-x-0 bottom-0 h-[2px]"
                />
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Minimal Utility + Single Primary CTA */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {onOpenNotifications && (
            <button
              type="button"
              onClick={onOpenNotifications}
              title="Notificaciones y permisos del dispositivo"
              aria-label="Notificaciones y permisos del dispositivo"
              style={{
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="relative inline-flex items-center justify-center p-1.5 sm:px-2.5 sm:py-1.5 text-xs font-medium rounded-lg border transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" style={{ color: unreadNotificationsCount > 0 ? uiTheme.accent : uiTheme.textMuted }} />
              {unreadNotificationsCount > 0 ? (
                <span
                  style={{ backgroundColor: uiTheme.accent }}
                  className="ml-1 px-1.5 py-0.2 rounded-full text-[10px] font-mono-tabular font-semibold text-white"
                >
                  {unreadNotificationsCount}
                </span>
              ) : pendingPermissionsCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="ml-1 h-1.5 w-1.5 rounded-full bg-amber-500"
                />
              ) : null}
            </button>
          )}

          {onOpenConsultBot && (
            <button
              type="button"
              onClick={onOpenConsultBot}
              title="Bot de Consultas y Canal de Discord"
              style={{
                borderColor: uiTheme.border,
                color: uiTheme.textPrimary,
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-3.5 h-3.5 text-indigo-600" />
              <span className="hidden xl:inline">Bot Discord</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            title={user ? `${user.displayName || user.email} · ${currentPlanName}` : 'Entrar a mi cuenta'}
            style={{
              borderColor: uiTheme.border,
              color: uiTheme.textPrimary,
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-opacity hover:opacity-80 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {user?.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || 'Cuenta'}
                referrerPolicy="no-referrer"
                className="w-4 h-4 rounded-full object-cover"
              />
            ) : (
              <UserCircle2 className="w-4 h-4" style={{ color: uiTheme.textMuted }} />
            )}
            <span className="hidden md:inline max-w-[100px] truncate">
              {user ? user.displayName || user.email?.split('@')[0] || 'Cuenta' : 'Entrar'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenShare}
            style={{ backgroundColor: uiTheme.accent }}
            className="px-3.5 sm:px-4 py-1.5 sm:py-2 text-xs font-semibold text-white rounded-lg transition-opacity hover:opacity-90 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2"
          >
            Compartir
          </button>
        </div>
      </div>
    </header>
  );
};
