import { useState } from 'react';
import type { IconKey } from '../types/models';
import { ICON_CATEGORIES, type IconCategoryId } from '../data/iconMeta';
import { useI18n } from '../i18n/I18nContext';
import { IconGraphic } from './IconGraphic';

interface IconPickerProps {
  value: IconKey;
  onChange: (key: IconKey) => void;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  compact?: boolean;
  kidsMode?: boolean;
}

export function IconPicker({
  value,
  onChange,
  ariaLabelledBy,
  ariaLabel,
  compact = false,
  kidsMode = false,
}: IconPickerProps) {
  const { lang, iconLabel } = useI18n();
  const [category, setCategory] = useState<IconCategoryId>('all');

  const activeCategory =
    ICON_CATEGORIES.find((c) => c.id === category) ?? ICON_CATEGORIES[0];
  const iconSize = compact ? 20 : kidsMode ? 30 : 26;
  const btnMinWidth = compact ? 36 : kidsMode ? 50 : 44;

  return (
    <div className="icon-picker-wrapper">
      <div className="icon-category-tabs" role="tablist" aria-label={lang === 'en' ? 'Icon categories' : 'Kategorie ikon'}>
        {ICON_CATEGORIES.map((cat) => {
          const active = cat.id === category;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              className={`icon-category-tab ${active ? 'active' : ''}`}
              onClick={() => setCategory(cat.id)}
            >
              {lang === 'en' ? cat.labelEn : cat.labelCs}
            </button>
          );
        })}
      </div>

      <div
        className={`icon-picker-grid ${compact ? 'icon-picker-grid--compact' : ''} ${kidsMode ? 'icon-picker-grid--kids' : ''}`}
        role="group"
        aria-labelledby={ariaLabelledBy}
        aria-label={ariaLabel}
        style={{
          gridTemplateColumns: `repeat(auto-fill, minmax(${btnMinWidth}px, 1fr))`,
        }}
      >
        {activeCategory.icons.map((key) => {
          const label = iconLabel(key);
          return (
            <button
              key={key}
              type="button"
              className={`icon-pick-btn ${compact ? 'icon-pick-btn--compact' : ''} ${kidsMode ? 'icon-pick-btn--kids' : ''} ${value === key ? 'active' : ''}`}
              onClick={() => onChange(key)}
              title={label}
              aria-label={label}
              aria-pressed={value === key}
            >
              <IconGraphic icon={key} size={iconSize} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
