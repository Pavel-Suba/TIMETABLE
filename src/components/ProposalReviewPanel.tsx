import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCheck,
  Clock,
  FolderKanban,
  Inbox,
  Pencil,
  Repeat,
  RotateCcw,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import type { DayOfWeek, FamilyProfile, Project } from '../types/models';
import type { PlannerProposal } from '../ai/types';
import { needsSafetyConfirmation } from '../ai/proposalEngine';
import type { AiUndoSnapshot } from '../store/useAiPlannerStore';
import { useI18n } from '../i18n/I18nContext';
import { ProfileAvatar } from './ProfileAvatar';

interface ProposalReviewPanelProps {
  profiles: FamilyProfile[];
  projects: Project[];
  proposals: PlannerProposal[];
  lastUndoSnapshot: AiUndoSnapshot | null;
  onUpdateProposal: (id: string, patch: Partial<PlannerProposal>) => void;
  onApplySingle: (proposal: PlannerProposal) => void;
  onApplyAll: () => void;
  onRejectSingle: (id: string) => void;
  onClearPending: () => void;
  onContinueRefining: () => void;
  onUndoLastApply: () => void;
}

export function ProposalReviewPanel({
  profiles,
  projects,
  proposals,
  lastUndoSnapshot,
  onUpdateProposal,
  onApplySingle,
  onApplyAll,
  onRejectSingle,
  onClearPending,
  onContinueRefining,
  onUndoLastApply,
}: ProposalReviewPanelProps) {
  const { t, lang, formatDayDate, dayShort, bandLabel } = useI18n();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDangerMode, setConfirmDangerMode] = useState<'all' | string | null>(null);

  const profileMap = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects]);

  const pendingProposals = useMemo(
    () => proposals.filter((p) => p.status === 'pending'),
    [proposals]
  );
  const appliedCount = useMemo(
    () => proposals.filter((p) => p.status === 'applied').length,
    [proposals]
  );

  // Roztřídění čekajících návrhů: Rozvrh podle data a pásma, zvlášť Šuplík, Projekty a Šablona
  const scheduleByDate = useMemo(() => {
    const map = new Map<string, PlannerProposal[]>();
    const sched = pendingProposals.filter((p) => p.entityType === 'schedule');
    for (const p of sched) {
      const key = p.date || 'undated';
      const arr = map.get(key) ?? [];
      arr.push(p);
      map.set(key, arr);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [pendingProposals]);

  const inboxProposals = useMemo(
    () => pendingProposals.filter((p) => p.entityType === 'inbox'),
    [pendingProposals]
  );
  const projectProposals = useMemo(
    () => pendingProposals.filter((p) => p.entityType === 'project'),
    [pendingProposals]
  );
  const templateProposals = useMemo(
    () => pendingProposals.filter((p) => p.entityType === 'template'),
    [pendingProposals]
  );

  const opLabel = (op: PlannerProposal['operation']): string => {
    if (op === 'create') return t('plannerActionCreate');
    if (op === 'update') return t('plannerActionUpdate');
    if (op === 'move') return t('plannerActionMove');
    return t('plannerActionDelete');
  };

  const opClass = (op: PlannerProposal['operation']): string => {
    if (op === 'create') return 'op-create';
    if (op === 'update') return 'op-update';
    if (op === 'move') return 'op-move';
    return 'op-delete';
  };

  const handleRequestApplyAll = () => {
    if (pendingProposals.length === 0) return;
    if (needsSafetyConfirmation(pendingProposals)) {
      setConfirmDangerMode('all');
      return;
    }
    onApplyAll();
  };

  const handleRequestApplySingle = (prop: PlannerProposal) => {
    if (prop.operation === 'delete' || prop.entityType === 'template') {
      setConfirmDangerMode(prop.id);
      return;
    }
    onApplySingle(prop);
  };

  const renderProposalCard = (prop: PlannerProposal) => {
    const profile = profileMap.get(prop.profileId) ?? profiles[0];
    const isEditing = editingId === prop.id;
    const band = profile?.timeBands.find((b) => b.id === prop.bandId);
    const linkedProject = prop.projectId ? projectMap.get(prop.projectId) : undefined;
    const profileProjects = projects.filter((p) => p.profileId === prop.profileId);

    return (
      <article
        key={prop.id}
        className={`proposal-card ${opClass(prop.operation)}`}
        data-proposal-id={prop.id}
      >
        <div className="proposal-card-head">
          <span className={`proposal-op-badge ${opClass(prop.operation)}`}>
            {opLabel(prop.operation)}
          </span>

          {profile && (
            <span className="proposal-profile-pill">
              <ProfileAvatar icon={profile.avatarIcon} emoji={profile.avatarEmoji} size={14} />
              <span>{profile.name}</span>
            </span>
          )}

          {prop.entityType === 'schedule' && band && (
            <span className="badge">{bandLabel(band)}</span>
          )}

          {prop.entityType === 'template' && prop.dayOfWeek && (
            <span className="badge">
              {dayShort(prop.dayOfWeek)}
              {band ? ` · ${bandLabel(band)}` : ''}
            </span>
          )}

          {prop.recommendedMinutes && prop.operation !== 'delete' && (
            <span className="duration-tag">
              <Clock size={11} /> {prop.recommendedMinutes} min
            </span>
          )}
        </div>

        {isEditing ? (
          <div className="proposal-inline-editor">
            <input
              className="input"
              value={prop.title}
              onChange={(e) => onUpdateProposal(prop.id, { title: e.target.value })}
              placeholder={t('taskNameLabel')}
            />

            <div className="form-row-2">
              <select
                className="select"
                value={prop.profileId}
                onChange={(e) => {
                  const nextProf = profileMap.get(e.target.value);
                  onUpdateProposal(prop.id, {
                    profileId: e.target.value,
                    bandId: nextProf?.timeBands[0]?.id ?? prop.bandId,
                  });
                }}
                aria-label={t('familyProfiles')}
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              {prop.entityType !== 'project' && (
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  className="input"
                  value={prop.recommendedMinutes ?? 30}
                  onChange={(e) =>
                    onUpdateProposal(prop.id, {
                      recommendedMinutes: Math.min(480, Math.max(5, Number(e.target.value) || 15)),
                    })
                  }
                  aria-label={t('customMinsLabel')}
                />
              )}
            </div>

            {prop.entityType === 'schedule' && (
              <div className="form-row-2">
                <input
                  type="date"
                  className="input"
                  value={prop.date ?? ''}
                  onChange={(e) => onUpdateProposal(prop.id, { date: e.target.value })}
                  aria-label={t('dayLabel')}
                />
                <select
                  className="select"
                  value={prop.bandId ?? profile?.timeBands[0]?.id ?? 'morning'}
                  onChange={(e) => onUpdateProposal(prop.id, { bandId: e.target.value })}
                  aria-label={t('timeBandLabel')}
                >
                  {(profile?.timeBands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {bandLabel(b)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {prop.entityType === 'template' && (
              <div className="form-row-2">
                <select
                  className="select"
                  value={prop.dayOfWeek ?? 1}
                  onChange={(e) =>
                    onUpdateProposal(prop.id, { dayOfWeek: Number(e.target.value) as DayOfWeek })
                  }
                  aria-label={t('daysOfWeek')}
                >
                  {([1, 2, 3, 4, 5, 6, 7] as DayOfWeek[]).map((d) => (
                    <option key={d} value={d}>
                      {dayShort(d)}
                    </option>
                  ))}
                </select>
                <select
                  className="select"
                  value={prop.bandId ?? profile?.timeBands[0]?.id ?? 'morning'}
                  onChange={(e) => onUpdateProposal(prop.id, { bandId: e.target.value })}
                  aria-label={t('timeBandLabel')}
                >
                  {(profile?.timeBands ?? []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {bandLabel(b)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {prop.entityType !== 'project' && profileProjects.length > 0 && (
              <select
                className="select"
                value={prop.projectId ?? ''}
                onChange={(e) =>
                  onUpdateProposal(prop.id, { projectId: e.target.value || undefined })
                }
                aria-label={t('linkProjectLabel')}
              >
                <option value="">{t('noProject')}</option>
                {profileProjects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            )}

            <input
              className="input"
              value={prop.suggestedTimeLabel ?? ''}
              onChange={(e) =>
                onUpdateProposal(prop.id, {
                  suggestedTimeLabel: e.target.value.trim() || undefined,
                })
              }
              placeholder={lang === 'en' ? 'Suggested time (e.g. ~19:00)' : 'Doporučený čas (např. cca 19:00)'}
            />

            <textarea
              rows={2}
              className="textarea"
              value={prop.note ?? ''}
              onChange={(e) =>
                onUpdateProposal(prop.id, { note: e.target.value || undefined })
              }
              placeholder={t('shortNotePlaceholder')}
            />

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => setEditingId(null)}
              >
                <Check size={13} /> {t('plannerDoneEdit')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <h4 className="proposal-title">{prop.title}</h4>
            {(prop.suggestedTimeLabel || linkedProject || prop.deadlineDate) && (
              <div className="proposal-meta-line">
                {prop.suggestedTimeLabel && <span>{prop.suggestedTimeLabel}</span>}
                {linkedProject && <span className="badge">{linkedProject.title}</span>}
                {prop.deadlineDate && (
                  <span className="badge">
                    {t('deadlinePrefix')}: {prop.deadlineDate}
                  </span>
                )}
              </div>
            )}
            {prop.note && <p className="proposal-note">{prop.note}</p>}
            {prop.milestones && prop.milestones.length > 0 && (
              <ul className="proposal-milestones">
                {prop.milestones.map((ms, idx) => (
                  <li key={`${prop.id}-ms-${idx}`}>{ms}</li>
                ))}
              </ul>
            )}
            {prop.reason && <p className="proposal-reason">{prop.reason}</p>}
          </>
        )}

        <div className="proposal-actions">
          <button
            type="button"
            className={`btn btn-sm ${prop.operation === 'delete' ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => handleRequestApplySingle(prop)}
          >
            <Check size={13} /> {t('plannerApproveItem')}
          </button>

          {prop.operation !== 'delete' && (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setEditingId(isEditing ? null : prop.id)}
            >
              <Pencil size={13} /> {isEditing ? t('plannerDoneEdit') : t('plannerEditItem')}
            </button>
          )}

          <button
            type="button"
            className="btn btn-sm btn-ghost btn-danger"
            onClick={() => onRejectSingle(prop.id)}
            aria-label={`${t('plannerRejectItem')} ${prop.title}`}
          >
            <Trash2 size={13} /> {t('plannerRejectItem')}
          </button>
        </div>
      </article>
    );
  };

  return (
    <aside className="planner-review-panel card" aria-label={t('plannerProposalsTitle')}>
      <div className="planner-review-header">
        <h2 className="planner-review-title">
          {lang === 'en' ? 'Plan to review' : 'Plán ke kontrole'}
        </h2>
        <span className="planner-review-sub">
          {pendingProposals.length > 0
            ? `${pendingProposals.length} ${t('plannerStatusPending').toLowerCase()}`
            : appliedCount > 0
              ? `${appliedCount} ${t('plannerStatusApplied').toLowerCase()}`
              : t('plannerAutoSaved')}
        </span>
      </div>

      {/* 1-KLIK UNDO BANNER PO APLIKOVÁNÍ */}
      {lastUndoSnapshot && (
        <div className="planner-undo-banner" role="status">
          <span>
            {t('plannerAppliedToast')} ({lastUndoSnapshot.appliedCount})
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onUndoLastApply}
            id="btn-planner-undo"
          >
            <RotateCcw size={13} /> {t('plannerUndoBtn')}
          </button>
        </div>
      )}

      {/* BEZPEČNOSTNÍ POJISTKA PRO MAZÁNÍ / ŠABLONY / >3 ZMĚNY */}
      {confirmDangerMode && (
        <div className="planner-danger-box" role="alertdialog" aria-label={t('plannerDangerWarningTitle')}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800 }}>
            <ShieldAlert size={18} />
            <span>{t('plannerDangerWarningTitle')}</span>
          </div>
          <p style={{ margin: '6px 0 10px', fontSize: 13 }}>{t('plannerDangerWarningDesc')}</p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm btn-danger-solid"
              onClick={() => {
                if (confirmDangerMode === 'all') {
                  onApplyAll();
                } else {
                  const found = pendingProposals.find((p) => p.id === confirmDangerMode);
                  if (found) onApplySingle(found);
                }
                setConfirmDangerMode(null);
              }}
            >
              <AlertTriangle size={13} /> {t('plannerDangerConfirmBtn')}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setConfirmDangerMode(null)}
            >
              <X size={13} /> {t('cancel')}
            </button>
          </div>
        </div>
      )}

      {pendingProposals.length === 0 ? (
        <div className="planner-review-empty">
          <Calendar size={32} style={{ opacity: 0.45 }} />
          <p>{t('plannerProposalsEmpty')}</p>
        </div>
      ) : (
        <div className="planner-review-groups">
          {/* ROZVRH PODLE DNŮ */}
          {scheduleByDate.map(([dateKey, items]) => (
            <div key={dateKey} className="proposal-group">
              <div className="proposal-group-header">
                <Calendar size={14} />
                <strong>
                  {dateKey === 'undated' ? t('plannerEntitySchedule') : formatDayDate(dateKey)}
                </strong>
                <span className="mono" style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>
                  {dateKey !== 'undated' ? dateKey : ''}
                </span>
              </div>
              <div className="proposal-group-list">
                {items.map(renderProposalCard)}
              </div>
            </div>
          ))}

          {/* ŠUPLÍK */}
          {inboxProposals.length > 0 && (
            <div className="proposal-group">
              <div className="proposal-group-header">
                <Inbox size={14} />
                <strong>{t('plannerGroupInbox')}</strong>
              </div>
              <div className="proposal-group-list">
                {inboxProposals.map(renderProposalCard)}
              </div>
            </div>
          )}

          {/* PROJEKTY */}
          {projectProposals.length > 0 && (
            <div className="proposal-group">
              <div className="proposal-group-header">
                <FolderKanban size={14} />
                <strong>{t('plannerGroupProjects')}</strong>
              </div>
              <div className="proposal-group-list">
                {projectProposals.map(renderProposalCard)}
              </div>
            </div>
          )}

          {/* TÝDENNÍ ŠABLONA */}
          {templateProposals.length > 0 && (
            <div className="proposal-group">
              <div className="proposal-group-header">
                <Repeat size={14} />
                <strong>{t('plannerGroupTemplates')}</strong>
              </div>
              <div className="proposal-group-list">
                {templateProposals.map(renderProposalCard)}
              </div>
            </div>
          )}
        </div>
      )}

      {pendingProposals.length > 0 && (
        <div className="planner-review-footer">
          <button
            type="button"
            className="btn btn-primary planner-footer-main"
            onClick={handleRequestApplyAll}
            id="btn-planner-confirm-all"
            title={`${t('plannerConfirmAll')} (${pendingProposals.length})`}
            aria-label={`${t('plannerConfirmAll')} (${pendingProposals.length})`}
          >
            <CheckCheck size={15} /> {lang === 'en' ? 'Confirm' : 'Potvrdit'}
          </button>
          <button
            type="button"
            className="btn planner-footer-main"
            onClick={onContinueRefining}
            title={t('plannerContinueChat')}
            aria-label={t('plannerContinueChat')}
          >
            {lang === 'en' ? 'Refine' : 'Upřesnit'}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-danger planner-footer-icon"
            onClick={onClearPending}
            title={t('plannerClearPending')}
            aria-label={t('plannerClearPending')}
          >
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </aside>
  );
}
