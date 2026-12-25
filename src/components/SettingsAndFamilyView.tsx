import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Cloud,
  Download,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Sun,
  Trash2,
  UserPlus,
  Watch,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AccentColor,
  ChildAgeGroup,
  DayOfWeek,
  FamilyProfile,
  FamilyWorkspaceState,
  IconKey,
  ProfileMode,
  WeeklyTemplateItem,
} from '../types/models';
import {
  DAY_NAMES_SHORT,
  addDays,
  formatDuration,
  getTodayISO,
  getWeekStartISO,
} from '../utils/dates';
import { downloadICSFile } from '../utils/icsExport';
import {
  getNotificationPermission,
  requestNotificationPermission,
  sendScheduleNotification,
} from '../utils/notifications';
import { DEFAULT_ADULT_BANDS, DEFAULT_KIDS_BANDS } from '../data/seedData';
import {
  canDeleteProfile,
  generateId,
  getProfileDeletionSummary,
} from '../store/workspaceLogic';
import type { SyncStatus } from '../store/useWorkspaceStore';
import { ALL_ICON_KEYS, ICON_LABELS } from '../data/iconMeta';
import { IconGraphic } from './IconGraphic';
import { ProfileAvatar } from './ProfileAvatar';

export type SettingsSubTab = 'template' | 'family' | 'stats' | 'sync';

interface SettingsAndFamilyViewProps {
  initialSubTab?: SettingsSubTab;
  state: FamilyWorkspaceState;
  activeProfile: FamilyProfile;
  selectedDate: string;
  user: User | null;
  isFirebaseConfigured: boolean;
  syncStatus: SyncStatus;
  syncError: string | null;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSelectProfile: (profileId: string) => void;
  onSaveProfile: (profile: FamilyProfile) => void;
  onDeleteProfile: (profileId: string) => void;
  onUpdateParentPin: (newPin: string) => void;
  onActivateKidLock: (childProfileId: string) => void;
  onAddTemplateItems: (items: WeeklyTemplateItem[]) => void;
  onToggleTemplateItem: (id: string) => void;
  onDeleteTemplateItem: (id: string) => void;
  onApplyTemplateToCurrentWeek: () => void;
  onToggleNotifications: (enabled: boolean) => void;
  onOpenPdfModal: () => void;
  onResetDemoData: () => void;
}

const ACCENTS: AccentColor[] = ['teal', 'sage', 'terracotta', 'amber', 'sky', 'coral', 'slate'];

const ACCENT_LABELS: Record<AccentColor, string> = {
  teal: 'Tyrkysová',
  sage: 'Šalvějová',
  terracotta: 'Terakotová',
  amber: 'Jantarová',
  sky: 'Nebeská',
  coral: 'Korálová',
  slate: 'Břidlicová',
};

const PROFILE_EMOJIS = [
  '👨',
  '👩',
  '🧑',
  '👴',
  '👵',
  '👧',
  '👦',
  '🧒',
  '👶',
  '⭐',
  '❤️',
  '🚀',
  '🦄',
  '🐶',
  '🐱',
  '⚽',
  '🎨',
  '📚',
  '☕',
  '💼',
];

export function SettingsAndFamilyView({
  initialSubTab = 'template',
  state,
  activeProfile,
  selectedDate,
  user,
  isFirebaseConfigured,
  syncStatus,
  syncError,
  onSignIn,
  onSignOut,
  onSelectProfile,
  onSaveProfile,
  onDeleteProfile,
  onUpdateParentPin,
  onActivateKidLock,
  onAddTemplateItems,
  onToggleTemplateItem,
  onDeleteTemplateItem,
  onApplyTemplateToCurrentWeek,
  onToggleNotifications,
  onOpenPdfModal,
  onResetDemoData,
}: SettingsAndFamilyViewProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [toast, setToast] = useState<string | null>(null);

  // Formulář pro přidání do týdenní šablony
  const [tplTitle, setTplTitle] = useState('');
  const [tplBandId, setTplBandId] = useState(activeProfile.timeBands[0]?.id ?? 'morning');
  const [tplDays, setTplDays] = useState<DayOfWeek[]>([1, 2, 3, 4, 5]);
  const [tplMinutes, setTplMinutes] = useState(activeProfile.mode === 'child' ? 15 : 30);
  const [tplHint, setTplHint] = useState('');
  const [tplUrl, setTplUrl] = useState('');
  const [tplColor, setTplColor] = useState<AccentColor>('teal');
  const [tplIcon, setTplIcon] = useState<IconKey>(
    activeProfile.mode === 'child' ? 'star' : 'briefcase'
  );
  const [tplRoutine, setTplRoutine] = useState(true);

  // Formulář nového profilu
  const [newName, setNewName] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newMode, setNewMode] = useState<ProfileMode>('child');
  const [newAgeGroup, setNewAgeGroup] = useState<ChildAgeGroup>('preschool');
  const [newAvatarColor, setNewAvatarColor] = useState<AccentColor>('coral');
  const [newAvatarMode, setNewAvatarMode] = useState<'emoji' | 'icon'>('emoji');
  const [newAvatarEmoji, setNewAvatarEmoji] = useState('⭐');
  const [newAvatarIcon, setNewAvatarIcon] = useState<IconKey>('star');
  const [hasCustomAvatarStyle, setHasCustomAvatarStyle] = useState(false);
  const [pinDraft, setPinDraft] = useState(state.parentPin);
  const [profileIdToDelete, setProfileIdToDelete] = useState<string | null>(null);

  const pendingDeleteProfile = profileIdToDelete
    ? state.profiles.find((p) => p.id === profileIdToDelete) ?? null
    : null;

  const pendingDeleteSummary = useMemo(
    () =>
      pendingDeleteProfile
        ? getProfileDeletionSummary(state, pendingDeleteProfile.id)
        : null,
    [pendingDeleteProfile, state]
  );

  useEffect(() => {
    if (!pendingDeleteProfile) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setProfileIdToDelete(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingDeleteProfile]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const profileTemplates = useMemo(
    () => state.weeklyTemplates.filter((t) => t.profileId === activeProfile.id),
    [state.weeklyTemplates, activeProfile.id]
  );

  const toggleDaySelection = (day: DayOfWeek) => {
    setTplDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort()
    );
  };

  const handleAddTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tplTitle.trim() || tplDays.length === 0) return;

    const created: WeeklyTemplateItem[] = tplDays.map((dayOfWeek) => ({
      id: generateId(`tpl-d${dayOfWeek}`),
      profileId: activeProfile.id,
      dayOfWeek,
      bandId: tplBandId,
      title: tplTitle.trim(),
      iconKey: tplIcon,
      color: tplColor,
      launchUrl: tplUrl.trim() || undefined,
      launchLabel: tplUrl.trim() ? 'Otevřít odkaz' : undefined,
      recommendedMinutes: Math.max(5, tplMinutes),
      suggestedTimeLabel: tplHint.trim() || undefined,
      isRoutine: tplRoutine,
      active: true,
    }));

    onAddTemplateItems(created);
    setTplTitle('');
    setTplHint('');
    setTplUrl('');
    showToast(`Přidáno do týdenní šablony (${created.length} dnů).`);
  };

  // Statistiky za posledních 28 dnů
  const todayISO = getTodayISO();
  const last28Days = useMemo(
    () => Array.from({ length: 28 }, (_, i) => addDays(todayISO, -(27 - i))),
    [todayISO]
  );

  const profileItems = useMemo(
    () => state.scheduleItems.filter((i) => i.profileId === activeProfile.id),
    [state.scheduleItems, activeProfile.id]
  );

  const totalDoneCount = profileItems.filter((i) => i.status === 'done').length;
  const totalLoggedMinutes = profileItems
    .filter((i) => i.status === 'done')
    .reduce((sum, i) => sum + (i.actualMinutes ?? i.recommendedMinutes), 0);

  const activeDaysLast7 = useMemo(() => {
    const last7 = new Set(Array.from({ length: 7 }, (_, i) => addDays(todayISO, -i)));
    const activeDates = new Set(
      profileItems
        .filter((i) => i.status === 'done' && last7.has(i.date))
        .map((i) => i.date)
    );
    return activeDates.size;
  }, [profileItems, todayISO]);

  const handleExportICS = () => {
    const weekStart = getWeekStartISO(selectedDate);
    const weekSet = new Set(Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)));
    const weekItems = profileItems.filter((i) => weekSet.has(i.date));
    downloadICSFile(
      activeProfile,
      weekItems,
      `zivy-rozvrh-${activeProfile.name.toLowerCase()}-${weekStart}.ics`
    );
    showToast('Soubor .ics stažen — otevři ho v Android Kalendáři pro zobrazení i na hodinkách.');
  };

  const handleEnableNotifications = async () => {
    const perm = await requestNotificationPermission();
    if (perm === 'granted') {
      onToggleNotifications(true);
      sendScheduleNotification({
        title: 'Živý Rozvrh — Připomínky aktivní',
        body: 'Připomínky úkolů se teď zobrazí na Androidu i na tvých chytrých hodinkách.',
      });
      showToast('Notifikace povoleny a testovací oznámení odesláno!');
    } else {
      showToast('Prohlížeč notifikace nepovolil (zkontroluj oprávnění v nastavení).');
    }
  };

  const handleCreateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const created: FamilyProfile = {
      id: generateId('prof'),
      name: newName.trim(),
      ageLabel: newAge.trim() || (newMode === 'adult' ? 'Dospělý' : 'Dítě'),
      mode: newMode,
      childAgeGroup: newMode === 'child' ? newAgeGroup : undefined,
      theme: newMode === 'child' ? 'kids-playful' : 'minimal-light',
      avatarColor: newAvatarColor,
      avatarIcon: newAvatarIcon,
      avatarEmoji: newAvatarMode === 'emoji' ? newAvatarEmoji : undefined,
      timeBands: newMode === 'child' ? DEFAULT_KIDS_BANDS : DEFAULT_ADULT_BANDS,
      deadlinesEnabled: newMode === 'adult',
      rewardConfig:
        newMode === 'child'
          ? { title: 'Víkendová odměna', targetStars: 20, rewardIcon: 'trophy' }
          : undefined,
    };
    onSaveProfile(created);
    onSelectProfile(created.id);
    setNewName('');
    setNewAge('');
    setHasCustomAvatarStyle(false);
    setNewAvatarColor(newMode === 'child' ? 'coral' : 'teal');
    setNewAvatarEmoji(newMode === 'child' ? '⭐' : '💼');
    setNewAvatarIcon(newMode === 'child' ? 'star' : 'briefcase');
    showToast(`Profil ${created.name} byl vytvořen.`);
  };

  const notifPerm = getNotificationPermission();

  return (
    <section aria-label="Šablona, rodina, PDF a nastavení">
      <div className="page-header">
        <div>
          <h1 className="page-title">Šablona, Rodina & Nastavení</h1>
          <p className="page-subtitle">
            Aktivní profil: <strong>{activeProfile.name}</strong> ({activeProfile.ageLabel || activeProfile.mode})
          </p>
        </div>

        <div className="toolbar-row">
          <button type="button" className="btn btn-primary" onClick={onOpenPdfModal}>
            <Printer size={16} /> PDF na ledničku
          </button>
          <div className="pill-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'template'}
              className={`pill-tab ${subTab === 'template' ? 'active' : ''}`}
              onClick={() => setSubTab('template')}
            >
              Šablona týdne
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'family'}
              className={`pill-tab ${subTab === 'family' ? 'active' : ''}`}
              onClick={() => setSubTab('family')}
            >
              Rodina & Mód
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'stats'}
              className={`pill-tab ${subTab === 'stats' ? 'active' : ''}`}
              onClick={() => setSubTab('stats')}
            >
              Statistiky
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'sync'}
              className={`pill-tab ${subTab === 'sync' ? 'active' : ''}`}
              onClick={() => setSubTab('sync')}
            >
              Cloud & Hodinky
            </button>
          </div>
        </div>
      </div>

      {toast && (
        <div
          className="rollover-banner"
          style={{ background: 'var(--accent-sage-bg)', marginBottom: 16 }}
          role="status"
        >
          <span className="rollover-text">{toast}</span>
        </div>
      )}

      {/* ==================== 1. TÝDENNÍ ŠABLONA ==================== */}
      {subTab === 'template' && (
        <div className="form-grid" style={{ gap: 18 }}>
          <div className="card card-pad">
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 12,
                marginBottom: 14,
              }}
            >
              <div>
                <h2 style={{ margin: 0, fontSize: 17 }}>
                  Výchozí týdenní šablona — {activeProfile.name}
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Nové týdny se z ní automaticky naplní. Ruční změny v konkrétním týdnu šablonu nezmění.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyTemplateToCurrentWeek();
                  showToast('Aktuální týden byl aktualizován podle šablony (hotové bloky zůstaly zachovány).');
                }}
                id="btn-sync-template-week"
              >
                <RefreshCw size={15} /> Promítnout i do tohoto týdne
              </button>
            </div>

            <form className="form-grid" onSubmit={handleAddTemplate}>
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-title">
                    Nová pravidelná položka do šablony
                  </label>
                  <input
                    id="tpl-title"
                    name="templateTitle"
                    className="input"
                    value={tplTitle}
                    onChange={(e) => setTplTitle(e.target.value)}
                    placeholder={
                      activeProfile.mode === 'child'
                        ? 'Např. Zoubky, Hudebka, Fotbal…'
                        : 'Např. Duolingo, Databricks, Běhání…'
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tpl-band">
                    Časové pásmo
                  </label>
                  <select
                    id="tpl-band"
                    name="templateBandId"
                    className="select"
                    value={tplBandId}
                    onChange={(e) => setTplBandId(e.target.value)}
                  >
                    {activeProfile.timeBands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} ({b.hint})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <span className="field-label" id="tpl-days-label">
                  Dny v týdnu
                </span>
                <div className="quick-chips" role="group" aria-labelledby="tpl-days-label">
                  {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((day) => (
                    <button
                      key={day}
                      type="button"
                      className={`chip-btn ${tplDays.includes(day) ? 'active' : ''}`}
                      aria-pressed={tplDays.includes(day)}
                      onClick={() => toggleDaySelection(day)}
                    >
                      {DAY_NAMES_SHORT[day]}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setTplDays([1, 2, 3, 4, 5, 6, 7])}
                  >
                    Každý den
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setTplDays([1, 2, 3, 4, 5])}
                  >
                    Po–Pá
                  </button>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-mins">
                    Doporučená délka (min)
                  </label>
                  <input
                    id="tpl-mins"
                    name="templateMinutes"
                    type="number"
                    min={5}
                    max={240}
                    step={5}
                    className="input"
                    value={tplMinutes}
                    onChange={(e) => setTplMinutes(Number(e.target.value))}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tpl-hint">
                    Doporučený čas (nepovinné)
                  </label>
                  <input
                    id="tpl-hint"
                    name="templateHint"
                    className="input"
                    value={tplHint}
                    onChange={(e) => setTplHint(e.target.value)}
                    placeholder="cca 19:00"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-url">
                    Odkaz (nepovinné)
                  </label>
                  <input
                    id="tpl-url"
                    name="templateUrl"
                    type="url"
                    className="input"
                    value={tplUrl}
                    onChange={(e) => setTplUrl(e.target.value)}
                    placeholder="https://www.duolingo.com/learn"
                  />
                </div>
                <div className="field">
                  <span className="field-label" id="tpl-color-label">
                    Barva
                  </span>
                  <div
                    className="color-swatch-row"
                    style={{ marginTop: 4 }}
                    role="group"
                    aria-labelledby="tpl-color-label"
                  >
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-swatch accent-${c} ${tplColor === c ? 'active' : ''}`}
                        title={ACCENT_LABELS[c]}
                        aria-label={`Barva ${ACCENT_LABELS[c]}`}
                        aria-pressed={tplColor === c}
                        onClick={() => setTplColor(c)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="field">
                <span className="field-label" id="tpl-icon-label">
                  Ikonka
                </span>
                <div className="icon-picker-grid" role="group" aria-labelledby="tpl-icon-label">
                  {ALL_ICON_KEYS.slice(0, 18).map((k) => (
                    <button
                      key={k}
                      type="button"
                      className={`icon-pick-btn ${tplIcon === k ? 'active' : ''}`}
                      title={ICON_LABELS[k]}
                      aria-label={`Ikonka ${ICON_LABELS[k]}`}
                      aria-pressed={tplIcon === k}
                      onClick={() => setTplIcon(k)}
                    >
                      <IconGraphic icon={k} size={22} />
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input
                    id="tpl-routine"
                    name="templateRoutine"
                    type="checkbox"
                    checked={tplRoutine}
                    onChange={(e) => setTplRoutine(e.target.checked)}
                  />
                  Denní rutina
                </label>
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> Přidat do šablony
                </button>
              </div>
            </form>
          </div>

          {/* SEZNAM POLOŽEK ŠABLONY PODLE DNŮ */}
          <div className="cards-grid-2">
            {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((day) => {
              const dayTemplates = profileTemplates.filter((t) => t.dayOfWeek === day);
              return (
                <div key={day} className="card card-pad">
                  <h3 style={{ margin: '0 0 10px', fontSize: 15 }}>
                    {DAY_NAMES_SHORT[day]} · {dayTemplates.length}{' '}
                    {dayTemplates.length === 1
                      ? 'položka'
                      : dayTemplates.length >= 2 && dayTemplates.length <= 4
                        ? 'položky'
                        : 'položek'}
                  </h3>
                  {dayTemplates.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                      Volný den v šabloně.
                    </p>
                  ) : (
                    <div className="band-cards">
                      {dayTemplates.map((item) => {
                        const bandLabel =
                          activeProfile.timeBands.find((b) => b.id === item.bandId)?.label ??
                          item.bandId;
                        return (
                          <div
                            key={item.id}
                            className={`schedule-card accent-${item.color}`}
                            style={{ padding: '9px 10px', opacity: item.active ? 1 : 0.45 }}
                          >
                            <IconGraphic icon={item.iconKey} size={20} />
                            <div style={{ flex: 1, minWidth: 0 }}>
                              <div style={{ fontWeight: 700, fontSize: 13.5 }}>{item.title}</div>
                              <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                                {bandLabel} · {item.recommendedMinutes} min
                                {item.suggestedTimeLabel ? ` · ${item.suggestedTimeLabel}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => onToggleTemplateItem(item.id)}
                            >
                              {item.active ? 'Aktivní' : 'Vypnuto'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost btn-danger"
                              onClick={() => onDeleteTemplateItem(item.id)}
                              aria-label="Smazat ze šablony"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== 2. RODINA, MÓDY & PIN ==================== */}
      {subTab === 'family' && (() => {
        const adultProfiles = state.profiles.filter((p) => p.mode === 'adult');
        const childProfiles = state.profiles.filter((p) => p.mode === 'child');

        const renderProfileCard = (prof: FamilyProfile) => {
          const isCurrent = prof.id === activeProfile.id;
          const deletionCheck = canDeleteProfile(state, prof.id);
          return (
            <div key={prof.id} className="card card-pad form-grid" style={{ gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className={`profile-avatar accent-${prof.avatarColor}`} style={{ background: 'var(--item-accent-bg)' }}>
                    <ProfileAvatar icon={prof.avatarIcon} emoji={prof.avatarEmoji} size={22} />
                  </div>
                  <div>
                    <strong style={{ fontSize: 16 }}>{prof.name}</strong>
                    <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                      {prof.mode === 'adult'
                        ? 'Dospělý · minimalistický mód'
                        : `Dětský mód · ${
                            prof.childAgeGroup === 'preschool'
                              ? 'Předškolák (obrázky)'
                              : 'Školák (obrázky + čas)'
                          }`}
                      {prof.ageLabel ? ` · ${prof.ageLabel}` : ''}
                    </div>
                  </div>
                </div>

                {!isCurrent ? (
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onSelectProfile(prof.id)}
                  >
                    Přepnout
                  </button>
                ) : (
                  <span className="badge badge-accent">Aktivní</span>
                )}
              </div>

              {/* ÚPRAVA JMÉNA A VĚKU */}
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor={`profile-name-${prof.id}`}>
                    Jméno
                  </label>
                  <input
                    id={`profile-name-${prof.id}`}
                    name={`profileName-${prof.id}`}
                    className="input"
                    value={prof.name}
                    onChange={(e) => onSaveProfile({ ...prof, name: e.target.value })}
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor={`profile-age-${prof.id}`}>
                    Popisek / věk
                  </label>
                  <input
                    id={`profile-age-${prof.id}`}
                    name={`profileAge-${prof.id}`}
                    className="input"
                    value={prof.ageLabel ?? ''}
                    onChange={(e) => onSaveProfile({ ...prof, ageLabel: e.target.value })}
                  />
                </div>
              </div>

              {prof.mode === 'adult' ? (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`btn btn-sm ${prof.theme === 'minimal-light' ? 'btn-primary' : ''}`}
                      style={{ padding: '6px 9px' }}
                      onClick={() => onSaveProfile({ ...prof, theme: 'minimal-light' })}
                    >
                      <Sun size={14} /> Světlý minimalismus
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${prof.theme === 'minimal-dark' ? 'btn-primary' : ''}`}
                      style={{ padding: '6px 9px' }}
                      onClick={() => onSaveProfile({ ...prof, theme: 'minimal-dark' })}
                    >
                      <Moon size={14} /> Tmavý minimalismus
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    style={{ marginLeft: 'auto' }}
                    disabled={!deletionCheck.allowed}
                    title={
                      deletionCheck.allowed
                        ? `Odebrat profil ${prof.name}`
                        : deletionCheck.reason
                    }
                    onClick={() => setProfileIdToDelete(prof.id)}
                  >
                    <Trash2 size={14} /> Odebrat
                  </button>
                </div>
              ) : (
                <>
                  <div className="form-row-2">
                    <div className="field">
                      <label className="field-label" htmlFor={`profile-age-group-${prof.id}`}>
                        Úroveň dětského módu
                      </label>
                      <select
                        id={`profile-age-group-${prof.id}`}
                        name={`profileAgeGroup-${prof.id}`}
                        className="select"
                        value={prof.childAgeGroup ?? 'preschool'}
                        onChange={(e) =>
                          onSaveProfile({
                            ...prof,
                            childAgeGroup: e.target.value as ChildAgeGroup,
                          })
                        }
                      >
                        <option value="preschool">Předškolák (3–5 let)</option>
                        <option value="school">Školák (6–10 let)</option>
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor={`profile-target-stars-${prof.id}`}>
                        Cíl hvězdiček za týden
                      </label>
                      <input
                        id={`profile-target-stars-${prof.id}`}
                        name={`profileTargetStars-${prof.id}`}
                        type="number"
                        min={5}
                        max={100}
                        className="input"
                        value={prof.rewardConfig?.targetStars ?? 20}
                        onChange={(e) =>
                          onSaveProfile({
                            ...prof,
                            rewardConfig: {
                              title: prof.rewardConfig?.title ?? 'Týdenní odměna',
                              rewardIcon: prof.rewardConfig?.rewardIcon ?? 'trophy',
                              targetStars: Math.max(5, Number(e.target.value)),
                            },
                          })
                        }
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label className="field-label" htmlFor={`profile-reward-title-${prof.id}`}>
                      Týdenní odměna (zobrazí se v appce i v PDF na ledničku)
                    </label>
                    <input
                      id={`profile-reward-title-${prof.id}`}
                      name={`profileRewardTitle-${prof.id}`}
                      className="input"
                      value={prof.rewardConfig?.title ?? ''}
                      onChange={(e) =>
                        onSaveProfile({
                          ...prof,
                          rewardConfig: {
                            title: e.target.value,
                            targetStars: prof.rewardConfig?.targetStars ?? 20,
                            rewardIcon: prof.rewardConfig?.rewardIcon ?? 'trophy',
                          },
                        })
                      }
                    />
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onActivateKidLock(prof.id)}
                    >
                      <Lock size={14} /> Zamknout tablet/mobil pro {prof.name}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ marginLeft: 'auto' }}
                      disabled={!deletionCheck.allowed}
                      title={
                        deletionCheck.allowed
                          ? `Odebrat profil ${prof.name}`
                          : deletionCheck.reason
                      }
                      onClick={() => setProfileIdToDelete(prof.id)}
                    >
                      <Trash2 size={14} /> Odebrat
                    </button>
                  </div>
                </>
              )}
            </div>
          );
        };

        return (
          <div className="form-grid" style={{ gap: 18 }}>
            {adultProfiles.length > 0 && (
              <div className="form-grid" style={{ gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, color: 'var(--ink-secondary)' }}>
                  Dospělí ({adultProfiles.length})
                </h3>
                <div className="cards-grid-2">
                  {adultProfiles.map(renderProfileCard)}
                </div>
              </div>
            )}

            {childProfiles.length > 0 && (
              <div className="form-grid" style={{ gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, color: 'var(--ink-secondary)' }}>
                  Děti ({childProfiles.length})
                </h3>
                <div className="cards-grid-2">
                  {childProfiles.map(renderProfileCard)}
                </div>
              </div>
            )}

          {/* RODIČOVSKÝ PIN + PŘIDAT NOVÉHO ČLENA */}
          <div className="cards-grid-2" style={{ alignItems: 'start' }}>
            <div className="card card-pad form-grid">
              <h3 style={{ margin: 0, fontSize: 16 }}>
                <Lock size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                Rodičovský PIN zámek
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Když zamkneš aplikaci v dětském módu, dítě si může jen odškrtávat úkoly a sbírat hvězdičky. Pro návrat do profilu rodiče se zadá tento 4místný PIN.
              </p>
              <div className="field">
                <label className="field-label" htmlFor="parent-pin-input">
                  4místný PIN
                </label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    id="parent-pin-input"
                    name="parentPin"
                    className="input mono"
                    inputMode="numeric"
                    autoComplete="off"
                    maxLength={4}
                    value={pinDraft}
                    onChange={(e) => setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="1234"
                    style={{ maxWidth: 120 }}
                  />
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      if (pinDraft.length === 4) {
                        onUpdateParentPin(pinDraft);
                        showToast('Rodičovský PIN byl aktualizován.');
                      } else {
                        showToast('PIN musí mít přesně 4 číslice.');
                      }
                    }}
                  >
                    Uložit PIN
                  </button>
                </div>
              </div>
            </div>

            <form className="card card-pad form-grid" onSubmit={handleCreateProfile}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                }}
              >
                <h3 style={{ margin: 0, fontSize: 16 }}>
                  <UserPlus size={16} style={{ verticalAlign: 'text-bottom', marginRight: 6 }} />
                  Přidat člena rodiny
                </h3>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    className={`profile-avatar accent-${newAvatarColor}`}
                    style={{
                      width: 34,
                      height: 34,
                      flexShrink: 0,
                      background: 'var(--item-accent-bg)',
                    }}
                    title={`Náhled avatara (${ACCENT_LABELS[newAvatarColor]})`}
                  >
                    <ProfileAvatar
                      icon={newAvatarIcon}
                      emoji={newAvatarMode === 'emoji' ? newAvatarEmoji : undefined}
                      size={20}
                    />
                  </div>
                  <div
                    className="color-swatch-row"
                    role="group"
                    aria-label="Barva podbarvení profilu"
                    style={{ gap: 5, flexWrap: 'nowrap' }}
                  >
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-swatch accent-${c} ${newAvatarColor === c ? 'active' : ''}`}
                        style={{ width: 22, height: 22 }}
                        title={ACCENT_LABELS[c]}
                        aria-label={`Barva ${ACCENT_LABELS[c]}`}
                        aria-pressed={newAvatarColor === c}
                        onClick={() => {
                          setNewAvatarColor(c);
                          setHasCustomAvatarStyle(true);
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-profile-name">
                    Jméno
                  </label>
                  <input
                    id="new-profile-name"
                    name="newProfileName"
                    className="input"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Jméno (např. Eliška)"
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-profile-age">
                    Věk / role
                  </label>
                  <input
                    id="new-profile-age"
                    name="newProfileAge"
                    className="input"
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    placeholder="Věk / role (např. 6 let)"
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-profile-mode">
                    Typ profilu
                  </label>
                  <select
                    id="new-profile-mode"
                    name="newProfileMode"
                    className="select"
                    value={newMode}
                    onChange={(e) => {
                      const nextMode = e.target.value as ProfileMode;
                      setNewMode(nextMode);
                      if (!hasCustomAvatarStyle) {
                        setNewAvatarColor(nextMode === 'child' ? 'coral' : 'teal');
                        setNewAvatarEmoji(nextMode === 'child' ? '⭐' : '💼');
                        setNewAvatarIcon(nextMode === 'child' ? 'star' : 'briefcase');
                      }
                    }}
                  >
                    <option value="child">Dětský mód (⭐)</option>
                    <option value="adult">Dospělý mód</option>
                  </select>
                </div>
                {newMode === 'child' && (
                  <div className="field">
                    <label className="field-label" htmlFor="new-profile-age-group">
                      Úroveň dětského módu
                    </label>
                    <select
                      id="new-profile-age-group"
                      name="newProfileAgeGroup"
                      className="select"
                      value={newAgeGroup}
                      onChange={(e) => setNewAgeGroup(e.target.value as ChildAgeGroup)}
                    >
                      <option value="preschool">Předškolák (3–5 let)</option>
                      <option value="school">Školák (6–10 let)</option>
                    </select>
                  </div>
                )}
              </div>

              <div className="field">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span className="field-label" style={{ margin: 0 }}>
                    Avatar
                  </span>
                  <div className="pill-tabs" style={{ padding: 2 }}>
                    <button
                      type="button"
                      className={`pill-tab ${newAvatarMode === 'emoji' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 12 }}
                      onClick={() => setNewAvatarMode('emoji')}
                    >
                      Emotikony
                    </button>
                    <button
                      type="button"
                      className={`pill-tab ${newAvatarMode === 'icon' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 12 }}
                      onClick={() => setNewAvatarMode('icon')}
                    >
                      Ikonky
                    </button>
                  </div>
                </div>

                {newAvatarMode === 'emoji' ? (
                  <div
                    className="icon-picker-grid"
                    role="group"
                    aria-label="Výběr emotikony avatara"
                    style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))', gap: 5 }}
                  >
                    {PROFILE_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        className={`icon-pick-btn ${newAvatarEmoji === emoji ? 'active' : ''}`}
                        style={{ height: 36, fontSize: 19, lineHeight: 1 }}
                        aria-label={`Avatar ${emoji}`}
                        aria-pressed={newAvatarEmoji === emoji}
                        onClick={() => {
                          setNewAvatarEmoji(emoji);
                          setHasCustomAvatarStyle(true);
                        }}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div
                    className="icon-picker-grid"
                    role="group"
                    aria-label="Výběr ikonky avatara"
                    style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(36px, 1fr))', gap: 5 }}
                  >
                    {ALL_ICON_KEYS.map((k) => (
                      <button
                        key={k}
                        type="button"
                        className={`icon-pick-btn ${newAvatarIcon === k ? 'active' : ''}`}
                        style={{ height: 36 }}
                        title={ICON_LABELS[k]}
                        aria-label={`Ikonka ${ICON_LABELS[k]}`}
                        aria-pressed={newAvatarIcon === k}
                        onClick={() => {
                          setNewAvatarIcon(k);
                          setHasCustomAvatarStyle(true);
                        }}
                      >
                        <IconGraphic icon={k} size={20} />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <button type="submit" className="btn btn-primary">
                <Plus size={15} /> Vytvořit profil
              </button>
            </form>
          </div>
        </div>
        );
      })()}

      {/* ==================== 3. STATISTIKY & MOTIVACE ==================== */}
      {subTab === 'stats' && (
        <div className="form-grid" style={{ gap: 18 }}>
          <div className="cards-grid-3">
            <div className="card card-pad">
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 700 }}>
                TÝDENNÍ RYTMUS (ŠETRNÁ SÉRIE)
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>
                {activeDaysLast7} / 7 dnů
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                Jeden volný den ti sérii nezničí — důležitá je pohoda a pravidelnost.
              </div>
            </div>

            <div className="card card-pad">
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 700 }}>
                SPLNĚNÉ BLOKY CELKEM
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{totalDoneCount}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                Profil: {activeProfile.name}
              </div>
            </div>

            <div className="card card-pad">
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 700 }}>
                ZAZNAMENANÝ ČAS PRÁCE & UČENÍ
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }} className="mono">
                {formatDuration(totalLoggedMinutes)}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                Součet všech dokončených bloků
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>
              Mozaika pravidelnosti (posledních 28 dnů)
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              Tmavší zelená = více splněných bloků v daný den.
            </p>
            <div className="heatmap-grid" aria-label="Heatmapa splněných dnů">
              {last28Days.map((dateISO) => {
                const count = profileItems.filter(
                  (i) => i.date === dateISO && i.status === 'done'
                ).length;
                const lvl = count === 0 ? '' : count === 1 ? 'lvl-1' : count <= 3 ? 'lvl-2' : 'lvl-3';
                return (
                  <div
                    key={dateISO}
                    className={`heatmap-cell ${lvl}`}
                    title={`${dateISO}: ${count} splněných bloků`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. CLOUD (FIREBASE) & HODINKY ==================== */}
      {subTab === 'sync' && (
        <div className="cards-grid-2">
          <div className="card card-pad form-grid">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Cloud size={22} />
              <h2 style={{ margin: 0, fontSize: 17 }}>
                Firebase Auth (Google) & Firestore Sync
              </h2>
            </div>

            <div className="sync-chip" style={{ alignSelf: 'flex-start' }}>
              <span
                className={`sync-dot ${
                  syncStatus === 'local' ? 'local' : syncStatus === 'error' ? 'error' : ''
                }`}
              />
              {syncStatus === 'synced' && 'Synchronizováno s Cloud Firestore'}
              {syncStatus === 'syncing' && 'Synchronizuji…'}
              {syncStatus === 'offline' && 'Offline režim (změny se odešlou po připojení)'}
              {syncStatus === 'local' && 'Lokální režim (uloženo v prohlížeči)'}
              {syncStatus === 'error' && `Chyba: ${syncError || 'nelze synchronizovat'}`}
            </div>

            {isFirebaseConfigured ? (
              user ? (
                <div className="form-grid" style={{ gap: 10 }}>
                  <p style={{ margin: 0, fontSize: 14 }}>
                    Přihlášen jako <strong>{user.displayName || user.email}</strong>. Rozvrh se automaticky synchronizuje mezi mobilem a notebookem v reálném čase.
                  </p>
                  <button type="button" className="btn" onClick={onSignOut}>
                    <LogOut size={15} /> Odhlásit se
                  </button>
                </div>
              ) : (
                <div className="form-grid" style={{ gap: 10 }}>
                  <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Přihlas se Google účtem pro okamžitou synchronizaci mezi Android telefonem a notebookem.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() =>
                      onSignIn().catch((e) =>
                        showToast(e instanceof Error ? e.message : 'Přihlášení se nezdařilo.')
                      )
                    }
                  >
                    <LogIn size={16} /> Přihlásit se přes Google
                  </button>
                </div>
              )
            ) : (
              <div className="bookmark-box">
                <strong>Aplikace je 100% připravena na tvůj Firebase projekt:</strong>
                <p style={{ margin: '6px 0 0' }}>
                  Aktuálně běží v lokálním offline režimu. Pro zapnutí Google přihlášení a Firestore synchronizace zkopíruj <code>.env.example</code> do <code>.env</code> a doplň webovou konfiguraci ze svého projektu ve Firebase Console (podrobný návod je v <code>README.md</code>).
                </p>
              </div>
            )}

            <div style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                onClick={() => {
                  onResetDemoData();
                  showToast('Ukázková rodinná data byla obnovena.');
                }}
              >
                <RotateCcw size={14} /> Obnovit výchozí ukázková data
              </button>
            </div>
          </div>

          <div className="card card-pad form-grid">
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Watch size={22} />
              <h2 style={{ margin: 0, fontSize: 17 }}>
                Android notifikace & chytré hodinky
              </h2>
            </div>

            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              Běžné chytré hodinky spárované s Androidem spolehlivě zrcadlí systémové notifikace telefonu (s vibrací, názvem bloku i doporučenou délkou). Export <code>.ics</code> navíc propíše týdenní bloky do kalendáře v mobilu i hodinkách.
            </p>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleEnableNotifications}
              >
                <Bell size={16} />
                {notifPerm === 'granted'
                  ? 'Odeslat testovací notifikaci na telefon / hodinky'
                  : 'Povolit připomínky (Android + hodinky)'}
              </button>

              <button
                type="button"
                className="btn"
                onClick={handleExportICS}
                id="btn-export-ics"
              >
                <Calendar size={16} />
                <Download size={15} />
                Stáhnout aktuální týden do kalendáře (.ics)
              </button>
            </div>

            <div className="bookmark-box" style={{ fontSize: 12.5 }}>
              <strong>Tip pro Android + chytré hodinky:</strong>
              <br />
              1. Přidej si aplikaci na plochu v Chrome (<em>Menu → Přidat na plochu</em>).
              <br />
              2. V aplikaci tvých hodinek povol zrcadlení oznámení pro <em>Chrome / Živý Rozvrh</em>.
              <br />
              3. Do bloků v rozvrhu piš doporučený čas (např. <code>cca 19:30</code>) — notifikace se ti ozve na zápěstí a po kliknutí na mobilu rovnou otevře Duolingo / Databricks.
            </div>
          </div>
        </div>
      )}

      {pendingDeleteProfile && pendingDeleteSummary && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-profile-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setProfileIdToDelete(null);
            }
          }}
        >
          <div className="modal-panel" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Trash2 size={18} style={{ color: 'var(--accent-coral)' }} />
                <h2 id="delete-profile-title" className="modal-title">
                  Odebrat profil „{pendingDeleteProfile.name}“?
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setProfileIdToDelete(null)}
                aria-label="Zavřít"
              >
                <X size={18} />
              </button>
            </div>

            <div className="form-grid" style={{ gap: 12 }}>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                Spolu s profilem se trvale smažou i všechna jeho navázaná data:
              </p>

              <div
                style={{
                  background: 'var(--bg-subtle)',
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: '10px 14px',
                  display: 'grid',
                  gap: 6,
                  fontSize: 13.5,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Položky v rozvrhu</span>
                  <strong>{pendingDeleteSummary.scheduleItems}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Položky v týdenní šabloně</span>
                  <strong>{pendingDeleteSummary.weeklyTemplates}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Položky v šuplíku</span>
                  <strong>{pendingDeleteSummary.inboxItems}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>Projekty</span>
                  <strong>{pendingDeleteSummary.projects}</strong>
                </div>
              </div>

              {pendingDeleteProfile.id === activeProfile.id && (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                  Protože jde o právě aktivní profil, aplikace se automaticky přepne na jiný dospělý profil.
                </p>
              )}

              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--accent-coral)', fontWeight: 600 }}>
                Tato akce je nevratná.
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setProfileIdToDelete(null)}
                >
                  Zrušit
                </button>
                <button
                  type="button"
                  className="btn btn-danger-solid"
                  onClick={() => {
                    const name = pendingDeleteProfile.name;
                    onDeleteProfile(pendingDeleteProfile.id);
                    setProfileIdToDelete(null);
                    showToast(`Profil „${name}“ byl odebrán.`);
                  }}
                >
                  <Trash2 size={15} /> Odebrat profil
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
