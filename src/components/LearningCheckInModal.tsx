import { useState } from 'react';
import { Brain, Check, X } from 'lucide-react';
import type { FamilyProfile, Project, ReviewRating, ScheduleItem } from '../types/models';
import { calculateNextReview } from '../utils/learning';
import { formatCzechDayDate } from '../utils/dates';

interface LearningCheckInModalProps {
  profile: FamilyProfile;
  item: ScheduleItem;
  project: Project;
  onClose: () => void;
  onComplete: (params: {
    itemId: string;
    rating: ReviewRating;
    bookmarkNote: string;
    updatedLaunchUrl: string;
    scheduleReview: boolean;
    reviewBandId: string;
    actualMinutes: number;
  }) => void;
}

export function LearningCheckInModal({
  profile,
  item,
  project,
  onClose,
  onComplete,
}: LearningCheckInModalProps) {
  const [rating, setRating] = useState<ReviewRating>('medium');
  const [bookmarkNote, setBookmarkNote] = useState(
    project.lastBookmarkNote ?? item.note ?? ''
  );
  const [updatedLaunchUrl, setUpdatedLaunchUrl] = useState(
    item.launchUrl ?? project.launchUrl ?? ''
  );
  const [scheduleReview, setScheduleReview] = useState(true);
  const [reviewBandId, setReviewBandId] = useState(
    item.bandId || profile.timeBands[profile.timeBands.length - 1]?.id || 'evening'
  );
  const [actualMinutes, setActualMinutes] = useState(
    item.actualMinutes ?? item.recommendedMinutes
  );

  const preview = calculateNextReview(project.spacedRepetition, rating, item.date);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="learning-checkin-title">
      <div className="modal-panel">
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Brain size={22} />
            <h2 id="learning-checkin-title" className="modal-title">
              Dokončit učení & naplánovat opakování
            </h2>
          </div>
          <button type="button" className="btn btn-ghost btn-icon" onClick={onClose} aria-label="Zavřít">
            <X size={18} />
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: 14, color: 'var(--ink-secondary)' }}>
          <strong>{project.title}</strong> · blok <em>{item.title}</em>
        </p>

        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            onComplete({
              itemId: item.id,
              rating,
              bookmarkNote,
              updatedLaunchUrl,
              scheduleReview,
              reviewBandId,
              actualMinutes: Math.max(1, actualMinutes),
            });
          }}
        >
          <div className="field">
            <span className="field-label" id="learning-rating-label">
              Jak ti dnešní látka šla?
            </span>
            <div className="quick-chips" role="group" aria-labelledby="learning-rating-label">
              {(
                [
                  { id: 'hard', label: 'Těžké — zopakovat zítra' },
                  { id: 'medium', label: 'Střední — standardní krok' },
                  { id: 'easy', label: 'Lehké — delší rozestup' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`chip-btn ${rating === opt.id ? 'active' : ''}`}
                  aria-pressed={rating === opt.id}
                  onClick={() => setRating(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5, fontWeight: 600 }}>
            <input
              id="learning-schedule-review"
              name="scheduleReview"
              type="checkbox"
              checked={scheduleReview}
              onChange={(e) => setScheduleReview(e.target.checked)}
            />
            Automaticky vložit opakovací blok do rozvrhu
          </label>

          {scheduleReview && (
            <div
              className="bookmark-box"
              style={{ display: 'flex', flexDirection: 'column', gap: 8 }}
            >
              <div>
                <strong>Další opakování (#{preview.reviewStep}):</strong>{' '}
                {formatCzechDayDate(preview.nextState.nextReviewDate!)} (za {preview.intervalDays}{' '}
                {preview.intervalDays === 1 ? 'den' : preview.intervalDays < 5 ? 'dny' : 'dní'})
              </div>
              <div className="field">
                <label className="field-label" htmlFor="review-band">
                  Do kterého pásma dne opakování zařadit?
                </label>
                <select
                  id="review-band"
                  name="reviewBandId"
                  className="select"
                  value={reviewBandId}
                  onChange={(e) => setReviewBandId(e.target.value)}
                >
                  {profile.timeBands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.label} ({b.hint})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="field">
            <label className="field-label" htmlFor="bookmark-note">
              Záložka „Kde jsem skončil“ (zobrazí se při dalším studiu i opakování)
            </label>
            <textarea
              id="bookmark-note"
              name="bookmarkNote"
              rows={2}
              className="textarea"
              value={bookmarkNote}
              onChange={(e) => setBookmarkNote(e.target.value)}
              placeholder="Např. Dokončen modul 4 (Spark SQL), příště začít cvičením 2…"
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label className="field-label" htmlFor="actual-mins">
                Skutečně strávený čas (min)
              </label>
              <input
                id="actual-mins"
                name="actualMinutes"
                type="number"
                min={1}
                max={360}
                className="input"
                value={actualMinutes}
                onChange={(e) => setActualMinutes(Number(e.target.value))}
              />
            </div>

            <div className="field">
              <label className="field-label" htmlFor="bookmark-url">
                Aktualizovat URL lekce (nepovinné)
              </label>
              <input
                id="bookmark-url"
                name="updatedLaunchUrl"
                type="url"
                className="input"
                value={updatedLaunchUrl}
                onChange={(e) => setUpdatedLaunchUrl(e.target.value)}
                placeholder="https://..."
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" className="btn" onClick={onClose}>
              Zrušit
            </button>
            <button type="submit" className="btn btn-primary">
              <Check size={16} /> Uložit & dokončit
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
