import type { IconKey } from '../types/models';
import { IconGraphic } from './IconGraphic';

interface ProfileAvatarProps {
  icon: IconKey;
  emoji?: string;
  size?: number;
}

/**
 * Zobrazí zvolenou emotikonu profilu, nebo fallback na vektorovou SVG ikonku.
 */
export function ProfileAvatar({ icon, emoji, size = 20 }: ProfileAvatarProps) {
  if (emoji) {
    return (
      <span
        aria-hidden="true"
        style={{
          fontSize: Math.round(size * 0.95),
          lineHeight: 1,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {emoji}
      </span>
    );
  }

  return <IconGraphic icon={icon} size={size} />;
}
