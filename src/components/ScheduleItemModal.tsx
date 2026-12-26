import { useState } from 'react';
import { Trash2, X } from 'lucide-react';
import type {
  AccentColor,
  FamilyProfile,
  IconKey,
  Project,
  ScheduleItem,
} from '../types/models';
import { ALL_ICON_KEYS } from '../data/iconMeta';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';

const DURATION_PRESETS = [10, 15, 25, 30, 45, 60, 90];
const ACCENT_COLORS: AccentColor[] = [
  'teal',
  'sage',
  'terracotta',
  'amber',
  'sky',
  'coral',
  'slate',
];

interface ScheduleItemModalProps {
  profile: FamilyProfile;
  projects: Project[];
  initialDate: string;
  initialBandId: string;
  existingItem?: ScheduleItem | null;
  onClose: () => void;
  onSave: (
    payload: {
      id?: string;
      date: string;
      bandId: string;
      title: string;
      iconKey: IconKey;
      color: AccentColor;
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
  ) => void;
  onDelete?: (itemId: string) => void;
}

export function ScheduleItemModal({
  profile,
  projects,
  initialDate,
  initialBandId,
  existingItem,
  onClose,
  onSave,
  onDelete,
}: ScheduleItemModalProps) {
  const { t, lang, bandLabel, bandHint, iconLabel, accentLabel } = useI18n();
  const [title, setTitle] = useState(existingItem?.title ?? '');
  const [date, setDate] = useState(existingItem?.date ?? initialDate);
  const [bandId, setBandId] = useState(
    existingItem?.bandId ?? initialBandId ?? profile.timeBands[0]?.id ?? 'morning'
  );
  const [recommendedMinutes, setRecommendedMinutes] = useState(
    existingItem?.recommendedMinutes ?? (profile.mode === 'child' ? 15 : 30)
  );
  const [suggestedTimeLabel, setSuggestedTimeLabel] = useState(
    existingItem?.suggestedTimeLabel ?? ''
  );
  const [projectId, setProjectId] = useState(existingItem?.projectId ?? '');
  const [color, setColor] = useState<AccentColor>(
    existingItem?.color ?? (profile.mode === 'child' ? 'amber' : 'teal')
  );
  const [iconKey, setIconKey] = useState<IconKey>(
    existingItem?.iconKey ?? (profile.mode === 'child' ? 'star' : 'briefcase')
  );
  const [launchUrl, setLaunchUrl] = useState(existingItem?.launchUrl ?? '');
  const [launchLabel, setLaunchLabel] = useState(existingItem?.launchLabel ?? '');
  const [note, setNote] = useState(existingItem?.note ?? '');
  const [isRoutine, setIsRoutine] = useState(existingItem?.isRoutine ?? false);
  const [isReview, setIsReview] = useState(existingItem?.isReview ?? false);
  const [alsoAddToTemplate, setAlsoAddToTemplate] = useState(false);

  const profileProjects = projects.filter((p) => p.profileId === profile.id);

  const handleProjectChange = (nextProjectId: string) => {
    setProjectId(nextProjectId);
    const chosen = profileProjects.find((p) => p.id === nextProjectId);
    if (chosen) {
      setColor(chosen.color);
      setIconKey(chosen.iconKey);
      if (!title.trim()) setTitle(chosen.title);
      if (chosen.launchUrl) setLaunchUrl(chosen.launchUrl);
      if (chosen.launchLabel) setLaunchLabel(chosen.launchLabel);
      setRecommendedMinutes(chosen.defaultMinutes);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        id: existingItem?.id,
        date,
        bandId,
        title: title.trim(),
        iconKey,
        color,
        projectId: projectId || undefined,
        launchUrl: launchUrl.trim() || undefined,
        launchLabel: launchLabel.trim() || undefined,
        note: note.trim() || undefined,
        recommendedMinutes: Math.max(5, Number(recommendedMinutes) || 15),
        suggestedTimeLabel: suggestedTimeLabel.trim() || undefined,
        isRoutine,
        isReview,
      },
      alsoAddToTemplate
    );
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sched-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="sched-modal-title" className="modal-title">
            {existingItem ? t('editBlockModalTitle') : t('newBlockModalTitle')}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="field">
            <label className="field-label" htmlFor="sched-title">
              {t('taskNameLabel')}
            </label>
            <input
              id="sched-title"
              name="scheduleTitle"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                profile.mode === 'child'
                  ? lang === 'en'
                    ? 'e.g. Brush teeth, Drawing, Homework…'
                    : 'Např. Vyčistit zoubky, Kreslení, Domácí úkoly…'
                  : lang === 'en'
                    ? 'e.g. Databricks Module 4, Duolingo, Morning workout…'
                    : 'Např. Databricks modul 4, Duolingo, Ranní cvičení…'
              }
              required
              autoFocus
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="sched-date">
                {t('dayLabel')}
              </label>
              <input
                id="sched-date"
                name="scheduleDate"
                type="date"
                className="input"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="sched-band">
                {t('timeBandLabel')}
              </label>
              <select
                id="sched-band"
                name="scheduleBandId"
                className="select"
                value={bandId}
                onChange={(e) => setBandId(e.target.value)}
              >
                {profile.timeBands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {bandLabel(b)} ({bandHint(b)})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="sched-mins-label">
              {t('recommendedMinsLabel')}
            </span>
            <div className="quick-chips" role="group" aria-labelledby="sched-mins-label">
              {DURATION_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  className={`chip-btn ${recommendedMinutes === mins ? 'active' : ''}`}
                  aria-pressed={recommendedMinutes === mins}
                  onClick={() => setRecommendedMinutes(mins)}
                >
                  {mins} min
                </button>
              ))}
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="sched-mins-custom">
                {t('customMinsLabel')}
              </label>
              <input
                id="sched-mins-custom"
                name="recommendedMinutes"
                type="number"
                min={5}
                max={360}
                step={5}
                className="input"
                value={recommendedMinutes}
                onChange={(e) => setRecommendedMinutes(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="sched-time-hint">
                {t('suggestedTimeOptional')}
              </label>
              <input
                id="sched-time-hint"
                name="suggestedTimeLabel"
                className="input"
                value={suggestedTimeLabel}
                onChange={(e) => setSuggestedTimeLabel(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. around 19:00 or after school' : 'Např. cca 19:00 nebo po škole'}
              />
            </div>
          </div>

          {profileProjects.length > 0 && (
            <div className="field">
              <label className="field-label" htmlFor="sched-project">
                {t('linkProjectLabel')}
              </label>
              <select
                id="sched-project"
                name="projectId"
                className="select"
                value={projectId}
                onChange={(e) => handleProjectChange(e.target.value)}
              >
                <option value="">{t('noProjectStandalone')}</option>
                {profileProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} {p.isLearning ? `· ${t('filterLearning')}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="sched-url">
                {t('appWebLinkOptional')}
              </label>
              <input
                id="sched-url"
                name="launchUrl"
                type="url"
                className="input"
                value={launchUrl}
                onChange={(e) => setLaunchUrl(e.target.value)}
                placeholder="https://www.duolingo.com/learn"
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="sched-url-label">
                {t('linkButtonLabel')}
              </label>
              <input
                id="sched-url-label"
                name="launchLabel"
                className="input"
                value={launchLabel}
                onChange={(e) => setLaunchLabel(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Open Duolingo' : 'Např. Otevřít Duolingo'}
              />
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="sched-color-label">
              {t('blockColorLabel')}
            </span>
            <div className="color-swatch-row" role="group" aria-labelledby="sched-color-label">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-swatch accent-${c} ${color === c ? 'active' : ''}`}
                  onClick={() => setColor(c)}
                  title={accentLabel(c)}
                  aria-label={accentLabel(c)}
                  aria-pressed={color === c}
                />
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label" id="sched-icon-label">
              {t('iconLabel')}
            </span>
            <div className="icon-picker-grid" role="group" aria-labelledby="sched-icon-label">
              {ALL_ICON_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`icon-pick-btn ${iconKey === key ? 'active' : ''}`}
                  onClick={() => setIconKey(key)}
                  title={iconLabel(key)}
                  aria-label={iconLabel(key)}
                  aria-pressed={iconKey === key}
                >
                  <IconGraphic icon={key} size={26} />
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="sched-note">
              {t('noteFieldLabel')}
            </label>
            <textarea
              id="sched-note"
              name="note"
              rows={2}
              className="textarea"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={lang === 'en' ? 'Short note for this task or lesson…' : 'Krátká poznámka k úkolu nebo lekci…'}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
              <input
                id="sched-is-routine"
                name="isRoutine"
                type="checkbox"
                checked={isRoutine}
                onChange={(e) => setIsRoutine(e.target.checked)}
              />
              {t('routineCheckbox')}
            </label>

            {profile.mode === 'adult' && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                <input
                  id="sched-is-review"
                  name="isReview"
                  type="checkbox"
                  checked={isReview}
                  onChange={(e) => setIsReview(e.target.checked)}
                />
                {t('reviewCheckbox')}
              </label>
            )}

            {!existingItem && (
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                <input
                  id="sched-add-template"
                  name="alsoAddToTemplate"
                  type="checkbox"
                  checked={alsoAddToTemplate}
                  onChange={(e) => setAlsoAddToTemplate(e.target.checked)}
                />
                {t('addToTemplateCheckbox')}
              </label>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, marginTop: 6 }}>
            {existingItem && onDelete ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDelete(existingItem.id)}
              >
                <Trash2 size={15} /> {t('delete')}
              </button>
            ) : (
              <span />
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn" onClick={onClose}>
                {t('cancel')}
              </button>
              <button type="submit" className="btn btn-primary">
                {existingItem ? t('saveChanges') : t('addToScheduleBtn')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
