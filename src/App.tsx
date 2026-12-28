import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  FolderKanban,
  Globe,
  Inbox,
  Lock,
  LogIn,
  Mic,
  Moon,
  Plus,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Unlock,
} from 'lucide-react';
import type {
  AppTab,
  FamilyProfile,
  InboxItem,
  Project,
  ScheduleItem,
  WeeklyTemplateItem,
} from './types/models';
import { useWorkspaceStore } from './store/useWorkspaceStore';
import { useAiPlannerStore } from './store/useAiPlannerStore';
import {
  completeLearningSession,
  deleteProfile,
  ensureWeekMaterialized,
  generateId,
  rolloverUnfinishedItems,
  scheduleInboxItem,
  syncTemplateToWeek,
  toggleScheduleItemDone,
  upsertProfile,
  upsertProject,
} from './store/workspaceLogic';
import {
  addDays,
  getDayOfWeek,
  getTodayISO,
  getWeekStartISO,
  parseDateISO,
  parseSuggestedTime,
} from './utils/dates';
import { sendScheduleNotification } from './utils/notifications';
import { useI18n } from './i18n/I18nContext';
import { ProfileAvatar } from './components/ProfileAvatar';
import { ScheduleView } from './components/ScheduleView';
import { ScheduleItemModal } from './components/ScheduleItemModal';
import { LearningCheckInModal } from './components/LearningCheckInModal';
import { FocusTimerModal } from './components/FocusTimerModal';
import { InboxView } from './components/InboxView';
import { ProjectsView } from './components/ProjectsView';
import { SettingsAndFamilyView, type SettingsSubTab } from './components/SettingsAndFamilyView';
import { AiPlannerView } from './components/AiPlannerView';
import {
  PrintPdfModal,
  PrintSheetContent,
  type PrintPdfConfig,
} from './components/PrintPdfModal';
import { PinLockModal } from './components/PinLockModal';

export default function App() {
  const { t, lang, setLang } = useI18n();
  const {
    state,
    activeProfile,
    updateState,
    user,
    isFirebaseConfigured,
    syncStatus,
    syncError,
    signInWithGoogle,
    signOutUser,
    resetDemoData,
  } = useWorkspaceStore();

  const aiStore = useAiPlannerStore(user);

  const todayISO = getTodayISO();
  const [activeTab, setActiveTab] = useState<AppTab>('schedule');
  const [settingsSubTab, setSettingsSubTab] = useState<SettingsSubTab>('template');
  const [authToast, setAuthToast] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(todayISO);
  const [autoStartDictation, setAutoStartDictation] = useState(false);

  // Modály
  const [itemModal, setItemModal] = useState<{
    open: boolean;
    date: string;
    bandId: string;
    existing: ScheduleItem | null;
  }>({ open: false, date: todayISO, bandId: 'morning', existing: null });

  const [learningModalItem, setLearningModalItem] = useState<ScheduleItem | null>(null);
  const [focusModalItem, setFocusModalItem] = useState<ScheduleItem | null>(null);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pendingProfileAfterPin, setPendingProfileAfterPin] = useState<string | null>(null);

  const [printConfig, setPrintConfig] = useState<PrintPdfConfig>(() => {
    const now = parseDateISO(todayISO);
    return {
      period: 'week',
      includeRoutinesInMonth: false,
      styleMode: activeProfile.mode,
      weekStartISO: getWeekStartISO(todayISO),
      monthYear: now.getFullYear(),
      monthIndex: now.getMonth(),
    };
  });

  // Synchronizace data-theme na dokumentu
  useEffect(() => {
    const resolvedTheme =
      activeProfile.mode === 'child' ? 'kids-playful' : activeProfile.theme;
    document.documentElement.setAttribute('data-theme', resolvedTheme);
  }, [activeProfile.mode, activeProfile.theme]);

  const effectiveTab: AppTab = state.kidLockActive ? 'schedule' : activeTab;
  const primaryAdultProfile =
    state.profiles.find((p) => p.mode === 'adult') ?? state.profiles[0];

  const userDisplayName = user?.displayName || user?.email?.split('@')[0] || primaryAdultProfile.name;
  const userInitials = userDisplayName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleAccountButtonClick = () => {
    if (!user) {
      if (isFirebaseConfigured) {
        signInWithGoogle().catch((err) => {
          const message =
            err instanceof Error ? err.message : 'Přihlášení přes Google se nezdařilo.';
          setAuthToast(message);
          window.setTimeout(() => setAuthToast(null), 4500);
        });
      } else {
        setSettingsSubTab('sync');
        setActiveTab('settings');
      }
      return;
    }

    // Po přihlášení přepne přímo na profil uživatele (dospělý profil)
    if (activeProfile.id !== primaryAdultProfile.id) {
      if (state.kidLockActive) {
        setPendingProfileAfterPin(primaryAdultProfile.id);
        setPinModalOpen(true);
        return;
      }
      updateState((prev) => ({ ...prev, activeProfileId: primaryAdultProfile.id }));
      setActiveTab('schedule');
      return;
    }

    // Pokud už je na svém profilu, otevře přehled účtu / synchronizace (nebo zpět na rozvrh)
    if (effectiveTab === 'settings' && settingsSubTab === 'sync') {
      setActiveTab('schedule');
    } else {
      setSettingsSubTab('sync');
      setActiveTab('settings');
    }
  };

  const openPdfModal = () => {
    const base = parseDateISO(selectedDate);
    setPrintConfig((prev) => ({
      ...prev,
      styleMode: activeProfile.mode,
      weekStartISO: getWeekStartISO(selectedDate),
      monthYear: base.getFullYear(),
      monthIndex: base.getMonth(),
    }));
    setPdfModalOpen(true);
  };

  // Lehký minutový hlídač připomínek (zrcadlí se přes Android notifikace na hodinky)
  const notifiedIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!state.notificationsEnabled) return;
    const checkReminders = () => {
      const now = new Date();
      const currentH = now.getHours();
      const currentM = now.getMinutes();
      const today = getTodayISO();

      for (const item of state.scheduleItems) {
        if (item.date !== today || item.status !== 'todo') continue;
        if (notifiedIdsRef.current.has(item.id)) continue;
        const parsed = parseSuggestedTime(item.suggestedTimeLabel);
        if (!parsed) continue;
        if (parsed.hours === currentH && parsed.minutes === currentM) {
          notifiedIdsRef.current.add(item.id);
          sendScheduleNotification({
            title: `${item.title} (${item.recommendedMinutes} min)`,
            body: item.note || 'Čas na naplánovaný blok v Živém Rozvrhu.',
            launchUrl: item.launchUrl,
          });
        }
      }
    };

    const interval = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(interval);
  }, [state.notificationsEnabled, state.scheduleItems]);

  const handleEnsureWeek = useCallback(
    (weekStartISO: string) => {
      updateState((prev) => ensureWeekMaterialized(prev, activeProfile.id, weekStartISO));
    },
    [activeProfile.id, updateState]
  );

  const handleRequestProfileSwitch = (profileId: string) => {
    if (profileId === activeProfile.id) return;
    if (state.kidLockActive) {
      setPendingProfileAfterPin(profileId);
      setPinModalOpen(true);
      return;
    }
    updateState((prev) => ({ ...prev, activeProfileId: profileId }));
  };

  const handleToggleDone = (item: ScheduleItem) => {
    updateState((prev) => toggleScheduleItemDone(prev, item.id));
  };

  const handleSaveScheduleItem = (
    payload: {
      id?: string;
      date: string;
      bandId: string;
      title: string;
      iconKey: ScheduleItem['iconKey'];
      color: ScheduleItem['color'];
      projectId?: string;
      launchUrl?: string;
      launchLabel?: string;
      note?: string;
      recommendedMinutes: number;
      suggestedTimeLabel?: string;
      isRoutine: boolean;
      isReview: boolean;
    },
    alsoAddToTemplate: boolean
  ) => {
    updateState((prev) => {
      const exists = payload.id
        ? prev.scheduleItems.some((i) => i.id === payload.id)
        : false;

      const scheduleItems = exists
        ? prev.scheduleItems.map((i) =>
            i.id === payload.id
              ? {
                  ...i,
                  date: payload.date,
                  bandId: payload.bandId,
                  title: payload.title,
                  iconKey: payload.iconKey,
                  color: payload.color,
                  projectId: payload.projectId,
                  launchUrl: payload.launchUrl,
                  launchLabel: payload.launchLabel,
                  note: payload.note,
                  recommendedMinutes: payload.recommendedMinutes,
                  suggestedTimeLabel: payload.suggestedTimeLabel,
                  isRoutine: payload.isRoutine,
                  isReview: payload.isReview,
                }
              : i
          )
        : [
            ...prev.scheduleItems,
            {
              id: generateId('sched'),
              profileId: activeProfile.id,
              date: payload.date,
              bandId: payload.bandId,
              order: prev.scheduleItems.length + 1,
              projectId: payload.projectId,
              title: payload.title,
              iconKey: payload.iconKey,
              color: payload.color,
              launchUrl: payload.launchUrl,
              launchLabel: payload.launchLabel,
              note: payload.note,
              recommendedMinutes: payload.recommendedMinutes,
              suggestedTimeLabel: payload.suggestedTimeLabel,
              status: 'todo' as const,
              isRoutine: payload.isRoutine,
              isReview: payload.isReview,
              reviewStep: payload.isReview ? 1 : undefined,
            },
          ];

      let weeklyTemplates = prev.weeklyTemplates;
      if (alsoAddToTemplate && !exists) {
        const newTpl: WeeklyTemplateItem = {
          id: generateId('tpl'),
          profileId: activeProfile.id,
          dayOfWeek: getDayOfWeek(payload.date),
          bandId: payload.bandId,
          title: payload.title,
          iconKey: payload.iconKey,
          color: payload.color,
          projectId: payload.projectId,
          launchUrl: payload.launchUrl,
          launchLabel: payload.launchLabel,
          recommendedMinutes: payload.recommendedMinutes,
          suggestedTimeLabel: payload.suggestedTimeLabel,
          isRoutine: payload.isRoutine,
          active: true,
        };
        weeklyTemplates = [...weeklyTemplates, newTpl];
      }

      return {
        ...prev,
        scheduleItems,
        weeklyTemplates,
        updatedAt: new Date().toISOString(),
      };
    });

    setItemModal((prev) => ({ ...prev, open: false, existing: null }));
  };

  const handleDeleteScheduleItem = (itemId: string) => {
    updateState((prev) => ({
      ...prev,
      scheduleItems: prev.scheduleItems.filter((i) => i.id !== itemId),
      updatedAt: new Date().toISOString(),
    }));
    setItemModal((prev) => ({ ...prev, open: false, existing: null }));
  };

  const handleScheduleProjectBlock = (project: Project, isReview: boolean) => {
    const defaultBand =
      activeProfile.timeBands[Math.min(2, activeProfile.timeBands.length - 1)]?.id ?? 'afternoon';
    updateState((prev) => ({
      ...prev,
      scheduleItems: [
        ...prev.scheduleItems,
        {
          id: generateId(isReview ? 'review' : 'sched'),
          profileId: activeProfile.id,
          date: todayISO,
          bandId: defaultBand,
          order: prev.scheduleItems.length + 1,
          projectId: project.id,
          title: isReview ? `Opakování: ${project.title}` : project.title,
          iconKey: isReview ? 'brain' : project.iconKey,
          color: project.color,
          launchUrl: project.launchUrl,
          launchLabel: project.launchLabel,
          note: project.lastBookmarkNote,
          recommendedMinutes: isReview ? 15 : project.defaultMinutes,
          status: 'todo',
          isRoutine: false,
          isReview,
          reviewStep: isReview ? project.spacedRepetition.stage + 1 : undefined,
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
    setSelectedDate(todayISO);
    setActiveTab('schedule');
  };

  const activeInboxCount = useMemo(
    () => state.inboxItems.filter((i) => i.profileId === activeProfile.id).length,
    [state.inboxItems, activeProfile.id]
  );

  const dueReviewsCount = useMemo(
    () =>
      state.projects.filter(
        (p) =>
          p.profileId === activeProfile.id &&
          p.isLearning &&
          p.spacedRepetition.enabled &&
          p.spacedRepetition.nextReviewDate &&
          p.spacedRepetition.nextReviewDate <= todayISO
      ).length,
    [state.projects, activeProfile.id, todayISO]
  );

  const learningModalProject = learningModalItem?.projectId
    ? state.projects.find((p) => p.id === learningModalItem.projectId) ?? null
    : null;

  const isKids = activeProfile.mode === 'child';
  const pendingAiCount = useMemo(
    () => aiStore.activeSession.proposals.filter((p) => p.status === 'pending').length,
    [aiStore.activeSession.proposals]
  );

  const openQuickAiMic = () => {
    if (state.kidLockActive) return;
    setAutoStartDictation(true);
    setActiveTab('planner');
  };

  return (
    <>
      <div className="app-shell">
        {/* ==================== DESKTOP SIDEBAR ==================== */}
        <aside className="sidebar" aria-label={t('navigation')}>
          <div className="brand-lockup">
            <img
              src={`${import.meta.env.BASE_URL}pwa-icon.svg`}
              alt={t('brandTitle')}
              className="brand-mark"
            />
            <div>
              <p className="brand-title">{t('brandTitle')}</p>
              <p className="brand-sub">{t('brandSub')}</p>
            </div>
          </div>

          <div className="profile-switcher">
            <p className="section-micro-label">{t('familyProfiles')}</p>
            {state.profiles.map((prof) => {
              const isActive = prof.id === activeProfile.id;
              return (
                <button
                  key={prof.id}
                  type="button"
                  className={`profile-pill-btn ${isActive ? 'active' : ''}`}
                  onClick={() => handleRequestProfileSwitch(prof.id)}
                  id={`profile-btn-${prof.id}`}
                >
                  <span
                    className={`profile-avatar accent-${prof.avatarColor}`}
                    style={{ background: 'var(--item-accent-bg)' }}
                  >
                    <ProfileAvatar icon={prof.avatarIcon} emoji={prof.avatarEmoji} size={19} />
                  </span>
                  <span className="profile-meta">
                    <span className="profile-name">{prof.name}</span>
                    <span className="profile-age">
                      {prof.ageLabel || (prof.mode === 'adult' ? t('adult') : t('child'))}
                    </span>
                  </span>
                  {state.kidLockActive && !isActive && <Lock size={13} />}
                </button>
              );
            })}
          </div>

          {!state.kidLockActive ? (
            <nav className="nav-list" aria-label={t('navigation')}>
              <p className="section-micro-label">{t('navigation')}</p>
              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'schedule' ? 'active' : ''}`}
                onClick={() => setActiveTab('schedule')}
                id="nav-schedule"
              >
                <CalendarDays size={18} />
                <span>{t('navSchedule')}</span>
              </button>

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'planner' ? 'active' : ''}`}
                onClick={() => setActiveTab('planner')}
                id="nav-planner"
              >
                <Sparkles size={18} />
                <span>{t('navPlanner')}</span>
                {pendingAiCount > 0 && <span className="nav-badge">{pendingAiCount}</span>}
              </button>

              {!isKids && (
                <>
                  <button
                    type="button"
                    className={`nav-item-btn ${activeTab === 'inbox' ? 'active' : ''}`}
                    onClick={() => setActiveTab('inbox')}
                    id="nav-inbox"
                  >
                    <Inbox size={18} />
                    <span>{t('navInbox')}</span>
                    {activeInboxCount > 0 && <span className="nav-badge">{activeInboxCount}</span>}
                  </button>

                  <button
                    type="button"
                    className={`nav-item-btn ${activeTab === 'projects' ? 'active' : ''}`}
                    onClick={() => setActiveTab('projects')}
                    id="nav-projects"
                  >
                    <FolderKanban size={18} />
                    <span>{t('navProjects')}</span>
                    {dueReviewsCount > 0 && <span className="nav-badge">{dueReviewsCount}</span>}
                  </button>
                </>
              )}

              <button
                type="button"
                className={`nav-item-btn ${activeTab === 'settings' ? 'active' : ''}`}
                onClick={() => {
                  setSettingsSubTab('template');
                  setActiveTab('settings');
                }}
                id="nav-settings"
              >
                <SlidersHorizontal size={18} />
                <span>{t('navSettings')}</span>
              </button>
            </nav>
          ) : (
            <div className="bookmark-box" style={{ fontSize: 13 }}>
              <strong>{t('kidLockTitle')}</strong>
              <p style={{ margin: '6px 0 10px' }}>{t('kidLockDesc')}</p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                style={{ width: '100%' }}
                onClick={() => setPinModalOpen(true)}
              >
                <Unlock size={14} /> {t('unlockPin')}
              </button>
            </div>
          )}

          <div className="sidebar-footer">
            {user ? (
              <button
                type="button"
                className="account-btn"
                onClick={handleAccountButtonClick}
                id="btn-account-sidebar"
                title={
                  activeProfile.id !== primaryAdultProfile.id
                    ? `${t('switchToProfile')} ${primaryAdultProfile.name}`
                    : t('googleAccountSettings')
                }
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={userDisplayName}
                    className="account-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <span className="account-avatar">{userInitials || 'U'}</span>
                )}
                <span className="profile-meta">
                  <span className="profile-name">{userDisplayName}</span>
                  <span className="profile-age">
                    {activeProfile.id !== primaryAdultProfile.id
                      ? `${t('switchToShort')} ${primaryAdultProfile.name}`
                      : syncStatus === 'synced'
                        ? t('syncedAccount')
                        : t('googleAccount')}
                  </span>
                </span>
                <span
                  className={`sync-dot ${
                    syncStatus === 'local' ? 'local' : syncStatus === 'error' ? 'error' : ''
                  }`}
                />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={handleAccountButtonClick}
                id="btn-account-sidebar"
              >
                <LogIn size={14} /> {t('signInGoogle')}
              </button>
            )}

            {/* Globální přepínač jazyka CZ / EN */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 12, color: 'var(--ink-secondary)' }}>
                <Globe size={13} /> {t('languageLabel')}
              </span>
              <div className="lang-toggle-row" role="group" aria-label={t('languageLabel')}>
                <button
                  type="button"
                  id="btn-lang-cs"
                  className={`lang-toggle-btn ${lang === 'cs' ? 'active' : ''}`}
                  onClick={() => setLang('cs')}
                >
                  CZ
                </button>
                <button
                  type="button"
                  id="btn-lang-en"
                  className={`lang-toggle-btn ${lang === 'en' ? 'active' : ''}`}
                  onClick={() => setLang('en')}
                >
                  EN
                </button>
              </div>
            </div>

            {!isKids && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() =>
                  updateState((prev) =>
                    upsertProfile(prev, {
                      ...activeProfile,
                      theme:
                        activeProfile.theme === 'minimal-dark'
                          ? 'minimal-light'
                          : 'minimal-dark',
                    })
                  )
                }
                id="btn-toggle-theme"
              >
                {activeProfile.theme === 'minimal-dark' ? (
                  <>
                    <Sun size={14} /> {t('lightMode')}
                  </>
                ) : (
                  <>
                    <Moon size={14} /> {t('darkMode')}
                  </>
                )}
              </button>
            )}

            {!user && (
              <div className="sync-chip">
                <span
                  className={`sync-dot ${
                    syncStatus === 'local' ? 'local' : syncStatus === 'error' ? 'error' : ''
                  }`}
                />
                <span>
                  {syncStatus === 'offline' ? t('offlineMode') : t('localPwaMode')}
                </span>
              </div>
            )}
          </div>
        </aside>

        {/* ==================== MAIN COLUMN ==================== */}
        <div className="main-column">
          {/* MOBILE TOP BAR */}
          <header className="mobile-topbar">
            <div className="mobile-profile-strip" aria-label={t('familyProfiles')}>
              {state.profiles.map((prof) => {
                const isActive = prof.id === activeProfile.id;
                return (
                  <button
                    key={prof.id}
                    type="button"
                    className={`mobile-profile-chip ${isActive ? 'active' : ''}`}
                    onClick={() => handleRequestProfileSwitch(prof.id)}
                  >
                    <ProfileAvatar icon={prof.avatarIcon} emoji={prof.avatarEmoji} size={18} />
                    <span>{prof.name}</span>
                  </button>
                );
              })}
            </div>

            <div className="mobile-topbar-actions">
              {state.kidLockActive ? (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => setPinModalOpen(true)}
                  aria-label={t('unlockPin')}
                >
                  <Unlock size={14} /> PIN
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className="btn btn-sm btn-ghost"
                    style={{ padding: '4px 7px', fontSize: 11.5, fontWeight: 800 }}
                    onClick={() => setLang(lang === 'cs' ? 'en' : 'cs')}
                    aria-label={t('languageLabel')}
                    id="btn-lang-mobile"
                  >
                    {lang === 'cs' ? 'EN' : 'CZ'}
                  </button>

                  <button
                    type="button"
                    className={`mobile-account-btn ${user ? 'signed-in' : ''}`}
                    onClick={handleAccountButtonClick}
                    id="btn-account-mobile"
                    aria-label={
                      user
                        ? `${t('switchToProfile')} ${primaryAdultProfile.name}`
                        : t('signInGoogle')
                    }
                    title={
                      user
                        ? activeProfile.id !== primaryAdultProfile.id
                          ? `${t('switchToShort')} ${primaryAdultProfile.name}`
                          : userDisplayName
                        : t('signInGoogle')
                    }
                  >
                    {user ? (
                      user.photoURL ? (
                        <img
                          src={user.photoURL}
                          alt={userDisplayName}
                          className="account-avatar"
                          style={{ width: 26, height: 26 }}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="account-avatar" style={{ width: 26, height: 26, fontSize: 11 }}>
                          {userInitials || 'U'}
                        </span>
                      )
                    ) : (
                      <>
                        <LogIn size={14} />
                        <span>{t('accountShort')}</span>
                      </>
                    )}
                  </button>

                  {!isKids && (
                    <button
                      type="button"
                      className="btn btn-icon btn-ghost"
                      style={{ width: 32, height: 32 }}
                      onClick={() =>
                        updateState((prev) =>
                          upsertProfile(prev, {
                            ...activeProfile,
                            theme:
                              activeProfile.theme === 'minimal-dark'
                                ? 'minimal-light'
                                : 'minimal-dark',
                          })
                        )
                      }
                      aria-label={t('darkMode')}
                    >
                      {activeProfile.theme === 'minimal-dark' ? (
                        <Sun size={17} />
                      ) : (
                        <Moon size={17} />
                      )}
                    </button>
                  )}
                </>
              )}
            </div>
          </header>

          <main className="page-container">
            {authToast && (
              <div
                className="rollover-banner"
                style={{ background: 'var(--accent-coral-bg)', marginBottom: 16 }}
                role="alert"
              >
                <span className="rollover-text">{authToast}</span>
              </div>
            )}
            {effectiveTab === 'schedule' && (
              <ScheduleView
                key={activeProfile.id}
                profile={activeProfile}
                projects={state.projects}
                scheduleItems={state.scheduleItems}
                kidLockActive={state.kidLockActive}
                selectedDate={selectedDate}
                onSelectDate={setSelectedDate}
                onEnsureWeek={handleEnsureWeek}
                onToggleDone={handleToggleDone}
                onOpenLearningCheckIn={(item) => setLearningModalItem(item)}
                onOpenFocusTimer={(item) => setFocusModalItem(item)}
                onOpenCreateModal={(dateISO, bandId) =>
                  setItemModal({ open: true, date: dateISO, bandId, existing: null })
                }
                onOpenEditModal={(item) =>
                  setItemModal({
                    open: true,
                    date: item.date,
                    bandId: item.bandId,
                    existing: item,
                  })
                }
                onOpenPdfModal={openPdfModal}
                onRolloverYesterday={(target) =>
                  updateState((prev) =>
                    rolloverUnfinishedItems(
                      prev,
                      activeProfile.id,
                      addDays(todayISO, -1),
                      target,
                      todayISO
                    )
                  )
                }
              />
            )}

            {effectiveTab === 'planner' && !state.kidLockActive && (
              <AiPlannerView
                state={state}
                activeProfile={activeProfile}
                aiSettings={aiStore.aiSettings}
                sessions={aiStore.sessions}
                activeSession={aiStore.activeSession}
                quota={aiStore.quota}
                lastUndoSnapshot={aiStore.lastUndoSnapshot}
                autoStartDictation={autoStartDictation}
                onAutoStartConsumed={() => setAutoStartDictation(false)}
                onUpdateAiSettings={aiStore.updateAiSettings}
                onCreateNewSession={aiStore.createNewSession}
                onSelectSession={aiStore.selectSession}
                onDeleteSession={aiStore.deleteSession}
                onAppendTurn={aiStore.appendTurn}
                onUpdateProposal={aiStore.updateProposal}
                onMarkProposalsStatus={aiStore.markProposalsStatus}
                onClearPendingProposals={aiStore.clearPendingProposals}
                onSetQuota={aiStore.setQuota}
                onApplyWorkspaceState={(nextState, stateBefore, appliedCount) => {
                  aiStore.recordUndoSnapshot(stateBefore, appliedCount);
                  updateState(() => nextState);
                }}
                onUndoLastApply={() => {
                  if (!aiStore.lastUndoSnapshot) return;
                  const restored = aiStore.lastUndoSnapshot.stateBefore;
                  updateState(() => ({
                    ...restored,
                    updatedAt: new Date().toISOString(),
                  }));
                  aiStore.clearUndoSnapshot();
                }}
                onOpenAiSettings={() => {
                  setSettingsSubTab('sync');
                  setActiveTab('settings');
                }}
              />
            )}

            {effectiveTab === 'inbox' && !state.kidLockActive && (
              <InboxView
                profile={activeProfile}
                projects={state.projects}
                inboxItems={state.inboxItems}
                onAddInboxItem={(item: Omit<InboxItem, 'id' | 'createdAt'>) =>
                  updateState((prev) => ({
                    ...prev,
                    inboxItems: [
                      { ...item, id: generateId('inbox'), createdAt: todayISO },
                      ...prev.inboxItems,
                    ],
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onScheduleInboxItem={(inboxId, dateISO, bandId) =>
                  updateState((prev) => scheduleInboxItem(prev, inboxId, dateISO, bandId))
                }
                onDeleteInboxItem={(inboxId) =>
                  updateState((prev) => ({
                    ...prev,
                    inboxItems: prev.inboxItems.filter((i) => i.id !== inboxId),
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            )}

            {effectiveTab === 'projects' && !state.kidLockActive && (
              <ProjectsView
                profile={activeProfile}
                projects={state.projects}
                onToggleProfileDeadlines={(enabled) =>
                  updateState((prev) =>
                    upsertProfile(prev, { ...activeProfile, deadlinesEnabled: enabled })
                  )
                }
                onSaveProject={(proj) => updateState((prev) => upsertProject(prev, proj))}
                onDeleteProject={(projectId) =>
                  updateState((prev) => ({
                    ...prev,
                    projects: prev.projects.filter((p) => p.id !== projectId),
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onScheduleProjectBlock={handleScheduleProjectBlock}
              />
            )}

            {effectiveTab === 'settings' && !state.kidLockActive && (
              <SettingsAndFamilyView
                key={settingsSubTab}
                initialSubTab={settingsSubTab}
                state={state}
                activeProfile={activeProfile}
                selectedDate={selectedDate}
                user={user}
                isFirebaseConfigured={isFirebaseConfigured}
                syncStatus={syncStatus}
                syncError={syncError}
                aiSettings={aiStore.aiSettings}
                onUpdateAiSettings={aiStore.updateAiSettings}
                onSignIn={signInWithGoogle}
                onSignOut={signOutUser}
                onSelectProfile={(id) =>
                  updateState((prev) => ({ ...prev, activeProfileId: id }))
                }
                onSaveProfile={(profile: FamilyProfile) =>
                  updateState((prev) => upsertProfile(prev, profile))
                }
                onDeleteProfile={(profileId) =>
                  updateState((prev) => deleteProfile(prev, profileId))
                }
                onUpdateParentPin={(newPin) =>
                  updateState((prev) => ({
                    ...prev,
                    parentPin: newPin,
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onActivateKidLock={(childProfileId) => {
                  updateState((prev) => ({
                    ...prev,
                    activeProfileId: childProfileId,
                    kidLockActive: true,
                    updatedAt: new Date().toISOString(),
                  }));
                  setActiveTab('schedule');
                }}
                onAddTemplateItems={(items) =>
                  updateState((prev) => ({
                    ...prev,
                    weeklyTemplates: [...prev.weeklyTemplates, ...items],
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onToggleTemplateItem={(id) =>
                  updateState((prev) => ({
                    ...prev,
                    weeklyTemplates: prev.weeklyTemplates.map((tItem) =>
                      tItem.id === id ? { ...tItem, active: !tItem.active } : tItem
                    ),
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onDeleteTemplateItem={(id) =>
                  updateState((prev) => ({
                    ...prev,
                    weeklyTemplates: prev.weeklyTemplates.filter((tItem) => tItem.id !== id),
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onCopyTemplateDay={(sourceDay, targetDays, overwrite) =>
                  updateState((prev) => {
                    const sourceItems = prev.weeklyTemplates.filter(
                      (tItem) =>
                        tItem.profileId === activeProfile.id && tItem.dayOfWeek === sourceDay
                    );
                    const targetSet = new Set(targetDays.filter((d) => d !== sourceDay));
                    if (sourceItems.length === 0 || targetSet.size === 0) return prev;
                    const baseTemplates = overwrite
                      ? prev.weeklyTemplates.filter(
                          (tItem) =>
                            !(
                              tItem.profileId === activeProfile.id &&
                              targetSet.has(tItem.dayOfWeek)
                            )
                        )
                      : prev.weeklyTemplates;
                    const copies: WeeklyTemplateItem[] = [];
                    for (const day of targetSet) {
                      for (const item of sourceItems) {
                        copies.push({
                          ...item,
                          id: generateId('tpl'),
                          dayOfWeek: day,
                        });
                      }
                    }
                    return {
                      ...prev,
                      weeklyTemplates: [...baseTemplates, ...copies],
                      updatedAt: new Date().toISOString(),
                    };
                  })
                }
                onApplyTemplateToCurrentWeek={() =>
                  updateState((prev) =>
                    syncTemplateToWeek(prev, activeProfile.id, getWeekStartISO(selectedDate))
                  )
                }
                onToggleNotifications={(enabled) =>
                  updateState((prev) => ({
                    ...prev,
                    notificationsEnabled: enabled,
                    updatedAt: new Date().toISOString(),
                  }))
                }
                onOpenPdfModal={openPdfModal}
                onResetDemoData={resetDemoData}
              />
            )}
          </main>
        </div>

        {/* RYCHLÉ PLOVOUCÍ TLAČÍTKO MIKROFONU AI Z ROZVRHU */}
        {!state.kidLockActive && effectiveTab === 'schedule' && (
          <button
            type="button"
            className="fab-ai-mic no-print"
            onClick={openQuickAiMic}
            aria-label={t('quickAiMicLabel')}
            title={t('quickAiMicLabel')}
            id="btn-fab-ai-mic"
          >
            <Mic size={19} />
            <span>{t('navPlanner')}</span>
          </button>
        )}

        {/* MOBILE FLOATING QUICK ADD */}
        {!state.kidLockActive && effectiveTab === 'schedule' && (
          <button
            type="button"
            className="fab-mobile no-print"
            onClick={() =>
              setItemModal({
                open: true,
                date: selectedDate,
                bandId: activeProfile.timeBands[0]?.id ?? 'morning',
                existing: null,
              })
            }
            aria-label={t('addBlockAria')}
          >
            <Plus size={24} />
          </button>
        )}

        {/* MOBILE BOTTOM NAVIGATION */}
        {!state.kidLockActive && (
          <nav className="bottom-nav" aria-label={t('navigation')}>
            <button
              type="button"
              className={`bottom-nav-btn ${activeTab === 'schedule' ? 'active' : ''}`}
              onClick={() => setActiveTab('schedule')}
            >
              <CalendarDays size={20} />
              <span>{t('navSchedule')}</span>
            </button>

            <button
              type="button"
              className={`bottom-nav-btn ${activeTab === 'planner' ? 'active' : ''}`}
              onClick={() => setActiveTab('planner')}
            >
              <Sparkles size={20} />
              <span>AI</span>
              {pendingAiCount > 0 && (
                <span className="bottom-nav-dot">{pendingAiCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`bottom-nav-btn ${activeTab === 'inbox' ? 'active' : ''}`}
              onClick={() => setActiveTab('inbox')}
              disabled={isKids}
              style={isKids ? { opacity: 0.35 } : undefined}
            >
              <Inbox size={20} />
              <span>{t('navInbox')}</span>
              {!isKids && activeInboxCount > 0 && (
                <span className="bottom-nav-dot">{activeInboxCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`bottom-nav-btn ${activeTab === 'projects' ? 'active' : ''}`}
              onClick={() => setActiveTab('projects')}
              disabled={isKids}
              style={isKids ? { opacity: 0.35 } : undefined}
            >
              <FolderKanban size={20} />
              <span>{t('navProjectsShort')}</span>
              {!isKids && dueReviewsCount > 0 && (
                <span className="bottom-nav-dot">{dueReviewsCount}</span>
              )}
            </button>

            <button
              type="button"
              className={`bottom-nav-btn ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => setActiveTab('settings')}
            >
              <SlidersHorizontal size={20} />
              <span>{t('navSettingsShort')}</span>
            </button>
          </nav>
        )}
      </div>

      {/* ==================== MODÁLY ==================== */}
      {itemModal.open && (
        <ScheduleItemModal
          profile={activeProfile}
          projects={state.projects}
          initialDate={itemModal.date}
          initialBandId={itemModal.bandId}
          existingItem={itemModal.existing}
          onClose={() => setItemModal((prev) => ({ ...prev, open: false, existing: null }))}
          onSave={handleSaveScheduleItem}
          onDelete={handleDeleteScheduleItem}
        />
      )}

      {learningModalItem && learningModalProject && (
        <LearningCheckInModal
          profile={activeProfile}
          item={learningModalItem}
          project={learningModalProject}
          onClose={() => setLearningModalItem(null)}
          onComplete={(params) => {
            updateState((prev) => completeLearningSession(prev, params));
            setLearningModalItem(null);
          }}
        />
      )}

      {focusModalItem && (
        <FocusTimerModal
          item={focusModalItem}
          isKids={isKids}
          onClose={() => setFocusModalItem(null)}
          onComplete={(item, elapsedMinutes) => {
            const linkedProj = item.projectId
              ? state.projects.find((p) => p.id === item.projectId)
              : undefined;
            setFocusModalItem(null);
            if (!isKids && linkedProj?.isLearning) {
              setLearningModalItem({ ...item, actualMinutes: elapsedMinutes });
            } else {
              updateState((prev) => toggleScheduleItemDone(prev, item.id, elapsedMinutes));
            }
          }}
        />
      )}

      {pdfModalOpen && (
        <PrintPdfModal
          profile={activeProfile}
          projects={state.projects}
          scheduleItems={state.scheduleItems}
          weeklyTemplates={state.weeklyTemplates}
          selectedDate={selectedDate}
          config={printConfig}
          onChangeConfig={setPrintConfig}
          onClose={() => setPdfModalOpen(false)}
        />
      )}

      {pinModalOpen && (
        <PinLockModal
          expectedPin={state.parentPin}
          onUnlock={() => {
            setPinModalOpen(false);
            updateState((prev) => ({
              ...prev,
              kidLockActive: false,
              activeProfileId: pendingProfileAfterPin ?? prev.profiles[0].id,
              updatedAt: new Date().toISOString(),
            }));
            setPendingProfileAfterPin(null);
          }}
          onClose={() => {
            setPinModalOpen(false);
            setPendingProfileAfterPin(null);
          }}
        />
      )}

      {/* ==================== TISKOVÁ VRSTVA PRO PDF NA LEDNIČKU ==================== */}
      <div className="print-only-root" aria-hidden="true">
        <PrintSheetContent
          profile={activeProfile}
          projects={state.projects}
          scheduleItems={state.scheduleItems}
          weeklyTemplates={state.weeklyTemplates}
          config={printConfig}
        />
      </div>
    </>
  );
}
