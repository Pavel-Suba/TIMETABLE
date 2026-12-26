import { useState } from 'react';
import {
  Brain,
  CalendarPlus,
  Clock,
  ExternalLink,
  Flag,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AccentColor,
  FamilyProfile,
  IconKey,
  PlatformPreset,
  Project,
} from '../types/models';
import { formatDuration, getTodayISO } from '../utils/dates';
import { calculateDeadlinePace, getMemoryHealth } from '../utils/learning';
import { generateId } from '../store/workspaceLogic';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';

interface ProjectsViewProps {
  profile: FamilyProfile;
  projects: Project[];
  onToggleProfileDeadlines: (enabled: boolean) => void;
  onSaveProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onScheduleProjectBlock: (project: Project, isReview: boolean) => void;
}

const ACCENTS: AccentColor[] = ['teal', 'sage', 'terracotta', 'amber', 'sky', 'coral', 'slate'];

export function ProjectsView({
  profile,
  projects,
  onToggleProfileDeadlines,
  onSaveProject,
  onDeleteProject,
  onScheduleProjectBlock,
}: ProjectsViewProps) {
  const { t, lang } = useI18n();
  const todayISO = getTodayISO();
  const [filter, setFilter] = useState<'all' | 'learning' | 'projects'>('all');
  const [editing, setEditing] = useState<Project | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [newMilestoneDraft, setNewMilestoneDraft] = useState<Record<string, string>>({});

  const profileProjects = projects.filter((p) => p.profileId === profile.id);
  const visibleProjects = profileProjects.filter((p) => {
    if (filter === 'learning') return p.isLearning;
    if (filter === 'projects') return !p.isLearning;
    return true;
  });

  const handleToggleMilestone = (project: Project, milestoneId: string) => {
    onSaveProject({
      ...project,
      milestones: project.milestones.map((m) =>
        m.id === milestoneId ? { ...m, done: !m.done } : m
      ),
    });
  };

  const handleAddMilestone = (project: Project) => {
    const text = (newMilestoneDraft[project.id] ?? '').trim();
    if (!text) return;
    onSaveProject({
      ...project,
      milestones: [...project.milestones, { id: generateId('ms'), title: text, done: false }],
    });
    setNewMilestoneDraft((prev) => ({ ...prev, [project.id]: '' }));
  };

  const handleToggleProjectDeadline = (project: Project) => {
    onSaveProject({
      ...project,
      deadlineEnabled: !project.deadlineEnabled,
    });
  };

  return (
    <section aria-label={t('projectsTitle')}>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('projectsTitle')}</h1>
          <p className="page-subtitle">{t('projectsSubtitle')}</p>
        </div>

        <div className="toolbar-row">
          <label
            className="btn btn-sm"
            style={{ gap: 8, cursor: 'pointer' }}
            title={t('deadlinesToggle')}
          >
            <input
              type="checkbox"
              checked={profile.deadlinesEnabled}
              onChange={(e) => onToggleProfileDeadlines(e.target.checked)}
              id="toggle-global-deadlines"
              name="deadlinesEnabled"
            />
            <Flag size={14} />
            <span>{t('deadlinesToggle')}</span>
          </label>

          <div className="pill-tabs">
            <button
              type="button"
              className={`pill-tab ${filter === 'all' ? 'active' : ''}`}
              onClick={() => setFilter('all')}
            >
              {t('filterAll')} ({profileProjects.length})
            </button>
            <button
              type="button"
              className={`pill-tab ${filter === 'learning' ? 'active' : ''}`}
              onClick={() => setFilter('learning')}
            >
              {t('filterLearning')}
            </button>
            <button
              type="button"
              className={`pill-tab ${filter === 'projects' ? 'active' : ''}`}
              onClick={() => setFilter('projects')}
            >
              {t('filterProjects')}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setIsCreating(true);
            }}
            id="btn-new-project"
          >
            <Plus size={16} /> {t('newProjectBtn')}
          </button>
        </div>
      </div>

      {visibleProjects.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <IconGraphic icon="rocket" size={44} />
          <h2 style={{ margin: '10px 0 4px', fontSize: 18 }}>{t('noProjectsTitle')}</h2>
          <p style={{ margin: '0 0 14px', color: 'var(--ink-secondary)', fontSize: 14 }}>
            {t('noProjectsDesc')}
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setEditing(null);
              setIsCreating(true);
            }}
          >
            <Plus size={16} /> {t('addFirstItem')}
          </button>
        </div>
      ) : (
        <div className="cards-grid-2">
          {visibleProjects.map((project) => {
            const doneMilestones = project.milestones.filter((m) => m.done).length;
            const totalMilestones = project.milestones.length;
            const milestonePct =
              totalMilestones > 0 ? Math.round((doneMilestones / totalMilestones) * 100) : 0;
            const memory = getMemoryHealth(project.spacedRepetition, todayISO, lang);
            const pace = calculateDeadlinePace(project, todayISO, lang);

            return (
              <article
                key={project.id}
                className={`card project-card accent-${project.color}`}
              >
                <div className="project-head">
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                    <IconGraphic icon={project.iconKey} size={34} />
                    <div>
                      <h2 style={{ margin: 0, fontSize: 16.5, fontWeight: 800 }}>
                        {project.title}
                      </h2>
                      <div className="schedule-meta-row" style={{ marginTop: 4 }}>
                        <span className="duration-tag">
                          <Clock size={12} /> {t('logged')} {formatDuration(project.loggedMinutes)}
                        </span>
                        {project.isLearning && (
                          <span className="badge badge-accent">
                            <Brain size={11} /> {t('smartReview')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 4 }}>
                    <button
                      type="button"
                      className="btn btn-sm btn-ghost"
                      onClick={() => {
                        setEditing(project);
                        setIsCreating(true);
                      }}
                      aria-label={`${t('edit')} ${project.title}`}
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>

                {project.description && (
                  <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    {project.description}
                  </p>
                )}

                {/* VOLITELNÝ DEADLINE */}
                {profile.deadlinesEnabled && (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '8px 11px',
                      borderRadius: 10,
                      background: 'var(--bg-subtle)',
                      fontSize: 12.5,
                    }}
                  >
                    <label style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, cursor: 'pointer' }}>
                      <input
                        id={`proj-deadline-enabled-${project.id}`}
                        name={`deadlineEnabled-${project.id}`}
                        type="checkbox"
                        checked={project.deadlineEnabled}
                        onChange={() => handleToggleProjectDeadline(project)}
                      />
                      {t('deadlineLabel')}
                    </label>
                    <span
                      style={{
                        fontWeight: 700,
                        color:
                          pace.status === 'overdue'
                            ? 'var(--accent-coral)'
                            : pace.status === 'tight'
                              ? 'var(--accent-amber)'
                              : 'var(--ink-secondary)',
                      }}
                    >
                      {project.deadlineEnabled && project.deadlineDate
                        ? `${pace.summary} (${project.deadlineDate})`
                        : t('deadlineOff')}
                    </span>
                  </div>
                )}

                {/* ZÁLOŽKA "KDE JSEM SKONČIL" & SÍLA PAMĚTI PRO UČENÍ */}
                {project.isLearning && (
                  <div className="bookmark-box">
                    <div style={{ fontWeight: 700, color: 'var(--ink-primary)', marginBottom: 3 }}>
                      {t('whereILeftOff')}:
                    </div>
                    <div>
                      {project.lastBookmarkNote || t('noBookmarkYet')}
                    </div>

                    <div style={{ marginTop: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                        <strong>{t('memoryTrace')}</strong>
                        <span>{memory.label}</span>
                      </div>
                      <div className="memory-bar">
                        <div
                          className={`memory-bar-fill memory-${memory.level}`}
                          style={{ width: `${memory.strengthPercent}%` }}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* MILNÍKY / PODÚKOLY */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, marginBottom: 4 }}>
                    <strong>{t('projectSteps')}</strong>
                    <span className="mono">
                      {doneMilestones}/{totalMilestones} ({milestonePct}%)
                    </span>
                  </div>
                  {totalMilestones > 0 && (
                    <div className="day-progress-track" style={{ marginTop: 0, marginBottom: 8 }}>
                      <div className="day-progress-fill" style={{ width: `${milestonePct}%` }} />
                    </div>
                  )}

                  <div className="milestone-list">
                    {project.milestones.map((ms) => (
                      <label key={ms.id} className={`milestone-row ${ms.done ? 'done' : ''}`}>
                        <input
                          id={`proj-ms-${ms.id}`}
                          name={`milestone-${ms.id}`}
                          type="checkbox"
                          checked={ms.done}
                          onChange={() => handleToggleMilestone(project, ms.id)}
                        />
                        <span>{ms.title}</span>
                      </label>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <input
                      id={`proj-new-ms-${project.id}`}
                      name={`newMilestone-${project.id}`}
                      className="input"
                      style={{ padding: '6px 9px', fontSize: 13 }}
                      value={newMilestoneDraft[project.id] ?? ''}
                      onChange={(e) =>
                        setNewMilestoneDraft((prev) => ({ ...prev, [project.id]: e.target.value }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddMilestone(project);
                        }
                      }}
                      placeholder={t('addNextStepPlaceholder')}
                      aria-label={t('addNextStepPlaceholder')}
                    />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleAddMilestone(project)}
                    >
                      {t('add')}
                    </button>
                  </div>
                </div>

                {/* AKCE */}
                <div className="schedule-actions" style={{ marginTop: 'auto', paddingTop: 6 }}>
                  {project.launchUrl && (
                    <a
                      href={project.launchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="launch-link"
                    >
                      <ExternalLink size={13} />
                      {project.launchLabel || t('openSource')}
                    </a>
                  )}
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    onClick={() => onScheduleProjectBlock(project, false)}
                  >
                    <CalendarPlus size={13} /> {t('toTodaySchedule')} ({project.defaultMinutes}m)
                  </button>
                  {project.isLearning && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onScheduleProjectBlock(project, true)}
                    >
                      <Brain size={13} /> {t('addReviewShort')}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isCreating && (
        <ProjectEditorModal
          profileId={profile.id}
          existing={editing}
          onClose={() => {
            setIsCreating(false);
            setEditing(null);
          }}
          onSave={(proj) => {
            onSaveProject(proj);
            setIsCreating(false);
            setEditing(null);
          }}
          onDelete={(id) => {
            onDeleteProject(id);
            setIsCreating(false);
            setEditing(null);
          }}
        />
      )}
    </section>
  );
}

interface ProjectEditorModalProps {
  profileId: string;
  existing: Project | null;
  onClose: () => void;
  onSave: (project: Project) => void;
  onDelete: (id: string) => void;
}

function ProjectEditorModal({
  profileId,
  existing,
  onClose,
  onSave,
  onDelete,
}: ProjectEditorModalProps) {
  const { t, lang, accentLabel } = useI18n();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [color, setColor] = useState<AccentColor>(existing?.color ?? 'teal');
  const [iconKey, setIconKey] = useState<IconKey>(existing?.iconKey ?? 'briefcase');
  const [isLearning, setIsLearning] = useState(existing?.isLearning ?? true);
  const [platformPreset, setPlatformPreset] = useState<PlatformPreset>(
    existing?.platformPreset ?? 'custom'
  );
  const [launchUrl, setLaunchUrl] = useState(existing?.launchUrl ?? '');
  const [launchLabel, setLaunchLabel] = useState(existing?.launchLabel ?? '');
  const [lastBookmarkNote, setLastBookmarkNote] = useState(existing?.lastBookmarkNote ?? '');
  const [defaultMinutes, setDefaultMinutes] = useState(existing?.defaultMinutes ?? 30);
  const [deadlineEnabled, setDeadlineEnabled] = useState(existing?.deadlineEnabled ?? false);
  const [deadlineDate, setDeadlineDate] = useState(existing?.deadlineDate ?? '');
  const [targetHours, setTargetHours] = useState(
    existing?.targetMinutes ? Math.round((existing.targetMinutes / 60) * 10) / 10 : 5
  );

  const presets: Array<{
    id: PlatformPreset;
    label: string;
    icon: IconKey;
    color: AccentColor;
    url: string;
    launchLabel: string;
    minutes: number;
  }> = [
    {
      id: 'duolingo',
      label: 'Duolingo',
      icon: 'duolingo',
      color: 'sage',
      url: 'https://www.duolingo.com/learn',
      launchLabel: lang === 'en' ? 'Open Duolingo' : 'Otevřít Duolingo',
      minutes: 15,
    },
    {
      id: 'databricks',
      label: 'Databricks',
      icon: 'databricks',
      color: 'terracotta',
      url: 'https://community.cloud.databricks.com/',
      launchLabel: lang === 'en' ? 'Open Databricks' : 'Otevřít Databricks',
      minutes: 45,
    },
    {
      id: 'web',
      label: t('presetWeb'),
      icon: 'globe',
      color: 'sky',
      url: 'https://',
      launchLabel: lang === 'en' ? 'Open study website' : 'Otevřít studijní web',
      minutes: 30,
    },
    {
      id: 'custom',
      label: t('presetCustom'),
      icon: 'briefcase',
      color: 'teal',
      url: '',
      launchLabel: '',
      minutes: 45,
    },
  ];

  const applyPreset = (preset: (typeof presets)[number]) => {
    setPlatformPreset(preset.id);
    setColor(preset.color);
    setIconKey(preset.icon);
    setDefaultMinutes(preset.minutes);
    setIsLearning(preset.id !== 'custom');
    if (preset.url) setLaunchUrl(preset.url);
    if (preset.launchLabel) setLaunchLabel(preset.launchLabel);
    if (!title.trim() && preset.id !== 'custom') setTitle(preset.label);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    onSave({
      id: existing?.id ?? generateId('proj'),
      profileId,
      title: title.trim(),
      description: description.trim() || undefined,
      color,
      iconKey,
      isLearning,
      platformPreset,
      launchUrl: launchUrl.trim() || undefined,
      launchLabel: launchLabel.trim() || undefined,
      lastBookmarkNote: lastBookmarkNote.trim() || undefined,
      defaultMinutes: Math.max(5, defaultMinutes),
      deadlineEnabled,
      deadlineDate: deadlineEnabled && deadlineDate ? deadlineDate : undefined,
      targetMinutes: deadlineEnabled ? Math.max(30, Math.round(targetHours * 60)) : existing?.targetMinutes,
      loggedMinutes: existing?.loggedMinutes ?? 0,
      milestones: existing?.milestones ?? [],
      spacedRepetition: existing?.spacedRepetition ?? {
        enabled: isLearning,
        stage: 0,
      },
    });
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="proj-modal-title">
      <div className="modal-panel">
        <div className="modal-header">
          <h2 id="proj-modal-title" className="modal-title">
            {existing ? t('editProjectTitle') : t('newProjectTitle')}
          </h2>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label={t('close')}>
            <X size={18} />
          </button>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          {!existing && (
            <div className="field">
              <span className="field-label" id="proj-preset-label">
                {t('quickSourcePreset')}
              </span>
              <div className="quick-chips" role="group" aria-labelledby="proj-preset-label">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={`chip-btn ${platformPreset === preset.id ? 'active' : ''}`}
                    aria-pressed={platformPreset === preset.id}
                    onClick={() => applyPreset(preset)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="proj-title">
              {t('nameLabel')}
            </label>
            <input
              id="proj-title"
              name="projectTitle"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'e.g. Duolingo — Spanish, Databricks certification…'
                  : 'Např. Duolingo — Španělština, Databricks certifikace…'
              }
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="proj-desc">
              {t('shortDescLabel')}
            </label>
            <input
              id="proj-desc"
              name="projectDescription"
              className="input"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                lang === 'en'
                  ? 'What is the goal of this project or course?'
                  : 'Co je cílem tohoto projektu nebo studia?'
              }
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="proj-mins">
                {t('defaultBlockMins')}
              </label>
              <input
                id="proj-mins"
                name="projectDefaultMinutes"
                type="number"
                min={5}
                max={240}
                step={5}
                className="input"
                value={defaultMinutes}
                onChange={(e) => setDefaultMinutes(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <span className="field-label" id="proj-color-label">
                {t('colorLabel')}
              </span>
              <div
                className="color-swatch-row"
                style={{ marginTop: 4 }}
                role="group"
                aria-labelledby="proj-color-label"
              >
                {ACCENTS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={`color-swatch accent-${c} ${color === c ? 'active' : ''}`}
                    title={accentLabel(c)}
                    aria-label={accentLabel(c)}
                    aria-pressed={color === c}
                    onClick={() => setColor(c)}
                  />
                ))}
              </div>
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input
              id="proj-is-learning"
              name="isLearning"
              type="checkbox"
              checked={isLearning}
              onChange={(e) => setIsLearning(e.target.checked)}
            />
            {t('learningCheckbox')}
          </label>

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="proj-url">
                {t('directLinkLabel')}
              </label>
              <input
                id="proj-url"
                name="launchUrl"
                type="url"
                className="input"
                value={launchUrl}
                onChange={(e) => setLaunchUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="proj-url-label">
                {t('linkButtonLabel')}
              </label>
              <input
                id="proj-url-label"
                name="launchLabel"
                className="input"
                value={launchLabel}
                onChange={(e) => setLaunchLabel(e.target.value)}
                placeholder={lang === 'en' ? 'e.g. Open Databricks' : 'Např. Otevřít Databricks'}
              />
            </div>
          </div>

          {isLearning && (
            <div className="field">
              <label className="field-label" htmlFor="proj-bookmark">
                {t('bookmarkFieldLabel')}
              </label>
              <textarea
                id="proj-bookmark"
                name="lastBookmarkNote"
                rows={2}
                className="textarea"
                value={lastBookmarkNote}
                onChange={(e) => setLastBookmarkNote(e.target.value)}
                placeholder={
                  lang === 'en'
                    ? 'e.g. Lesson 5 completed, review exercises next…'
                    : 'Např. Lekce 5 dokončena, příště zopakovat příklady…'
                }
              />
            </div>
          )}

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input
              id="proj-deadline-enabled"
              name="deadlineEnabled"
              type="checkbox"
              checked={deadlineEnabled}
              onChange={(e) => setDeadlineEnabled(e.target.checked)}
            />
            {t('enableDeadlineCheckbox')}
          </label>

          {deadlineEnabled && (
            <div className="form-row-2">
              <div className="field">
                <label className="field-label" htmlFor="proj-deadline">
                  {t('targetDateLabel')}
                </label>
                <input
                  id="proj-deadline"
                  name="deadlineDate"
                  type="date"
                  className="input"
                  value={deadlineDate}
                  onChange={(e) => setDeadlineDate(e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="proj-hours">
                  {t('estimatedHoursLabel')}
                </label>
                <input
                  id="proj-hours"
                  name="targetHours"
                  type="number"
                  min={1}
                  max={500}
                  step={0.5}
                  className="input"
                  value={targetHours}
                  onChange={(e) => setTargetHours(Number(e.target.value))}
                />
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginTop: 6 }}>
            {existing ? (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => onDelete(existing.id)}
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
                {t('save')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
