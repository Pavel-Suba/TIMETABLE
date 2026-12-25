import { useState } from 'react';
import { CalendarPlus, Clock, ExternalLink, Plus, Trash2 } from 'lucide-react';
import type { AccentColor, FamilyProfile, IconKey, InboxItem, Project } from '../types/models';
import { addDays, getTodayISO } from '../utils/dates';
import { IconGraphic } from './IconGraphic';

interface InboxViewProps {
  profile: FamilyProfile;
  projects: Project[];
  inboxItems: InboxItem[];
  onAddInboxItem: (item: Omit<InboxItem, 'id' | 'createdAt'>) => void;
  onScheduleInboxItem: (inboxId: string, dateISO: string, bandId: string) => void;
  onDeleteInboxItem: (inboxId: string) => void;
}

export function InboxView({
  profile,
  projects,
  inboxItems,
  onAddInboxItem,
  onScheduleInboxItem,
  onDeleteInboxItem,
}: InboxViewProps) {
  const todayISO = getTodayISO();
  const tomorrowISO = addDays(todayISO, 1);

  const [title, setTitle] = useState('');
  const [recommendedMinutes, setRecommendedMinutes] = useState(30);
  const [projectId, setProjectId] = useState('');
  const [launchUrl, setLaunchUrl] = useState('');
  const [note, setNote] = useState('');

  // Lokální výběr data a pásma pro jednotlivé položky při plánování
  const [targetDates, setTargetDates] = useState<Record<string, string>>({});
  const [targetBands, setTargetBands] = useState<Record<string, string>>({});

  const profileProjects = projects.filter((p) => p.profileId === profile.id);
  const items = inboxItems.filter((i) => i.profileId === profile.id);
  const defaultBand = profile.timeBands[0]?.id ?? 'morning';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const chosenProject = profileProjects.find((p) => p.id === projectId);

    onAddInboxItem({
      profileId: profile.id,
      title: title.trim(),
      projectId: chosenProject?.id,
      color: (chosenProject?.color ?? 'teal') as AccentColor,
      iconKey: (chosenProject?.iconKey ?? 'briefcase') as IconKey,
      recommendedMinutes: Math.max(5, recommendedMinutes),
      launchUrl: launchUrl.trim() || chosenProject?.launchUrl,
      launchLabel: chosenProject?.launchLabel,
      note: note.trim() || undefined,
    });

    setTitle('');
    setLaunchUrl('');
    setNote('');
  };

  return (
    <section aria-label="Šuplík úkolů">
      <div className="page-header">
        <div>
          <h1 className="page-title">Šuplík (Inbox)</h1>
          <p className="page-subtitle">
            Rychlé odkladiště úkolů bez data — až budeš plánovat den, jedním klikem je přesuneš do rozvrhu.
          </p>
        </div>
      </div>

      <form className="card card-pad form-grid" onSubmit={handleSubmit} style={{ marginBottom: 20 }}>
        <div className="form-row-2">
          <div className="field">
            <label className="field-label" htmlFor="inbox-title">
              Nový nápad nebo úkol
            </label>
            <input
              id="inbox-title"
              name="inboxTitle"
              className="input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Co chceš udělat, až bude chvíle?"
              required
            />
          </div>

          <div className="field">
            <label className="field-label" htmlFor="inbox-project">
              Projekt / učení (nepovinné)
            </label>
            <select
              id="inbox-project"
              name="inboxProjectId"
              className="select"
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                const found = profileProjects.find((p) => p.id === e.target.value);
                if (found) {
                  setRecommendedMinutes(found.defaultMinutes);
                  if (found.launchUrl) setLaunchUrl(found.launchUrl);
                }
              }}
            >
              <option value="">Bez projektu</option>
              {profileProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-row-2">
          <div className="field">
            <span className="field-label" id="inbox-mins-label">
              Doporučená délka
            </span>
            <div className="quick-chips" role="group" aria-labelledby="inbox-mins-label">
              {[10, 15, 30, 45, 60].map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`chip-btn ${recommendedMinutes === m ? 'active' : ''}`}
                  aria-pressed={recommendedMinutes === m}
                  onClick={() => setRecommendedMinutes(m)}
                >
                  {m} min
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="inbox-url">
              Odkaz (nepovinné)
            </label>
            <input
              id="inbox-url"
              name="inboxUrl"
              type="url"
              className="input"
              value={launchUrl}
              onChange={(e) => setLaunchUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <input
            id="inbox-note"
            name="inboxNote"
            className="input"
            style={{ flex: '1 1 240px' }}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Krátká poznámka (nepovinné)…"
            aria-label="Krátká poznámka (nepovinné)"
          />
          <button type="submit" className="btn btn-primary" id="btn-add-inbox">
            <Plus size={16} /> Uložit do šuplíku
          </button>
        </div>
      </form>

      {items.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: 'center', padding: '36px 20px' }}>
          <IconGraphic icon="check" size={44} />
          <h2 style={{ margin: '10px 0 4px', fontSize: 18 }}>Šuplík je krásně prázdný</h2>
          <p style={{ margin: 0, color: 'var(--ink-secondary)', fontSize: 14 }}>
            Všechny úkoly máš rozvržené v pásmech dne nebo splněné.
          </p>
        </div>
      ) : (
        <div className="band-cards">
          {items.map((item) => {
            const chosenDate = targetDates[item.id] ?? todayISO;
            const chosenBand = targetBands[item.id] ?? defaultBand;

            return (
              <article key={item.id} className={`schedule-card accent-${item.color}`}>
                <div style={{ marginLeft: 4, marginTop: 2 }}>
                  <IconGraphic icon={item.iconKey} size={24} />
                </div>

                <div className="schedule-card-body">
                  <div className="schedule-card-top">
                    <h3 className="schedule-card-title">{item.title}</h3>
                    <span className="duration-tag">
                      <Clock size={12} /> {item.recommendedMinutes} min
                    </span>
                  </div>

                  {item.note && <p className="schedule-note">{item.note}</p>}

                  {item.launchUrl && (
                    <div style={{ marginTop: 6 }}>
                      <a
                        href={item.launchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="launch-link"
                      >
                        <ExternalLink size={13} />
                        {item.launchLabel || 'Otevřít odkaz'}
                      </a>
                    </div>
                  )}

                  <div className="schedule-actions" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onScheduleInboxItem(item.id, todayISO, chosenBand)}
                    >
                      <CalendarPlus size={14} /> Dnes
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => onScheduleInboxItem(item.id, tomorrowISO, chosenBand)}
                    >
                      Zítra
                    </button>

                    <input
                      id={`inbox-date-${item.id}`}
                      name={`inboxDate-${item.id}`}
                      type="date"
                      className="input"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                      value={chosenDate}
                      onChange={(e) =>
                        setTargetDates((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      aria-label="Datum naplánování"
                    />

                    <select
                      id={`inbox-band-${item.id}`}
                      name={`inboxBand-${item.id}`}
                      className="select"
                      style={{ width: 'auto', padding: '5px 8px', fontSize: 12.5 }}
                      value={chosenBand}
                      onChange={(e) =>
                        setTargetBands((prev) => ({ ...prev, [item.id]: e.target.value }))
                      }
                      aria-label="Pásmo dne"
                    >
                      {profile.timeBands.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.label}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => onScheduleInboxItem(item.id, chosenDate, chosenBand)}
                    >
                      Zařadit
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-ghost btn-danger"
                      onClick={() => onDeleteInboxItem(item.id)}
                      aria-label={`Smazat ${item.title}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
