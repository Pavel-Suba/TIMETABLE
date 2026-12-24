import type { IconKey } from '../types/models';

interface IconGraphicProps {
  icon: IconKey;
  size?: number;
  className?: string;
}

/**
 * Vlastní ostré barevné SVG ilustrace/piktogramy.
 * Skvěle fungují jak v dětském módu pro 3leté, 5leté i 8leté děti,
 * tak v tiskovém A4 PDF na ledničku (100% vektorové).
 */
export function IconGraphic({ icon, size = 28, className }: IconGraphicProps) {
  const s = size;

  switch (icon) {
    case 'sun':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="10.5" fill="#FBBF24" stroke="#D97706" strokeWidth="2.5" />
          <path
            d="M24 5v5M24 38v5M5 24h5M38 24h5M10.6 10.6l3.5 3.5M33.9 33.9l3.5 3.5M37.4 10.6l-3.5 3.5M14.1 33.9l-3.5 3.5"
            stroke="#F59E0B"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'cloud-sun':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="31" cy="17" r="7.5" fill="#FBBF24" stroke="#D97706" strokeWidth="2.2" />
          <path
            d="M15 36h18a8 8 0 0 0 1.4-15.8A10.5 10.5 0 0 0 14 21.5 7.5 7.5 0 0 0 15 36Z"
            fill="#E0F2FE"
            stroke="#38BDF8"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'sunset':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 30a13 13 0 0 1 26 0" fill="#FB923C" stroke="#EA580C" strokeWidth="2.5" />
          <path d="M6 34h36M12 40h24" stroke="#F59E0B" strokeWidth="3" strokeLinecap="round" />
          <path d="M24 8v6M11 15l4 4M37 15l-4 4" stroke="#FB923C" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'moon':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M35.5 29.8A14 14 0 0 1 18.2 12.5a14 14 0 1 0 17.3 17.3Z"
            fill="#FDE68A"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="34" cy="13" r="2.2" fill="#F59E0B" />
          <circle cx="39" cy="20" r="1.6" fill="#F59E0B" />
        </svg>
      );
    case 'toothbrush':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M9 38L33 14" stroke="#0EA5E9" strokeWidth="5.5" strokeLinecap="round" />
          <rect x="27" y="10" width="12" height="7" rx="3" transform="rotate(-45 27 10)" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.2" />
          <circle cx="38" cy="18" r="3" fill="#7DD3FC" />
          <circle cx="34" cy="23" r="2" fill="#BAE6FD" />
        </svg>
      );
    case 'tshirt':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M16 10l-9 6 4 8 5-2v17h16V22l5 2 4-8-9-6a8 8 0 0 1-16 0Z"
            fill="#FDBA74"
            stroke="#EA580C"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="25" r="3.5" fill="#FFF7ED" />
        </svg>
      );
    case 'breakfast':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M9 24h30a15 15 0 0 1-30 0Z" fill="#FEF08A" stroke="#CA8A04" strokeWidth="2.5" />
          <path d="M16 18c0-3 2-4 2-6M24 18c0-3 2-4 2-6M32 18c0-3 2-4 2-6" stroke="#EA580C" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M15 39h18" stroke="#CA8A04" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'backpack':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M18 14v-3a6 6 0 0 1 12 0v3" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
          <rect x="11" y="14" width="26" height="26" rx="8" fill="#5EEAD4" stroke="#0F766E" strokeWidth="2.5" />
          <rect x="16" y="25" width="16" height="10" rx="4" fill="#FEF3C7" stroke="#0F766E" strokeWidth="2.2" />
          <path d="M19 20h10" stroke="#0F766E" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'toys':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="24" width="14" height="14" rx="3" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.4" />
          <rect x="24" y="24" width="14" height="14" rx="3" fill="#93C5FD" stroke="#2563EB" strokeWidth="2.4" />
          <rect x="17" y="10" width="14" height="14" rx="3" fill="#FDE047" stroke="#CA8A04" strokeWidth="2.4" />
          <circle cx="24" cy="17" r="2.2" fill="#CA8A04" />
        </svg>
      );
    case 'book':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M8 13c5-2 11-2 16 2 5-4 11-4 16-2v23c-5-2-11-2-16 2-5-4-11-4-16-2V13Z" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M24 15v23" stroke="#2563EB" strokeWidth="2.4" />
          <path d="M13 20h6M29 20h6M13 26h6M29 26h6" stroke="#60A5FA" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'duolingo':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="9" width="32" height="30" rx="14" fill="#58CC02" stroke="#3F9B00" strokeWidth="2.4" />
          <circle cx="18.5" cy="22" r="5.5" fill="#FFFFFF" />
          <circle cx="29.5" cy="22" r="5.5" fill="#FFFFFF" />
          <circle cx="19.5" cy="22" r="2.4" fill="#1F2937" />
          <circle cx="28.5" cy="22" r="2.4" fill="#1F2937" />
          <path d="M21 28l3 4 3-4h-6Z" fill="#F59E0B" />
        </svg>
      );
    case 'databricks':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8L40 16.5L24 25L8 16.5L24 8Z" fill="#FF6B4A" stroke="#C83E21" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M8 24L24 32.5L40 24" stroke="#C83E21" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8 31.5L24 40L40 31.5" stroke="#FF6B4A" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'globe':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#DBEAFE" stroke="#2563EB" strokeWidth="2.5" />
          <ellipse cx="24" cy="24" rx="7" ry="15" stroke="#2563EB" strokeWidth="2.2" />
          <path d="M9.5 24h29M12 16.5h24M12 31.5h24" stroke="#2563EB" strokeWidth="2.1" />
        </svg>
      );
    case 'laptop':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="11" width="28" height="20" rx="3.5" fill="#E2E8F0" stroke="#334155" strokeWidth="2.5" />
          <path d="M6 35h36l-3-4H9l-3 4Z" fill="#94A3B8" stroke="#334155" strokeWidth="2.3" strokeLinejoin="round" />
        </svg>
      );
    case 'soccer':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#FFFFFF" stroke="#1E293B" strokeWidth="2.5" />
          <polygon points="24,16 30,20.5 27.8,27.5 20.2,27.5 18,20.5" fill="#1E293B" />
          <path d="M24 16V9M30 20.5l7-2.5M27.8 27.5l4.2 6.5M20.2 27.5L16 34M18 20.5L11 18" stroke="#1E293B" strokeWidth="2.2" />
        </svg>
      );
    case 'music':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M19 34V14l18-4v20" stroke="#0F766E" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="15" cy="35" r="5" fill="#2DD4BF" stroke="#0F766E" strokeWidth="2.4" />
          <circle cx="33" cy="31" r="5" fill="#2DD4BF" stroke="#0F766E" strokeWidth="2.4" />
        </svg>
      );
    case 'art':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 9C15.2 9 8 15.8 8 24s7.2 15 16 15c2.6 0 4.5-1.7 4.5-3.9 0-1.3-.5-2.1-.5-2.8 0-1.3 1-2.3 2.4-2.3h3.6c3.3 0 6-2.7 6-6C40 15.6 32.8 9 24 9Z"
            fill="#FEF3C7"
            stroke="#D97706"
            strokeWidth="2.5"
          />
          <circle cx="16.5" cy="21" r="2.7" fill="#EF4444" />
          <circle cx="22.5" cy="16" r="2.7" fill="#3B82F6" />
          <circle cx="30" cy="18" r="2.7" fill="#22C55E" />
          <circle cx="17" cy="28.5" r="2.7" fill="#F59E0B" />
        </svg>
      );
    case 'bath':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M8 24h32v4a10 10 0 0 1-10 10H18A10 10 0 0 1 8 28v-4Z" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.5" />
          <circle cx="17" cy="16" r="4" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" />
          <circle cx="26" cy="13" r="3" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" />
          <circle cx="33" cy="17" r="2.3" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="2" />
        </svg>
      );
    case 'bed':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="8" y="23" width="32" height="12" rx="4" fill="#FDE68A" stroke="#D97706" strokeWidth="2.5" />
          <rect x="11" y="18" width="10" height="6" rx="3" fill="#FFFFFF" stroke="#D97706" strokeWidth="2.2" />
          <path d="M8 14v25M40 24v15" stroke="#92400E" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'bike':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="13.5" cy="32" r="7" fill="#ECFDF5" stroke="#059669" strokeWidth="2.8" />
          <circle cx="34.5" cy="32" r="7" fill="#ECFDF5" stroke="#059669" strokeWidth="2.8" />
          <path d="M13.5 32l8.5-12h9l3.5 12M22 20l4 12h-12.5M18 15h6" stroke="#047857" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'pencil':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 37l3-10L31 10l7 7-17 17-10 3Z" fill="#FDE047" stroke="#B45309" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M27 14l7 7" stroke="#B45309" strokeWidth="2.4" />
        </svg>
      );
    case 'heart':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 39S9 29.8 9 19a8.5 8.5 0 0 1 15-5.4A8.5 8.5 0 0 1 39 19c0 10.8-15 20-15 20Z"
            fill="#FDA4AF"
            stroke="#E11D48"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'star':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M24 7l5.1 10.4 11.4 1.7-8.2 8 1.9 11.4L24 33.1 13.8 38.5l1.9-11.4-8.2-8 11.4-1.7L24 7Z"
            fill="#FBBF24"
            stroke="#D97706"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'trophy':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 10h18v11a9 9 0 0 1-18 0V10Z" fill="#FDE047" stroke="#CA8A04" strokeWidth="2.5" />
          <path d="M15 14h-5v4a5 5 0 0 0 5 5M33 14h5v4a5 5 0 0 1-5 5" stroke="#CA8A04" strokeWidth="2.5" />
          <path d="M24 30v7M17 37h14" stroke="#CA8A04" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'dumbbell':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 24h18" stroke="#334155" strokeWidth="4" strokeLinecap="round" />
          <rect x="9" y="15" width="6" height="18" rx="3" fill="#64748B" stroke="#1E293B" strokeWidth="2.2" />
          <rect x="33" y="15" width="6" height="18" rx="3" fill="#64748B" stroke="#1E293B" strokeWidth="2.2" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M18 15v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" stroke="#1F5566" strokeWidth="2.6" />
          <rect x="9" y="15" width="30" height="23" rx="5" fill="#D5E8ED" stroke="#1F5566" strokeWidth="2.5" />
          <path d="M9 24h30" stroke="#1F5566" strokeWidth="2.2" />
        </svg>
      );
    case 'brain':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="14.5" fill="#FFEDE5" stroke="#C45D3E" strokeWidth="2.5" />
          <path
            d="M24 14v20M17 19c2 0 3 2 3 4s-1 4-3 4M31 19c-2 0-3 2-3 4s1 4 3 4"
            stroke="#C45D3E"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'rocket':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8c7 5 9 13 9 20l-9 5-9-5c0-7 2-15 9-20Z" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="24" cy="20" r="3.5" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.2" />
          <path d="M19 34l5 6 5-6" fill="#FB923C" stroke="#EA580C" strokeWidth="2.2" strokeLinejoin="round" />
        </svg>
      );
    case 'coffee':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 20h20v11a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8V20Z" fill="#FEF3C7" stroke="#92400E" strokeWidth="2.5" />
          <path d="M31 22h4a4 4 0 0 1 0 8h-4" stroke="#92400E" strokeWidth="2.5" />
          <path d="M17 14c0-2 1.5-3 1.5-4.5M24 14c0-2 1.5-3 1.5-4.5" stroke="#B45309" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'check':
    default:
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#DCFCE7" stroke="#15803D" strokeWidth="2.5" />
          <path d="M17 24.5l5 5 10-10.5" stroke="#15803D" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}
