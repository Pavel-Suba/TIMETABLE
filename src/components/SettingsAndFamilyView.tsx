import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Calendar,
  Cloud,
  Copy,
  Download,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Moon,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Sparkles,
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
import { useI18n } from '../i18n/I18nContext';
import { isAiConfigured } from '../ai/aiClient';
import type { AiConnectionMode, AiSettings, ThinkingLevel, TtsEngine } from '../ai/types';
import { IconGraphic } from './IconGraphic';
import { IconPicker } from './IconPicker';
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
  aiSettings: AiSettings;
  onUpdateAiSettings: (patch: Partial<AiSettings>) => void;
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
  onCopyTemplateDay: (sourceDay: DayOfWeek, targetDays: DayOfWeek[], overwrite: boolean) => void;
  onApplyTemplateToCurrentWeek: () => void;
  onToggleNotifications: (enabled: boolean) => void;
  onOpenPdfModal: () => void;
  onResetDemoData: () => void;
}

const ACCENTS: AccentColor[] = ['teal', 'sage', 'terracotta', 'amber', 'sky', 'coral', 'slate'];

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
  aiSettings,
  onUpdateAiSettings,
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
  onCopyTemplateDay,
  onApplyTemplateToCurrentWeek,
  onToggleNotifications,
  onOpenPdfModal,
  onResetDemoData,
}: SettingsAndFamilyViewProps) {
  const { t, lang, dayShort, bandLabel, bandHint, accentLabel } = useI18n();
  const [subTab, setSubTab] = useState<SettingsSubTab>(initialSubTab);
  const [toast, setToast] = useState<string | null>(null);

  // Lokální drafty pro AI nastavení
  const [aiModeDraft, setAiModeDraft] = useState<AiConnectionMode>(aiSettings.connectionMode);
  const [aiProxyDraft, setAiProxyDraft] = useState(aiSettings.proxyUrl);
  const [aiKeyDraft, setAiKeyDraft] = useState(aiSettings.byokApiKey);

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
  const [copySourceDay, setCopySourceDay] = useState<DayOfWeek | null>(null);
  const [copyTargetDays, setCopyTargetDays] = useState<DayOfWeek[]>([]);
  const [copyOverwrite, setCopyOverwrite] = useState(true);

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
  const aiReady = isAiConfigured(aiSettings);

  return (
    <section aria-label={t('settingsTitle')}>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('settingsTitle')}</h1>
          <p className="page-subtitle">
            {t('activeProfileLabel')}: <strong>{activeProfile.name}</strong> ({activeProfile.ageLabel || activeProfile.mode})
          </p>
        </div>

        <div className="toolbar-row">
          <button type="button" className="btn btn-primary" onClick={onOpenPdfModal}>
            <Printer size={16} /> {t('pdfFridge')}
          </button>
          <div className="pill-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'template'}
              className={`pill-tab ${subTab === 'template' ? 'active' : ''}`}
              onClick={() => setSubTab('template')}
            >
              {t('subTabTemplate')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'family'}
              className={`pill-tab ${subTab === 'family' ? 'active' : ''}`}
              onClick={() => setSubTab('family')}
            >
              {t('subTabFamily')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'stats'}
              className={`pill-tab ${subTab === 'stats' ? 'active' : ''}`}
              onClick={() => setSubTab('stats')}
            >
              {t('subTabStats')}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'sync'}
              className={`pill-tab ${subTab === 'sync' ? 'active' : ''}`}
              onClick={() => setSubTab('sync')}
            >
              {t('subTabSync')}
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
                  {t('weeklyTemplateHeading')} — {activeProfile.name}
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  {t('weeklyTemplateDesc')}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  onApplyTemplateToCurrentWeek();
                  showToast(t('templateSyncedToast'));
                }}
                id="btn-sync-template-week"
              >
                <RefreshCw size={15} /> {t('applyTemplateToWeek')}
              </button>
            </div>

            <form className="form-grid" onSubmit={handleAddTemplate}>
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-title">
                    {t('newTemplateItem')}
                  </label>
                  <input
                    id="tpl-title"
                    name="templateTitle"
                    className="input"
                    value={tplTitle}
                    onChange={(e) => setTplTitle(e.target.value)}
                    placeholder={
                      activeProfile.mode === 'child'
                        ? lang === 'en'
                          ? 'e.g. Brush teeth, Music, Soccer…'
                          : 'Např. Zoubky, Hudebka, Fotbal…'
                        : lang === 'en'
                          ? 'e.g. Duolingo, Databricks, Running…'
                          : 'Např. Duolingo, Databricks, Běhání…'
                    }
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="tpl-band">
                    {t('timeBandLabel')}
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
                        {bandLabel(b)} ({bandHint(b)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="field">
                <span className="field-label" id="tpl-days-label">
                  {t('daysOfWeek')}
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
                      {dayShort(day)}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setTplDays([1, 2, 3, 4, 5, 6, 7])}
                  >
                    {t('everyDay')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    onClick={() => setTplDays([1, 2, 3, 4, 5])}
                  >
                    {t('weekdays')}
                  </button>
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-mins">
                    {t('recommendedDuration')} (min)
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
                    {t('suggestedTimeOptional')}
                  </label>
                  <input
                    id="tpl-hint"
                    name="templateHint"
                    className="input"
                    value={tplHint}
                    onChange={(e) => setTplHint(e.target.value)}
                    placeholder={lang === 'en' ? '~19:00' : 'cca 19:00'}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="tpl-url">
                    {t('linkOptional')}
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
                    {t('colorLabel')}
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
                        title={accentLabel(c)}
                        aria-label={accentLabel(c)}
                        aria-pressed={tplColor === c}
                        onClick={() => setTplColor(c)}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div className="field">
                <span className="field-label" id="tpl-icon-label">
                  {t('iconsTab')}
                </span>
                <IconPicker
                  value={tplIcon}
                  onChange={setTplIcon}
                  ariaLabelledBy="tpl-icon-label"
                  kidsMode={activeProfile.mode === 'child'}
                />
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
                  {t('dailyRoutine')}
                </label>
                <button type="submit" className="btn btn-primary">
                  <Plus size={15} /> {t('addToTemplate')}
                </button>
              </div>
            </form>
          </div>

          {/* SEZNAM POLOŽEK ŠABLONY PODLE DNŮ */}
          <div className="cards-grid-2">
            {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((day) => {
              const dayTemplates = profileTemplates.filter((tItem) => tItem.dayOfWeek === day);
              const countWord =
                lang === 'en'
                  ? dayTemplates.length === 1
                    ? 'item'
                    : 'items'
                  : dayTemplates.length === 1
                    ? 'položka'
                    : dayTemplates.length >= 2 && dayTemplates.length <= 4
                      ? 'položky'
                      : 'položek';
              return (
                <div key={day} className="card card-pad">
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      marginBottom: 10,
                      flexWrap: 'wrap',
                    }}
                  >
                    <h3 style={{ margin: 0, fontSize: 15 }}>
                      {dayShort(day)} · {dayTemplates.length} {countWord}
                    </h3>
                    {dayTemplates.length > 0 && (
                      <button
                        type="button"
                        className={`btn btn-sm ${copySourceDay === day ? 'btn-primary' : 'btn-ghost'}`}
                        onClick={() => {
                          if (copySourceDay === day) {
                            setCopySourceDay(null);
                            return;
                          }
                          setCopySourceDay(day);
                          setCopyTargetDays(
                            ([1, 2, 3, 4, 5] as DayOfWeek[]).filter((d) => d !== day)
                          );
                          setCopyOverwrite(true);
                        }}
                      >
                        <Copy size={13} /> {lang === 'en' ? 'Copy day' : 'Kopírovat den'}
                      </button>
                    )}
                  </div>

                  {copySourceDay === day && (
                    <div
                      style={{
                        marginBottom: 10,
                        padding: 10,
                        borderRadius: 'var(--radius-sm)',
                        background: 'var(--bg-subtle)',
                        border: '1px solid var(--border-subtle)',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>
                        {lang === 'en'
                          ? `Copy ${dayShort(day)} to:`
                          : `Zkopírovat ${dayShort(day)} do:`}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[])
                          .filter((d) => d !== day)
                          .map((targetDay) => {
                            const selected = copyTargetDays.includes(targetDay);
                            return (
                              <button
                                key={targetDay}
                                type="button"
                                className={`day-chip ${selected ? 'active' : ''}`}
                                onClick={() =>
                                  setCopyTargetDays((prev) =>
                                    prev.includes(targetDay)
                                      ? prev.filter((d) => d !== targetDay)
                                      : [...prev, targetDay].sort()
                                  )
                                }
                              >
                                {dayShort(targetDay)}
                              </button>
                            );
                          })}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() =>
                            setCopyTargetDays(
                              ([1, 2, 3, 4, 5] as DayOfWeek[]).filter((d) => d !== day)
                            )
                          }
                        >
                          {lang === 'en' ? 'Weekdays' : 'Všední dny'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() =>
                            setCopyTargetDays(
                              ([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).filter((d) => d !== day)
                            )
                          }
                        >
                          {lang === 'en' ? 'All days' : 'Všechny dny'}
                        </button>
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12.5 }}>
                        <input
                          type="checkbox"
                          checked={copyOverwrite}
                          onChange={(e) => setCopyOverwrite(e.target.checked)}
                        />
                        {lang === 'en'
                          ? 'Replace existing items in target days'
                          : 'Přepsat stávající položky v cílových dnech'}
                      </label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          disabled={copyTargetDays.length === 0}
                          onClick={() => {
                            onCopyTemplateDay(day, copyTargetDays, copyOverwrite);
                            showToast(
                              lang === 'en'
                                ? `Copied ${dayShort(day)} to ${copyTargetDays.map(dayShort).join(', ')}.`
                                : `Zkopírováno z ${dayShort(day)} do: ${copyTargetDays.map(dayShort).join(', ')}.`
                            );
                            setCopySourceDay(null);
                          }}
                        >
                          <Copy size={13} />{' '}
                          {lang === 'en' ? 'Copy now' : 'Kopírovat'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setCopySourceDay(null)}
                        >
                          {t('cancel')}
                        </button>
                      </div>
                    </div>
                  )}
                  {dayTemplates.length === 0 ? (
                    <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-muted)' }}>
                      {t('freeDayInTemplate')}
                    </p>
                  ) : (
                    <div className="band-cards">
                      {dayTemplates.map((item) => {
                        const foundBand = activeProfile.timeBands.find((b) => b.id === item.bandId);
                        const bLabel = foundBand ? bandLabel(foundBand) : item.bandId;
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
                                {bLabel} · {item.recommendedMinutes} min
                                {item.suggestedTimeLabel ? ` · ${item.suggestedTimeLabel}` : ''}
                              </div>
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost"
                              onClick={() => onToggleTemplateItem(item.id)}
                            >
                              {item.active ? t('active') : t('disabled')}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-ghost btn-danger"
                              onClick={() => onDeleteTemplateItem(item.id)}
                              aria-label={t('delete')}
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
                        ? t('adultMinimalDesc')
                        : `${t('kidsModeDesc')} · ${
                            prof.childAgeGroup === 'preschool'
                              ? t('preschoolShort')
                              : t('schoolShort')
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
                    {t('switchBtn')}
                  </button>
                ) : (
                  <span className="badge badge-accent">{t('active')}</span>
                )}
              </div>

              {/* ÚPRAVA JMÉNA A VĚKU */}
              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor={`profile-name-${prof.id}`}>
                    {t('nameField')}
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
                    {t('ageRoleField')}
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
                      <Sun size={14} /> {t('lightMinimal')}
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${prof.theme === 'minimal-dark' ? 'btn-primary' : ''}`}
                      style={{ padding: '6px 9px' }}
                      onClick={() => onSaveProfile({ ...prof, theme: 'minimal-dark' })}
                    >
                      <Moon size={14} /> {t('darkMinimal')}
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    style={{ marginLeft: 'auto' }}
                    disabled={!deletionCheck.allowed}
                    title={
                      deletionCheck.allowed
                        ? `${t('removeBtn')} ${prof.name}`
                        : deletionCheck.reason
                    }
                    onClick={() => setProfileIdToDelete(prof.id)}
                  >
                    <Trash2 size={14} /> {t('removeBtn')}
                  </button>
                </div>
              ) : (
                <>
                  <div className="form-row-2">
                    <div className="field">
                      <label className="field-label" htmlFor={`profile-age-group-${prof.id}`}>
                        {t('kidsLevelLabel')}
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
                        <option value="preschool">{t('preschoolOpt')}</option>
                        <option value="school">{t('schoolOpt')}</option>
                      </select>
                    </div>
                    <div className="field">
                      <label className="field-label" htmlFor={`profile-target-stars-${prof.id}`}>
                        {t('targetStarsLabel')}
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
                              title: prof.rewardConfig?.title ?? t('rewardLabel'),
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
                      {t('weeklyRewardLabel')}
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
                      <Lock size={14} /> {t('lockForKid')} {prof.name}
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      style={{ marginLeft: 'auto' }}
                      disabled={!deletionCheck.allowed}
                      title={
                        deletionCheck.allowed
                          ? `${t('removeBtn')} ${prof.name}`
                          : deletionCheck.reason
                      }
                      onClick={() => setProfileIdToDelete(prof.id)}
                    >
                      <Trash2 size={14} /> {t('removeBtn')}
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
                  {t('adultsHeading')} ({adultProfiles.length})
                </h3>
                <div className="cards-grid-2">
                  {adultProfiles.map(renderProfileCard)}
                </div>
              </div>
            )}

            {childProfiles.length > 0 && (
              <div className="form-grid" style={{ gap: 10 }}>
                <h3 style={{ margin: 0, fontSize: 15, color: 'var(--ink-secondary)' }}>
                  {t('kidsHeading')} ({childProfiles.length})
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
                {t('parentPinTitle')}
              </h3>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                {t('parentPinDesc')}
              </p>
              <div className="field">
                <label className="field-label" htmlFor="parent-pin-input">
                  {t('fourDigitPin')}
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
                        showToast(lang === 'en' ? 'Parent PIN updated.' : 'Rodičovský PIN byl aktualizován.');
                      } else {
                        showToast(lang === 'en' ? 'PIN must have exactly 4 digits.' : 'PIN musí mít přesně 4 číslice.');
                      }
                    }}
                  >
                    {t('savePin')}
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
                  {t('addFamilyMember')}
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
                    title={accentLabel(newAvatarColor)}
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
                    aria-label={t('colorLabel')}
                    style={{ gap: 5, flexWrap: 'nowrap' }}
                  >
                    {ACCENTS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        className={`color-swatch accent-${c} ${newAvatarColor === c ? 'active' : ''}`}
                        style={{ width: 22, height: 22 }}
                        title={accentLabel(c)}
                        aria-label={accentLabel(c)}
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
                    {t('nameField')}
                  </label>
                  <input
                    id="new-profile-name"
                    name="newProfileName"
                    className="input"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={lang === 'en' ? 'Name (e.g. Ella)' : 'Jméno (např. Eliška)'}
                    required
                  />
                </div>
                <div className="field">
                  <label className="field-label" htmlFor="new-profile-age">
                    {t('ageRoleField')}
                  </label>
                  <input
                    id="new-profile-age"
                    name="newProfileAge"
                    className="input"
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    placeholder={lang === 'en' ? 'Age / role (e.g. 6 yrs)' : 'Věk / role (např. 6 let)'}
                  />
                </div>
              </div>

              <div className="form-row-2">
                <div className="field">
                  <label className="field-label" htmlFor="new-profile-mode">
                    {t('profileType')}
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
                    <option value="child">{t('childModeOpt')}</option>
                    <option value="adult">{t('adultModeOpt')}</option>
                  </select>
                </div>
                {newMode === 'child' && (
                  <div className="field">
                    <label className="field-label" htmlFor="new-profile-age-group">
                      {t('kidsLevelLabel')}
                    </label>
                    <select
                      id="new-profile-age-group"
                      name="newProfileAgeGroup"
                      className="select"
                      value={newAgeGroup}
                      onChange={(e) => setNewAgeGroup(e.target.value as ChildAgeGroup)}
                    >
                      <option value="preschool">{t('preschoolOpt')}</option>
                      <option value="school">{t('schoolOpt')}</option>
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
                      {t('emojisTab')}
                    </button>
                    <button
                      type="button"
                      className={`pill-tab ${newAvatarMode === 'icon' ? 'active' : ''}`}
                      style={{ padding: '3px 8px', fontSize: 12 }}
                      onClick={() => setNewAvatarMode('icon')}
                    >
                      {t('iconsTab')}
                    </button>
                  </div>
                </div>

                {newAvatarMode === 'emoji' ? (
                  <div
                    className="icon-picker-grid"
                    role="group"
                    aria-label="Avatar emoji"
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
                  <IconPicker
                    value={newAvatarIcon}
                    onChange={(k) => {
                      setNewAvatarIcon(k);
                      setHasCustomAvatarStyle(true);
                    }}
                    ariaLabel="Avatar icon"
                    compact
                  />
                )}
              </div>

              <button type="submit" className="btn btn-primary">
                <Plus size={15} /> {t('createProfile')}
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
                {t('statsRhythm')}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>
                {activeDaysLast7} / 7 {lang === 'en' ? 'days' : 'dnů'}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                {t('statsRhythmDesc')}
              </div>
            </div>

            <div className="card card-pad">
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 700 }}>
                {t('statsCompletedTotal')}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{totalDoneCount}</div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                {t('activeProfileLabel')}: {activeProfile.name}
              </div>
            </div>

            <div className="card card-pad">
              <div style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 700 }}>
                {t('statsLoggedTime')}
              </div>
              <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }} className="mono">
                {formatDuration(totalLoggedMinutes)}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                {t('statsLoggedDesc')}
              </div>
            </div>
          </div>

          <div className="card card-pad">
            <h2 style={{ margin: '0 0 6px', fontSize: 17 }}>
              {t('statsHeatmapTitle')}
            </h2>
            <p style={{ margin: '0 0 14px', fontSize: 13, color: 'var(--ink-secondary)' }}>
              {t('statsHeatmapDesc')}
            </p>
            <div className="heatmap-grid" aria-label={t('statsHeatmapTitle')}>
              {last28Days.map((dateISO) => {
                const count = profileItems.filter(
                  (i) => i.date === dateISO && i.status === 'done'
                ).length;
                const lvl = count === 0 ? '' : count === 1 ? 'lvl-1' : count <= 3 ? 'lvl-2' : 'lvl-3';
                return (
                  <div
                    key={dateISO}
                    className={`heatmap-cell ${lvl}`}
                    title={`${dateISO}: ${count}`}
                  />
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== 4. CLOUD (FIREBASE), AI PLÁNOVAČ & HODINKY ==================== */}
      {subTab === 'sync' && (
        <div className="form-grid" style={{ gap: 18 }}>
          {/* KARTA NASTAVENÍ AI PLÁNOVAČE (GEMINI HELIUM & HLAS) */}
          <div className="card card-pad form-grid" id="card-ai-settings">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Sparkles size={22} style={{ color: 'var(--brand)' }} />
                <h2 style={{ margin: 0, fontSize: 17 }}>{t('aiSettingsTitle')}</h2>
              </div>
              <div className="sync-chip">
                <span className={`sync-dot ${aiReady ? '' : 'local'}`} />
                <span>
                  {aiReady
                    ? aiSettings.connectionMode === 'proxy'
                      ? t('aiProxyConfigured')
                      : t('aiByokConfigured')
                    : t('aiNotConfigured')}
                </span>
              </div>
            </div>

            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
              {t('aiSettingsDesc')}
            </p>

            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="ai-connection-mode">
                  {t('aiModeLabel')}
                </label>
                <select
                  id="ai-connection-mode"
                  className="select"
                  value={aiModeDraft}
                  onChange={(e) => setAiModeDraft(e.target.value as AiConnectionMode)}
                >
                  <option value="proxy">{t('aiModeProxy')}</option>
                  <option value="byok">{t('aiModeByok')}</option>
                </select>
              </div>

              <div className="field">
                <label className="field-label" htmlFor="ai-default-thinking">
                  {t('aiDefaultThinking')}
                </label>
                <select
                  id="ai-default-thinking"
                  className="select"
                  value={aiSettings.defaultThinkingLevel}
                  onChange={(e) =>
                    onUpdateAiSettings({
                      defaultThinkingLevel: e.target.value as ThinkingLevel,
                    })
                  }
                >
                  <option value="low">{t('plannerThinkingLow')}</option>
                  <option value="medium">{t('plannerThinkingMedium')}</option>
                </select>
              </div>
            </div>

            {aiModeDraft === 'proxy' ? (
              <div className="field">
                <label className="field-label" htmlFor="ai-proxy-url">
                  {t('aiProxyUrlLabel')}
                </label>
                <input
                  id="ai-proxy-url"
                  type="url"
                  className="input"
                  value={aiProxyDraft}
                  onChange={(e) => setAiProxyDraft(e.target.value)}
                  placeholder="/api/ai nebo https://europe-west3-tvuj-projekt.cloudfunctions.net/aiPlannerProxy"
                />
              </div>
            ) : (
              <div className="field">
                <label className="field-label" htmlFor="ai-byok-key">
                  <KeyRound size={13} style={{ verticalAlign: 'text-bottom', marginRight: 5 }} />
                  {t('aiByokKeyLabel')}
                </label>
                <input
                  id="ai-byok-key"
                  type="password"
                  autoComplete="off"
                  className="input mono"
                  value={aiKeyDraft}
                  onChange={(e) => setAiKeyDraft(e.target.value)}
                  placeholder="AIza..."
                />
                <span style={{ fontSize: 12, color: 'var(--ink-muted)' }}>
                  {t('aiByokWarning')}
                </span>
              </div>
            )}

            <div className="field">
              <label className="field-label" htmlFor="ai-tts-engine">
                {t('aiTtsEngineLabel')}
              </label>
              <select
                id="ai-tts-engine"
                className="select"
                value={aiSettings.ttsEngine}
                onChange={(e) =>
                  onUpdateAiSettings({ ttsEngine: e.target.value as TtsEngine })
                }
              >
                <option value="browser">{t('aiTtsBrowser')}</option>
                <option value="gemini">{t('aiTtsGemini')}</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-primary"
                id="btn-save-ai-settings"
                onClick={() => {
                  onUpdateAiSettings({
                    connectionMode: aiModeDraft,
                    proxyUrl: aiProxyDraft.trim(),
                    byokApiKey: aiKeyDraft.trim(),
                  });
                  showToast(t('aiSettingsSaved'));
                }}
              >
                {t('aiSaveKey')}
              </button>

              {aiSettings.byokApiKey && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setAiKeyDraft('');
                    onUpdateAiSettings({ byokApiKey: '' });
                    showToast(t('aiSettingsSaved'));
                  }}
                >
                  <Trash2 size={14} /> {t('aiClearKey')}
                </button>
              )}
            </div>
          </div>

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
                {syncStatus === 'synced' && t('syncSynced')}
                {syncStatus === 'syncing' && t('syncSyncing')}
                {syncStatus === 'offline' && t('syncOffline')}
                {syncStatus === 'local' && t('syncLocal')}
                {syncStatus === 'error' && `${t('syncErrorPrefix')} ${syncError || ''}`}
              </div>

              {isFirebaseConfigured ? (
                user ? (
                  <div className="form-grid" style={{ gap: 10 }}>
                    <p style={{ margin: 0, fontSize: 14 }}>
                      {t('signedInAs')} <strong>{user.displayName || user.email}</strong>.{' '}
                      {t('syncRealtimeDesc')}
                    </p>
                    <button type="button" className="btn" onClick={onSignOut}>
                      <LogOut size={15} /> {t('signOut')}
                    </button>
                  </div>
                ) : (
                  <div className="form-grid" style={{ gap: 10 }}>
                    <p style={{ margin: 0, fontSize: 14, color: 'var(--ink-secondary)' }}>
                      {t('signInSyncDesc')}
                    </p>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() =>
                        onSignIn().catch((e) =>
                          showToast(e instanceof Error ? e.message : 'Sign-in failed.')
                        )
                      }
                    >
                      <LogIn size={16} /> {t('signInGoogle')}
                    </button>
                  </div>
                )
              ) : (
                <div className="bookmark-box">
                  <strong>{t('firebaseReadyTitle')}</strong>
                  <p style={{ margin: '6px 0 0' }}>{t('firebaseReadyDesc')}</p>
                </div>
              )}

              <div style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onResetDemoData();
                    showToast(t('demoDataRestored'));
                  }}
                >
                  <RotateCcw size={14} /> {t('resetDemoData')}
                </button>
              </div>
            </div>

            <div className="card card-pad form-grid">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Watch size={22} />
                <h2 style={{ margin: 0, fontSize: 17 }}>{t('androidWatchTitle')}</h2>
              </div>

              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                {t('androidWatchDesc')}
              </p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleEnableNotifications}
                >
                  <Bell size={16} />
                  {notifPerm === 'granted' ? t('sendTestNotif') : t('enableReminders')}
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={handleExportICS}
                  id="btn-export-ics"
                >
                  <Calendar size={16} />
                  <Download size={15} />
                  {t('downloadIcs')}
                </button>
              </div>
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
                  {t('deleteProfileTitle')} „{pendingDeleteProfile.name}“?
                </h2>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-icon"
                onClick={() => setProfileIdToDelete(null)}
                aria-label={t('close')}
              >
                <X size={18} />
              </button>
            </div>

            <div className="form-grid" style={{ gap: 12 }}>
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                {t('deleteProfileDesc')}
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
                  <span>{t('deleteProfileSchedule')}</span>
                  <strong>{pendingDeleteSummary.scheduleItems}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t('deleteProfileTemplates')}</span>
                  <strong>{pendingDeleteSummary.weeklyTemplates}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t('deleteProfileInbox')}</span>
                  <strong>{pendingDeleteSummary.inboxItems}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{t('deleteProfileProjects')}</span>
                  <strong>{pendingDeleteSummary.projects}</strong>
                </div>
              </div>

              {pendingDeleteProfile.id === activeProfile.id && (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {t('deleteProfileActiveNote')}
                </p>
              )}

              <p style={{ margin: 0, fontSize: 12.5, color: 'var(--accent-coral)', fontWeight: 600 }}>
                {t('irreversibleWarning')}
              </p>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setProfileIdToDelete(null)}
                >
                  {t('cancel')}
                </button>
                <button
                  type="button"
                  className="btn btn-danger-solid"
                  onClick={() => {
                    const name = pendingDeleteProfile.name;
                    onDeleteProfile(pendingDeleteProfile.id);
                    setProfileIdToDelete(null);
                    showToast(
                      lang === 'en' ? `Profile "${name}" removed.` : `Profil „${name}“ byl odebrán.`
                    );
                  }}
                >
                  <Trash2 size={15} /> {t('removeProfileBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
