import { useMemo, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type {
  FamilyProfile,
  Project,
  ScheduleItem,
  WeeklyTemplateItem,
} from '../types/models';
import {
  formatDuration,
  formatShortDayMonth,
  getDayOfWeek,
  getMonthGrid,
  getWeekDates,
  getWeekStartISO,
  parseDateISO,
} from '../utils/dates';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';
import { ProfileAvatar } from './ProfileAvatar';

export interface PrintPdfConfig {
  period: 'week' | 'month';
  includeRoutinesInMonth: boolean;
  styleMode: 'adult' | 'child';
  weekStartISO: string;
  monthYear: number;
  monthIndex: number; // 0..11
}

interface PrintSheetContentProps {
  profile: FamilyProfile;
  projects: Project[];
  scheduleItems: ScheduleItem[];
  weeklyTemplates: WeeklyTemplateItem[];
  config: PrintPdfConfig;
}

export function PrintSheetContent({
  profile,
  projects,
  scheduleItems,
  weeklyTemplates,
  config,
}: PrintSheetContentProps) {
  const { t, lang, dayFull, dayShort, monthName, formatWeekRange, bandLabel, bandHint } = useI18n();
  const isKidsStyle = config.styleMode === 'child';
  const weekDates = useMemo(() => getWeekDates(config.weekStartISO), [config.weekStartISO]);
  const monthCells = useMemo(
    () => getMonthGrid(config.monthYear, config.monthIndex),
    [config.monthYear, config.monthIndex]
  );

  const profileItems = useMemo(
    () => scheduleItems.filter((i) => i.profileId === profile.id),
    [scheduleItems, profile.id]
  );

  const profileTemplates = useMemo(
    () => weeklyTemplates.filter((t) => t.profileId === profile.id && t.active),
    [weeklyTemplates, profile.id]
  );

  const profileProjects = useMemo(
    () => projects.filter((p) => p.profileId === profile.id),
    [projects, profile.id]
  );

  const activeDeadlines = profile.deadlinesEnabled
    ? profileProjects.filter((p) => p.deadlineEnabled && p.deadlineDate)
    : [];

  // Pro měsíční pohled kombinujeme reálné položky + aktivní šablonu pro dny, které ještě nebyly otevřeny
  const getItemsForDate = (dateISO: string): Array<{
    id: string;
    title: string;
    iconKey: ScheduleItem['iconKey'];
    recommendedMinutes: number;
    suggestedTimeLabel?: string;
    isRoutine: boolean;
    isReview: boolean;
  }> => {
    const exact = profileItems.filter((i) => i.date === dateISO);
    if (exact.length > 0) return exact;
    const dow = getDayOfWeek(dateISO);
    return profileTemplates
      .filter((tpl) => tpl.dayOfWeek === dow)
      .map((tpl) => ({
        id: `${tpl.id}-${dateISO}`,
        title: tpl.title,
        iconKey: tpl.iconKey,
        recommendedMinutes: tpl.recommendedMinutes,
        suggestedTimeLabel: tpl.suggestedTimeLabel,
        isRoutine: tpl.isRoutine,
        isReview: false,
      }));
  };

  return (
    <div className={`print-sheet-preview ${isKidsStyle ? 'kids-print' : ''}`}>
      <div className="print-sheet-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <ProfileAvatar
            icon={profile.avatarIcon}
            emoji={profile.avatarEmoji}
            size={isKidsStyle ? 38 : 28}
          />
          <div>
            <h2 style={{ margin: 0, fontSize: isKidsStyle ? 22 : 18 }}>
              {isKidsStyle
                ? `${t('fridgeSchedule')} — ${profile.name}`
                : `${t('scheduleTitle')} — ${profile.name}`}
            </h2>
            <div style={{ fontSize: 12, color: '#475569' }}>
              {config.period === 'week'
                ? `${t('weekPrefix')}: ${formatWeekRange(config.weekStartISO)}`
                : `${t('monthPrefix')}: ${monthName(config.monthIndex)} ${config.monthYear}`}
            </div>
          </div>
        </div>

        {isKidsStyle && profile.rewardConfig ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              padding: '6px 12px',
              borderRadius: 12,
              background: '#fff4d9',
              border: '1.5px solid #e5b84b',
              fontSize: 12.5,
              fontWeight: 800,
            }}
          >
            <IconGraphic icon="trophy" size={22} />
            <span>
              {t('rewardLabel')} ({profile.rewardConfig.targetStars} ⭐): {profile.rewardConfig.title}
            </span>
          </div>
        ) : (
          activeDeadlines.length > 0 && (
            <div style={{ fontSize: 11, textAlign: 'right', color: '#334155' }}>
              <strong>{t('activeDeadlines')}:</strong>{' '}
              {activeDeadlines.map((p) => `${p.title} (${p.deadlineDate})`).join(' · ')}
            </div>
          )
        )}
      </div>

      {config.period === 'week' ? (
        <table className="print-table">
          <thead>
            <tr>
              <th style={{ width: '12%' }}>{t('bandColShort')}</th>
              {weekDates.map((d) => {
                const dow = getDayOfWeek(d);
                return (
                  <th key={d}>
                    <div>{dayFull(dow)}</div>
                    <div style={{ fontSize: 10, fontWeight: 600, color: '#64748b' }}>
                      {formatShortDayMonth(d, lang)}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {profile.timeBands.map((band) => (
              <tr key={band.id}>
                <td style={{ background: isKidsStyle ? '#fffbeb' : '#f8fafc', fontWeight: 800 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <IconGraphic icon={band.iconKey} size={isKidsStyle ? 22 : 16} />
                    <div>
                      <div>{bandLabel(band)}</div>
                      <div style={{ fontSize: 9.5, fontWeight: 500, color: '#64748b' }}>
                        {bandHint(band)}
                      </div>
                    </div>
                  </div>
                </td>
                {weekDates.map((d) => {
                  const items = profileItems
                    .filter((i) => i.date === d && i.bandId === band.id)
                    .sort((a, b) => a.order - b.order);

                  return (
                    <td key={d}>
                      {items.map((item) => (
                        <div key={item.id} className="print-task-row">
                          {isKidsStyle ? (
                            <span className="print-star-circle" aria-hidden="true">
                              ★
                            </span>
                          ) : (
                            <span className="print-checkbox" aria-hidden="true" />
                          )}

                          {isKidsStyle && (
                            <span style={{ flexShrink: 0 }}>
                              <IconGraphic icon={item.iconKey} size={20} />
                            </span>
                          )}

                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontWeight: 700, lineHeight: 1.2 }}>
                              {item.isReview ? '↻ ' : ''}
                              {item.title}
                            </div>
                            {(!isKidsStyle || profile.childAgeGroup === 'school') && (
                              <div style={{ fontSize: 9.5, color: '#64748b' }}>
                                {formatDuration(item.recommendedMinutes)}
                                {item.suggestedTimeLabel ? ` · ${item.suggestedTimeLabel}` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              marginBottom: 4,
              fontWeight: 800,
              fontSize: 11.5,
              textAlign: 'center',
            }}
          >
            {([1, 2, 3, 4, 5, 6, 7] as const).map((dow) => (
              <div key={dow} style={{ padding: 4 }}>
                {dayShort(dow)}
              </div>
            ))}
          </div>

          <div className="print-month-grid">
            {monthCells.map((cell) => {
              const allItems = getItemsForDate(cell.dateISO);
              const filtered = config.includeRoutinesInMonth
                ? allItems
                : allItems.filter((i) => !i.isRoutine);
              const dayDeadlines = activeDeadlines.filter((p) => p.deadlineDate === cell.dateISO);

              return (
                <div
                  key={cell.dateISO}
                  className={`print-month-cell ${cell.inCurrentMonth ? '' : 'muted'}`}
                >
                  <div style={{ fontWeight: 800, marginBottom: 3 }}>
                    {cell.dayNumber}
                    {lang === 'cs' ? '.' : ''}
                  </div>

                  {dayDeadlines.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        background: '#fee2e2',
                        color: '#991b1b',
                        borderRadius: 4,
                        padding: '1px 4px',
                        fontWeight: 700,
                        marginBottom: 3,
                        fontSize: 9.5,
                      }}
                    >
                      ⚑ {t('deadlinePrefix')}: {p.title}
                    </div>
                  ))}

                  {filtered.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 3,
                        marginBottom: 2,
                        lineHeight: 1.2,
                      }}
                    >
                      {isKidsStyle ? (
                        <IconGraphic icon={item.iconKey} size={13} />
                      ) : (
                        <span>•</span>
                      )}
                      <span
                        style={{
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.title}
                      </span>
                    </div>
                  ))}
                  {filtered.length > 4 && (
                    <div style={{ fontSize: 9, color: '#64748b' }}>
                      {t('morePrefix')} {filtered.length - 4}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {isKidsStyle && (
        <div
          style={{
            marginTop: 10,
            paddingTop: 8,
            borderTop: '1.5px dashed #e2cc9e',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: 11.5,
            color: '#64748b',
          }}
        >
          <span>{t('kidsPrintFooterLeft')}</span>
          <span>
            {t('kidsPrintFooterRight')} ______ / {profile.rewardConfig?.targetStars ?? 20}
          </span>
        </div>
      )}
    </div>
  );
}

interface PrintPdfModalProps {
  profile: FamilyProfile;
  projects: Project[];
  scheduleItems: ScheduleItem[];
  weeklyTemplates: WeeklyTemplateItem[];
  selectedDate: string;
  config: PrintPdfConfig;
  onChangeConfig: (next: PrintPdfConfig) => void;
  onClose: () => void;
}

export function PrintPdfModal({
  profile,
  projects,
  scheduleItems,
  weeklyTemplates,
  selectedDate,
  config,
  onChangeConfig,
  onClose,
}: PrintPdfModalProps) {
  const { t } = useI18n();
  const [printingHint, setPrintingHint] = useState(false);

  const handlePrint = () => {
    setPrintingHint(true);
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  const baseDate = parseDateISO(selectedDate);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="pdf-modal-title">
      <div className="modal-panel wide">
        <div className="modal-header">
          <div>
            <h2 id="pdf-modal-title" className="modal-title">
              {t('pdfModalTitle')}
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: 13, color: 'var(--ink-secondary)' }}>
              {t('pdfModalSubtitle')}
            </p>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <div
          className="toolbar-row"
          style={{ justifyContent: 'space-between', marginBottom: 14, gap: 10 }}
        >
          <div className="toolbar-row">
            <div className="pill-tabs">
              <button
                type="button"
                className={`pill-tab ${config.period === 'week' ? 'active' : ''}`}
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    period: 'week',
                    weekStartISO: getWeekStartISO(selectedDate),
                  })
                }
              >
                {t('weeklyScheduleTab')}
              </button>
              <button
                type="button"
                className={`pill-tab ${config.period === 'month' ? 'active' : ''}`}
                onClick={() =>
                  onChangeConfig({
                    ...config,
                    period: 'month',
                    monthYear: baseDate.getFullYear(),
                    monthIndex: baseDate.getMonth(),
                  })
                }
              >
                {t('monthlyOverviewTab')}
              </button>
            </div>

            <div className="pill-tabs">
              <button
                type="button"
                className={`pill-tab ${config.styleMode === 'adult' ? 'active' : ''}`}
                onClick={() => onChangeConfig({ ...config, styleMode: 'adult' })}
              >
                {t('minimalStyle')}
              </button>
              <button
                type="button"
                className={`pill-tab ${config.styleMode === 'child' ? 'active' : ''}`}
                onClick={() => onChangeConfig({ ...config, styleMode: 'child' })}
              >
                {t('kidsStyle')}
              </button>
            </div>

            {config.period === 'month' && (
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                <input
                  id="print-include-routines"
                  name="includeRoutinesInMonth"
                  type="checkbox"
                  checked={config.includeRoutinesInMonth}
                  onChange={(e) =>
                    onChangeConfig({ ...config, includeRoutinesInMonth: e.target.checked })
                  }
                />
                {t('includeDailyRoutines')}
              </label>
            )}
          </div>

          <button type="button" className="btn btn-primary" onClick={handlePrint} id="btn-trigger-print">
            <Printer size={16} /> {t('printOrSavePdf')}
          </button>
        </div>

        {printingHint && (
          <p style={{ margin: '0 0 10px', fontSize: 12.5, color: 'var(--ink-secondary)' }}>
            {t('printTip')}
          </p>
        )}

        <PrintSheetContent
          profile={profile}
          projects={projects}
          scheduleItems={scheduleItems}
          weeklyTemplates={weeklyTemplates}
          config={config}
        />
      </div>
    </div>
  );
}
