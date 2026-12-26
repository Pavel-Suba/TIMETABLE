import { useEffect, useMemo, useState } from 'react';
import {
  Brain,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Pencil,
  Play,
  Plus,
  Printer,
  RefreshCw,
  Star,
} from 'lucide-react';
import type { FamilyProfile, Project, ScheduleItem } from '../types/models';
import {
  addDays,
  formatDuration,
  formatShortDayMonth,
  getDayOfWeek,
  getTodayISO,
  getWeekDates,
  getWeekStartISO,
} from '../utils/dates';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';

interface ScheduleViewProps {
  profile: FamilyProfile;
  projects: Project[];
  scheduleItems: ScheduleItem[];
  kidLockActive: boolean;
  selectedDate: string;
  onSelectDate: (dateISO: string) => void;
  onEnsureWeek: (weekStartISO: string) => void;
  onToggleDone: (item: ScheduleItem) => void;
  onOpenLearningCheckIn: (item: ScheduleItem) => void;
  onOpenFocusTimer: (item: ScheduleItem) => void;
  onOpenCreateModal: (dateISO: string, bandId: string) => void;
  onOpenEditModal: (item: ScheduleItem) => void;
  onOpenPdfModal: () => void;
  onRolloverYesterday: (target: 'today' | 'inbox') => void;
}

export function ScheduleView({
  profile,
  projects,
  scheduleItems,
  kidLockActive,
  selectedDate,
  onSelectDate,
  onEnsureWeek,
  onToggleDone,
  onOpenLearningCheckIn,
  onOpenFocusTimer,
  onOpenCreateModal,
  onOpenEditModal,
  onOpenPdfModal,
  onRolloverYesterday,
}: ScheduleViewProps) {
  const { t, lang, dayShort, formatDayDate, formatWeekRange, bandLabel, bandHint } = useI18n();
  const todayISO = getTodayISO();
  const yesterdayISO = addDays(todayISO, -1);
  const weekStartISO = getWeekStartISO(selectedDate);
  const weekDates = useMemo(() => getWeekDates(weekStartISO), [weekStartISO]);

  const [viewMode, setViewMode] = useState<'day' | 'week'>(() => {
    if (profile.mode === 'child') return 'day';
    return typeof window !== 'undefined' && window.innerWidth >= 1024 ? 'week' : 'day';
  });

  const activeViewMode = kidLockActive ? 'day' : viewMode;

  useEffect(() => {
    onEnsureWeek(weekStartISO);
  }, [weekStartISO, profile.id, onEnsureWeek]);

  const profileItems = useMemo(
    () => scheduleItems.filter((i) => i.profileId === profile.id),
    [scheduleItems, profile.id]
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const itemsByDate = useMemo(() => {
    const map = new Map<string, ScheduleItem[]>();
    for (const item of profileItems) {
      const list = map.get(item.date) ?? [];
      list.push(item);
      map.set(item.date, list);
    }
    return map;
  }, [profileItems]);

  const yesterdayUnfinishedCount = useMemo(
    () =>
      profileItems.filter(
        (i) => i.date === yesterdayISO && i.status === 'todo' && !i.isRoutine
      ).length,
    [profileItems, yesterdayISO]
  );

  const selectedDayItems = itemsByDate.get(selectedDate) ?? [];
  const selectedDayDone = selectedDayItems.filter((i) => i.status === 'done').length;
  const selectedDayMinutes = selectedDayItems.reduce(
    (sum, i) => sum + i.recommendedMinutes,
    0
  );
  const selectedDayDoneMinutes = selectedDayItems
    .filter((i) => i.status === 'done')
    .reduce((sum, i) => sum + i.recommendedMinutes, 0);

  // Dětské hvězdičky za aktuální týden
  const weekStarsEarned = useMemo(() => {
    const weekSet = new Set(weekDates);
    return profileItems
      .filter((i) => weekSet.has(i.date) && i.status === 'done')
      .reduce((sum, i) => sum + (i.starsEarned ?? 1), 0);
  }, [profileItems, weekDates]);

  const targetStars = profile.rewardConfig?.targetStars ?? 20;
  const starPercent = Math.min(100, Math.round((weekStarsEarned / Math.max(1, targetStars)) * 100));

  const isKids = profile.mode === 'child';
  const isPreschool = isKids && profile.childAgeGroup === 'preschool';

  const shiftWeek = (deltaWeeks: number) => {
    onSelectDate(addDays(selectedDate, deltaWeeks * 7));
  };

  const yesterdayBlockWord =
    yesterdayUnfinishedCount === 1
      ? t('blockOne')
      : yesterdayUnfinishedCount < 5
        ? t('blockFew')
        : t('blockMany');

  return (
    <section aria-label={t('scheduleTitle')}>
      <div className="page-header">
        <div>
          <h1 className="page-title">
            {isKids ? `${t('hiKid')}, ${profile.name}!` : t('scheduleTitle')}
          </h1>
          <p className="page-subtitle">
            {activeViewMode === 'week'
              ? formatWeekRange(weekStartISO)
              : formatDayDate(selectedDate)}
            {!isKids && ` · ${t('planned')} ${formatDuration(selectedDayMinutes)}`}
          </p>
        </div>

        <div className="toolbar-row">
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => shiftWeek(-1)}
              aria-label={t('prevWeek')}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onSelectDate(todayISO)}
            >
              {t('today')}
            </button>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => shiftWeek(1)}
              aria-label={t('nextWeek')}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {!kidLockActive && (
            <div className="pill-tabs" role="tablist" aria-label={t('navSchedule')}>
              <button
                type="button"
                role="tab"
                aria-selected={activeViewMode === 'day'}
                className={`pill-tab ${activeViewMode === 'day' ? 'active' : ''}`}
                onClick={() => setViewMode('day')}
              >
                {t('day')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeViewMode === 'week'}
                className={`pill-tab ${activeViewMode === 'week' ? 'active' : ''}`}
                onClick={() => setViewMode('week')}
              >
                {t('week')}
              </button>
            </div>
          )}

          {!kidLockActive && (
            <>
              <button
                type="button"
                className="btn"
                onClick={onOpenPdfModal}
                id="btn-open-pdf-export"
              >
                <Printer size={16} />
                <span>{t('pdfFridge')}</span>
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() =>
                  onOpenCreateModal(selectedDate, profile.timeBands[0]?.id ?? 'morning')
                }
                id="btn-add-block-header"
              >
                <Plus size={16} />
                <span>{t('addBlock')}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* DĚTSKÝ BANNER S HVĚZDIČKAMI A ODMĚNOU */}
      {isKids && profile.rewardConfig && (
        <div className="kids-reward-banner">
          <IconGraphic icon={profile.rewardConfig.rewardIcon || 'trophy'} size={52} />
          <div className="kids-reward-progress">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <strong style={{ fontSize: 17 }}>
                {t('weekGoal')}: {profile.rewardConfig.title}
              </strong>
              <span style={{ fontSize: 16, fontWeight: 900, color: '#b45309' }}>
                {weekStarsEarned} / {targetStars} ⭐
              </span>
            </div>
            <div className="kids-stars-bar" role="progressbar" aria-valuenow={starPercent} aria-valuemin={0} aria-valuemax={100}>
              <div className="kids-stars-fill" style={{ width: `${starPercent}%` }} />
            </div>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 5 }}>
              {weekStarsEarned >= targetStars
                ? t('rewardUnlocked')
                : (() => {
                    const rem = targetStars - weekStarsEarned;
                    const word =
                      rem === 1
                        ? t('starsRemainingOne')
                        : rem < 5
                          ? t('starsRemainingFew')
                          : t('starsRemainingMany');
                    return `${t('starsMorePrefix')} ${rem} ${word} ${t('starsMoreSuffix')}`;
                  })()}
            </div>
          </div>
        </div>
      )}

      {/* BANNER PŘESUNU NEDOKONČENÝCH ÚKOLŮ ZE VČEREJŠKA (DOSPĚLÝ MÓD) */}
      {!isKids && yesterdayUnfinishedCount > 0 && (
        <div className="rollover-banner">
          <div className="rollover-text">
            {t('rolloverPrefix')} <strong>{yesterdayUnfinishedCount}</strong> {yesterdayBlockWord}.{' '}
            {t('rolloverSuffix')}
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn btn-sm btn-primary"
              onClick={() => onRolloverYesterday('today')}
            >
              {t('moveToToday')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onRolloverYesterday('inbox')}
            >
              {t('moveToInbox')}
            </button>
          </div>
        </div>
      )}

      {/* TÝDENNÍ LIŠTA DNŮ (pro denní pohled) */}
      {activeViewMode === 'day' && (
        <div className="week-strip" role="navigation" aria-label={t('daysOfWeek')}>
          {weekDates.map((d) => {
            const dow = getDayOfWeek(d);
            const dayItems = itemsByDate.get(d) ?? [];
            const dayNum = Number(d.split('-')[2]);
            const isSelected = d === selectedDate;
            const isToday = d === todayISO;

            return (
              <button
                key={d}
                type="button"
                className={`week-day-pill ${isSelected ? 'selected' : ''} ${isToday ? 'today' : ''}`}
                onClick={() => onSelectDate(d)}
              >
                <span className="week-day-name">{dayShort(dow)}</span>
                <span className="week-day-num">{dayNum}</span>
                <span className="week-day-dots">
                  {dayItems.slice(0, 4).map((it) => (
                    <span
                      key={it.id}
                      className={`day-dot ${it.status === 'done' ? 'done' : ''}`}
                    />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ==================== DENNÍ POHLED (PÁSMA DNE) ==================== */}
      {activeViewMode === 'day' && (
        <>
          {!isKids && (
            <div className="card day-summary-bar">
              <div>
                <strong>
                  {t('completedOf')} {selectedDayDone} {t('ofWord')} {selectedDayItems.length}{' '}
                  {lang === 'en' ? 'blocks' : 'bloků'}
                </strong>
                <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                  {t('loggedOfRecommended')} {formatDuration(selectedDayDoneMinutes)}{' '}
                  {t('ofRecommended')} {formatDuration(selectedDayMinutes)}
                </div>
              </div>
              <div style={{ minWidth: 160, flex: '0 1 260px' }}>
                <div className="day-progress-track">
                  <div
                    className="day-progress-fill"
                    style={{
                      width: `${
                        selectedDayItems.length === 0
                          ? 0
                          : Math.round((selectedDayDone / selectedDayItems.length) * 100)
                      }%`,
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="bands-stack">
            {profile.timeBands.map((band) => {
              const bandItems = selectedDayItems
                .filter((i) => i.bandId === band.id)
                .sort((a, b) => a.order - b.order);
              const bandMinutes = bandItems.reduce((s, i) => s + i.recommendedMinutes, 0);
              const bLabel = bandLabel(band);

              return (
                <div key={band.id} className="band-section">
                  <div className="band-header">
                    <div className="band-title-group">
                      <IconGraphic icon={band.iconKey} size={isKids ? 34 : 26} />
                      <div>
                        <h2 className="band-title">{bLabel}</h2>
                        <span className="band-hint">{bandHint(band)}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {bandMinutes > 0 && !isPreschool && (
                        <span className="band-total mono">
                          {formatDuration(bandMinutes)}
                        </span>
                      )}
                      {!kidLockActive && (
                        <button
                          type="button"
                          className="btn btn-sm btn-ghost"
                          onClick={() => onOpenCreateModal(selectedDate, band.id)}
                          aria-label={`${t('add')} — ${bLabel}`}
                        >
                          <Plus size={15} /> {t('add')}
                        </button>
                      )}
                    </div>
                  </div>

                  {bandItems.length === 0 ? (
                    !kidLockActive ? (
                      <button
                        type="button"
                        className="band-empty"
                        onClick={() => onOpenCreateModal(selectedDate, band.id)}
                      >
                        {t('freeBandClick')}
                      </button>
                    ) : (
                      <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-muted)' }}>
                        {t('freePlayTime')}
                      </p>
                    )
                  ) : isKids ? (
                    <div className={`kids-grid ${isPreschool ? 'preschool' : ''}`}>
                      {bandItems.map((item) => {
                        const done = item.status === 'done';
                        return (
                          <div
                            key={item.id}
                            className={`kid-task-card accent-${item.color} ${done ? 'is-done' : ''}`}
                          >
                            {done && (
                              <div className="kid-star-badge" aria-label="⭐">
                                <Star size={17} fill="currentColor" />
                              </div>
                            )}

                            <div className="kid-icon-bubble">
                              <IconGraphic
                                icon={item.iconKey}
                                size={isPreschool ? 64 : 50}
                              />
                            </div>

                            <h3 className="kid-task-title">{item.title}</h3>

                            {!isPreschool && (
                              <div className="schedule-meta-row" style={{ justifyContent: 'center', marginTop: 0 }}>
                                <span className="duration-tag">
                                  <Clock size={12} /> {item.recommendedMinutes} min
                                </span>
                                {item.suggestedTimeLabel && (
                                  <span>{item.suggestedTimeLabel}</span>
                                )}
                              </div>
                            )}

                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', width: '100%' }}>
                              {item.launchUrl && (
                                <a
                                  href={item.launchUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="launch-link"
                                >
                                  <ExternalLink size={13} />
                                  {item.launchLabel || t('open')}
                                </a>
                              )}
                              {!isPreschool && !done && (
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => onOpenFocusTimer(item)}
                                >
                                  <Play size={13} /> {t('timer')}
                                </button>
                              )}
                              {!kidLockActive && (
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  onClick={() => onOpenEditModal(item)}
                                  aria-label={`${t('edit')} ${item.title}`}
                                >
                                  <Pencil size={13} />
                                </button>
                              )}
                            </div>

                            <button
                              type="button"
                              className="kid-check-cta"
                              onClick={() => onToggleDone(item)}
                            >
                              {done
                                ? t('kidDone')
                                : isPreschool
                                  ? t('kidPreschoolCta')
                                  : t('kidSchoolCta')}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="band-cards">
                      {bandItems.map((item) => {
                        const done = item.status === 'done';
                        const linkedProject = item.projectId
                          ? projectMap.get(item.projectId)
                          : undefined;
                        const isLearning = Boolean(linkedProject?.isLearning || item.isReview);

                        return (
                          <article
                            key={item.id}
                            className={`schedule-card accent-${item.color} ${done ? 'is-done' : ''} ${
                              item.isReview ? 'is-review' : ''
                            }`}
                          >
                            <button
                              type="button"
                              className={`check-circle ${done ? 'done' : ''}`}
                              onClick={() => {
                                if (!done && linkedProject?.isLearning) {
                                  onOpenLearningCheckIn(item);
                                } else {
                                  onToggleDone(item);
                                }
                              }}
                              aria-label={item.title}
                            >
                              {done && <Check size={14} strokeWidth={3} />}
                            </button>

                            <div className="schedule-card-body">
                              <div className="schedule-card-top">
                                <IconGraphic icon={item.iconKey} size={20} />
                                <h3 className="schedule-card-title">{item.title}</h3>
                                {item.isReview && (
                                  <span className="badge badge-accent">
                                    <RefreshCw size={11} /> {t('review')} #{item.reviewStep ?? 1}
                                  </span>
                                )}
                                {linkedProject && (
                                  <span className="badge">{linkedProject.title}</span>
                                )}
                              </div>

                              <div className="schedule-meta-row">
                                <span className="duration-tag">
                                  <Clock size={12} /> {item.recommendedMinutes} min
                                </span>
                                {item.suggestedTimeLabel && (
                                  <span>
                                    {t('suggestedTime')}: {item.suggestedTimeLabel}
                                  </span>
                                )}
                                {item.isRoutine && <span className="badge">{t('routine')}</span>}
                              </div>

                              {(item.note || linkedProject?.lastBookmarkNote) && (
                                <p className="schedule-note">
                                  {item.note ||
                                    `${t('whereILeftOff')}: ${linkedProject?.lastBookmarkNote}`}
                                </p>
                              )}

                              <div className="schedule-actions">
                                {item.launchUrl && (
                                  <a
                                    href={item.launchUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="launch-link"
                                  >
                                    <ExternalLink size={13} />
                                    {item.launchLabel || t('openLink')}
                                  </a>
                                )}
                                {!done && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() => onOpenFocusTimer(item)}
                                  >
                                    <Play size={13} /> {t('focus')} ({item.recommendedMinutes}m)
                                  </button>
                                )}
                                {isLearning && linkedProject && (
                                  <button
                                    type="button"
                                    className="btn btn-sm"
                                    onClick={() => onOpenLearningCheckIn(item)}
                                  >
                                    <Brain size={13} /> {t('review')}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-sm btn-ghost"
                                  onClick={() => onOpenEditModal(item)}
                                >
                                  <Pencil size={13} /> {t('edit')}
                                </button>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}

      {/* ==================== TÝDENNÍ TABULKA (DESKTOP ROZVRH HODIN) ==================== */}
      {activeViewMode === 'week' && (
        <div className="weekly-grid-wrap">
          <table className="weekly-table">
            <thead>
              <tr>
                <th className="weekly-col-band">
                  <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 700 }}>
                    {t('timeBandCol')}
                  </div>
                </th>
                {weekDates.map((d) => {
                  const dow = getDayOfWeek(d);
                  const dayItems = itemsByDate.get(d) ?? [];
                  const totalMin = dayItems.reduce((s, i) => s + i.recommendedMinutes, 0);
                  const doneCount = dayItems.filter((i) => i.status === 'done').length;
                  const isToday = d === todayISO;

                  return (
                    <th key={d} className={isToday ? 'is-today' : ''}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong style={{ fontSize: 14 }}>
                          {dayShort(dow)} {formatShortDayMonth(d, lang)}
                        </strong>
                        {isToday && <span className="badge badge-accent">{t('today')}</span>}
                      </div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 4 }} className="mono">
                        {totalMin > 0 ? formatDuration(totalMin) : t('free')}
                        {dayItems.length > 0 && ` · ${doneCount}/${dayItems.length}`}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {profile.timeBands.map((band) => (
                <tr key={band.id}>
                  <td className="weekly-band-cell">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <IconGraphic icon={band.iconKey} size={24} />
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13.5 }}>{bandLabel(band)}</div>
                        <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{bandHint(band)}</div>
                      </div>
                    </div>
                  </td>

                  {weekDates.map((d) => {
                    const cellItems = (itemsByDate.get(d) ?? [])
                      .filter((i) => i.bandId === band.id)
                      .sort((a, b) => a.order - b.order);
                    const isToday = d === todayISO;

                    return (
                      <td key={d} className={`weekly-day-cell ${isToday ? 'is-today' : ''}`}>
                        <div className="cell-stack">
                          {cellItems.map((item) => {
                            const done = item.status === 'done';
                            const linkedProject = item.projectId
                              ? projectMap.get(item.projectId)
                              : undefined;
                            return (
                              <div
                                key={item.id}
                                className={`mini-card accent-${item.color} ${done ? 'is-done' : ''} ${
                                  item.isReview ? 'is-review' : ''
                                }`}
                                onClick={() => onOpenEditModal(item)}
                              >
                                <div className="mini-card-head">
                                  <button
                                    type="button"
                                    className={`check-circle ${done ? 'done' : ''}`}
                                    style={{ width: 18, height: 18, margin: '1px 0 0' }}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (!done && linkedProject?.isLearning) {
                                        onOpenLearningCheckIn(item);
                                      } else {
                                        onToggleDone(item);
                                      }
                                    }}
                                    aria-label={item.title}
                                  >
                                    {done && <Check size={11} strokeWidth={3} />}
                                  </button>
                                  <span className="mini-card-title">{item.title}</span>
                                </div>

                                <div className="mini-card-foot">
                                  <span className="duration-tag" style={{ fontSize: 10.5, padding: '1px 5px' }}>
                                    {item.recommendedMinutes}m
                                    {item.suggestedTimeLabel ? ` · ${item.suggestedTimeLabel}` : ''}
                                  </span>

                                  <div style={{ display: 'inline-flex', gap: 4 }}>
                                    {item.isReview && (
                                      <span title={`${t('review')} #${item.reviewStep ?? 1}`}>
                                        <RefreshCw size={12} />
                                      </span>
                                    )}
                                    {item.launchUrl && (
                                      <a
                                        href={item.launchUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        onClick={(e) => e.stopPropagation()}
                                        title={item.launchLabel || t('openLink')}
                                        style={{ color: 'var(--item-accent)' }}
                                      >
                                        <ExternalLink size={13} />
                                      </a>
                                    )}
                                    {!done && (
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onOpenFocusTimer(item);
                                        }}
                                        style={{
                                          border: 'none',
                                          background: 'transparent',
                                          padding: 0,
                                          color: 'var(--ink-secondary)',
                                        }}
                                        title={t('startFocusTimer')}
                                      >
                                        <Play size={13} />
                                      </button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}

                          {!kidLockActive && (
                            <button
                              type="button"
                              className="cell-add-btn"
                              onClick={() => onOpenCreateModal(d, band.id)}
                            >
                              {t('addShort')}
                            </button>
                          )}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
