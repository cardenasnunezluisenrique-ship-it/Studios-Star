import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Briefcase,
  Check,
  Edit3,
  Gamepad2,
  Heart,
  Home,
  Lock,
  Mail,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { resolveStudioTheme } from '../data/presets';
import {
  CustomStudioColors,
  FriendCategoryId,
  FriendContactRecord,
  StudioThemeId,
} from '../types/letter';
import { deleteFriendContact, saveFriendContact } from '../utils/cloudLetters';

interface FriendsSectionProps {
  user: User | null;
  friends: FriendContactRecord[];
  loadingFriends: boolean;
  studioThemeId: StudioThemeId;
  customColors: CustomStudioColors;
  onOpenAuth: () => void;
  onComposeForFriend: (friend: FriendContactRecord, holidayGreeting?: boolean) => void;
}

const FRIEND_CATEGORIES: {
  id: FriendCategoryId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'amigo', label: 'Amigo', icon: Users },
  { id: 'familia', label: 'Familia', icon: Home },
  { id: 'gamer', label: 'Gamer / Squad', icon: Gamepad2 },
  { id: 'pareja', label: 'Pareja', icon: Heart },
  { id: 'trabajo', label: 'Estudio / Trabajo', icon: Briefcase },
];

const ACCENT_CHOICES = [
  '#9B2235',
  '#B91C1C',
  '#15803D',
  '#22C55E',
  '#2563EB',
  '#8B5CF6',
  '#D97706',
  '#475569',
];

export const FriendsSection: React.FC<FriendsSectionProps> = ({
  user,
  friends,
  loadingFriends,
  studioThemeId,
  customColors,
  onOpenAuth,
  onComposeForFriend,
}) => {
  const uiTheme = resolveStudioTheme(studioThemeId, customColors);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterCat, setFilterCat] = useState<'all' | 'favoritos' | FriendCategoryId>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editingFriendId, setEditingFriendId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [nickname, setNickname] = useState('');
  const [emailOrHandle, setEmailOrHandle] = useState('');
  const [category, setCategory] = useState<FriendCategoryId>('amigo');
  const [note, setNote] = useState('');
  const [favorite, setFavorite] = useState(false);
  const [accentColor, setAccentColor] = useState('#9B2235');

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingFriendId(null);
    setName('');
    setNickname('');
    setEmailOrHandle('');
    setCategory('amigo');
    setNote('');
    setFavorite(false);
    setAccentColor('#9B2235');
    setFormError(null);
    setFormOpen(false);
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
  };

  const openEditForm = (friend: FriendContactRecord) => {
    setEditingFriendId(friend.friendId);
    setName(friend.name);
    setNickname(friend.nickname ?? '');
    setEmailOrHandle(friend.emailOrHandle ?? '');
    setCategory(friend.category);
    setNote(friend.note ?? '');
    setFavorite(friend.favorite);
    setAccentColor(friend.accentColor || '#9B2235');
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onOpenAuth();
      return;
    }
    if (!name.trim()) {
      setFormError('Escribe el nombre de tu amigo.');
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      await saveFriendContact(user, {
        friendId: editingFriendId ?? undefined,
        name,
        nickname,
        emailOrHandle,
        category,
        note,
        favorite,
        accentColor,
      });
      resetForm();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo guardar el amigo en la nube.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async (friend: FriendContactRecord) => {
    if (!user || !user.emailVerified) return;
    try {
      await saveFriendContact(user, {
        friendId: friend.friendId,
        name: friend.name,
        nickname: friend.nickname,
        emailOrHandle: friend.emailOrHandle,
        category: friend.category,
        note: friend.note,
        favorite: !friend.favorite,
        accentColor: friend.accentColor,
      });
    } catch {
      // Handled silently if permissions fail
    }
  };

  const handleDelete = async (friendId: string) => {
    if (!user || !user.emailVerified) return;
    setDeletingId(friendId);
    try {
      await deleteFriendContact(user.uid, friendId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  const filteredFriends = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return friends.filter((f) => {
      if (filterCat === 'favoritos' && !f.favorite) return false;
      if (filterCat !== 'all' && filterCat !== 'favoritos' && f.category !== filterCat) {
        return false;
      }
      if (!q) return true;
      const hay = `${f.name} ${f.nickname ?? ''} ${f.emailOrHandle ?? ''} ${f.note ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [friends, filterCat, searchTerm]);

  const inputStyle = {
    backgroundColor: uiTheme.cardBg,
    borderColor: uiTheme.border,
    color: uiTheme.textPrimary,
  };

  return (
    <div
      style={{ backgroundColor: uiTheme.appBg, color: uiTheme.textPrimary }}
      className="min-h-[calc(100vh-61px)] w-full px-4 sm:px-8 py-8 transition-colors duration-300"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest"
              style={{ color: uiTheme.accent }}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Agenda Privada · Studios Star 5.5</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold tracking-tight leading-tight">
              Lista de Amigos
            </h1>
            <p className="text-xs sm:text-sm max-w-xl leading-relaxed" style={{ color: uiTheme.textMuted }}>
              Guarda a tus amigos, familia o compañeros de juego para dedicarles cartas interactivas, clips gamer o saludos de Navidad en un solo clic.
            </p>
          </div>

          {user && user.emailVerified ? (
            <button
              type="button"
              onClick={openCreateForm}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-sm cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>Agregar amigo</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              style={{ backgroundColor: uiTheme.accent }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold text-white shadow-sm cursor-pointer hover:opacity-90 whitespace-nowrap"
            >
              <Lock className="w-4 h-4" />
              <span>Iniciar sesión</span>
            </button>
          )}
        </div>

        {/* Add / Edit Friend Drawer Card */}
        {formOpen && user && user.emailVerified && (
          <form
            onSubmit={handleSave}
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="rounded-2xl border p-5 sm:p-6 shadow-md space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: uiTheme.border }}>
              <h2 className="font-editorial text-xl font-semibold">
                {editingFriendId ? 'Editar contacto amigo' : 'Nuevo amigo en tu lista'}
              </h2>
              <button
                type="button"
                onClick={resetForm}
                style={{ color: uiTheme.textMuted }}
                className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
                aria-label="Cerrar formulario"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Valeria Mendoza"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Apodo o Gamertag
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Ej. ValeStar / Duo"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Discord, teléfono o correo
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={emailOrHandle}
                  onChange={(e) => setEmailOrHandle(e.target.value)}
                  placeholder="Ej. 300 000 0000 o @usuario"
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as FriendCategoryId)}
                  style={inputStyle}
                  className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none cursor-pointer"
                >
                  {FRIEND_CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium mb-1" style={{ color: uiTheme.textMuted }}>
                Nota o gustos (para recordar en futuras cartas)
              </label>
              <input
                type="text"
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Ej. Le encanta la música nocturna, jugar ranked y el café."
                style={inputStyle}
                className="w-full rounded-xl border px-3 py-2 text-xs focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium" style={{ color: uiTheme.textMuted }}>
                  Color insignia:
                </span>
                <div className="flex items-center gap-1.5">
                  {ACCENT_CHOICES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => setAccentColor(hex)}
                      aria-label={`Elegir color ${hex}`}
                      style={{
                        backgroundColor: hex,
                        boxShadow: accentColor === hex ? `0 0 0 2px ${uiTheme.panelBg}, 0 0 0 4px ${hex}` : 'none',
                      }}
                      className="h-5 w-5 rounded-full cursor-pointer transition-transform hover:scale-110"
                    />
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={favorite}
                  onChange={(e) => setFavorite(e.target.checked)}
                  style={{ accentColor: uiTheme.accent }}
                  className="h-4 w-4 cursor-pointer"
                />
                <span>Marcar como favorito</span>
              </label>
            </div>

            {formError && <p className="text-xs text-rose-600 font-medium">{formError}</p>}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={resetForm}
                style={{ backgroundColor: uiTheme.softControlBg, color: uiTheme.textPrimary }}
                className="px-4 py-2 rounded-xl text-xs font-medium cursor-pointer hover:opacity-85"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 disabled:opacity-50"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{saving ? 'Guardando...' : editingFriendId ? 'Guardar cambios' : 'Guardar amigo'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Search + Filter Strip */}
        <div
          style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
          className="rounded-2xl border p-4 space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4"
                style={{ color: uiTheme.textMuted }}
              />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar amigo por nombre, apodo, gamer tag o nota..."
                style={inputStyle}
                className="w-full rounded-xl border pl-9 pr-3 py-2 text-xs focus:outline-none"
              />
            </div>

            <div className="text-xs font-mono-tabular shrink-0" style={{ color: uiTheme.textMuted }}>
              {filteredFriends.length} {filteredFriends.length === 1 ? 'contacto' : 'contactos'}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: 'Todos' },
              { id: 'favoritos', label: 'Favoritos' },
              ...FRIEND_CATEGORIES.map((c) => ({ id: c.id, label: c.label })),
            ].map((tab) => {
              const active = filterCat === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilterCat(tab.id as typeof filterCat)}
                  style={{
                    backgroundColor: active ? uiTheme.accent : uiTheme.softControlBg,
                    color: active ? '#FFFFFF' : uiTheme.textPrimary,
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content List */}
        {!user || !user.emailVerified ? (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="rounded-2xl border p-8 text-center space-y-4"
          >
            <Users className="w-8 h-8 mx-auto" style={{ color: uiTheme.accent }} />
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl font-semibold">
                Conecta tu cuenta para guardar tu lista
              </h2>
              <p className="text-xs max-w-md mx-auto" style={{ color: uiTheme.textMuted }}>
                Tu lista de amigos se guarda de forma privada y segura en la nube para enviar cartas desde cualquier dispositivo.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAuth}
              style={{ backgroundColor: uiTheme.accent }}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
            >
              Entrar o verificar cuenta
            </button>
          </div>
        ) : loadingFriends ? (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="rounded-2xl border p-10 text-center text-xs"
          >
            Cargando tu lista de amigos...
          </div>
        ) : filteredFriends.length === 0 ? (
          <div
            style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
            className="rounded-2xl border p-10 text-center space-y-3"
          >
            <UserPlus className="w-8 h-8 mx-auto" style={{ color: uiTheme.textMuted }} />
            <div className="space-y-1">
              <h2 className="font-editorial text-2xl font-semibold">
                {friends.length === 0 ? 'Aún no has agregado amigos' : 'Sin coincidencias'}
              </h2>
              <p className="text-xs" style={{ color: uiTheme.textMuted }}>
                {friends.length === 0
                  ? 'Agrega a tus personas favoritas o compañeros de juegos para escribirles al instante.'
                  : 'Prueba cambiando el filtro o limpiando la búsqueda.'}
              </p>
            </div>
            {friends.length === 0 && (
              <button
                type="button"
                onClick={openCreateForm}
                style={{ backgroundColor: uiTheme.accent }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar mi primer amigo</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredFriends.map((friend) => {
              const catMeta =
                FRIEND_CATEGORIES.find((c) => c.id === friend.category) ?? FRIEND_CATEGORIES[0];
              const CatIcon = catMeta.icon;
              const initials = friend.name
                .trim()
                .split(/\s+/)
                .slice(0, 2)
                .map((s) => s[0]?.toUpperCase() ?? '')
                .join('');

              return (
                <article
                  key={friend.friendId}
                  style={{ backgroundColor: uiTheme.panelBg, borderColor: uiTheme.border }}
                  className="rounded-2xl border p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          style={{ backgroundColor: friend.accentColor || uiTheme.accent }}
                          className="h-11 w-11 rounded-full flex items-center justify-center text-white font-editorial text-lg font-semibold shrink-0 shadow-xs"
                        >
                          {initials || 'A'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <h3 className="font-semibold text-sm truncate">{friend.name}</h3>
                            {friend.nickname && (
                              <span
                                className="text-[11px] font-mono-tabular truncate"
                                style={{ color: uiTheme.textMuted }}
                              >
                                ({friend.nickname})
                              </span>
                            )}
                          </div>
                          <div
                            className="flex items-center gap-2 text-[11px] mt-0.5"
                            style={{ color: uiTheme.textMuted }}
                          >
                            <span className="inline-flex items-center gap-1">
                              <CatIcon className="w-3 h-3" />
                              <span>{catMeta.label}</span>
                            </span>
                            {friend.emailOrHandle && (
                              <span className="truncate">· {friend.emailOrHandle}</span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleToggleFavorite(friend)}
                          aria-label={friend.favorite ? 'Quitar de favoritos' : 'Marcar favorito'}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                        >
                          <Star
                            className="w-4 h-4"
                            style={{
                              color: friend.favorite ? '#D97706' : uiTheme.textMuted,
                              fill: friend.favorite ? '#F59E0B' : 'transparent',
                            }}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(friend)}
                          aria-label={`Editar ${friend.name}`}
                          style={{ color: uiTheme.textMuted }}
                          className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        {confirmDeleteId === friend.friendId ? (
                          <button
                            type="button"
                            disabled={deletingId === friend.friendId}
                            onClick={() => void handleDelete(friend.friendId)}
                            className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {deletingId === friend.friendId ? '...' : 'Confirmar'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(friend.friendId)}
                            aria-label={`Eliminar ${friend.name}`}
                            style={{ color: uiTheme.textMuted }}
                            className="p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {friend.note && (
                      <p
                        className="text-xs leading-relaxed rounded-xl px-3 py-2 border"
                        style={{
                          backgroundColor: uiTheme.cardBg,
                          borderColor: uiTheme.border,
                          color: uiTheme.textMuted,
                        }}
                      >
                        {friend.note}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t" style={{ borderColor: uiTheme.border }}>
                    <button
                      type="button"
                      onClick={() => onComposeForFriend(friend, false)}
                      style={{ backgroundColor: uiTheme.accent }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-white cursor-pointer hover:opacity-90 whitespace-nowrap"
                    >
                      <Mail className="w-3.5 h-3.5" />
                      <span>Escribir carta</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onComposeForFriend(friend, true)}
                      style={{
                        backgroundColor: uiTheme.softControlBg,
                        color: uiTheme.textPrimary,
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer hover:opacity-85 whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-rose-600" />
                      <span>Saludo Navidad</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
