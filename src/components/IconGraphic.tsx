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
    case 'alarm':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 13l-4 4M37 13l4 4M14 37l-3 4M34 37l3 4" stroke="#DC2626" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="11" cy="12" r="4" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.2" />
          <circle cx="37" cy="12" r="4" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.2" />
          <circle cx="24" cy="25" r="13.5" fill="#FEF2F2" stroke="#DC2626" strokeWidth="2.6" />
          <path d="M24 17v8l5.5 3.5" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'wash-hands':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M12 12h11a4 4 0 0 1 4 4v3" stroke="#64748B" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M27 23c0 0-3 3.5-3 5.5a3 3 0 0 0 6 0c0-2-3-5.5-3-5.5Z" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2" />
          <path d="M10 31h14l4-4 4 4-3 7H14a4 4 0 0 1-4-4v-3Z" fill="#FDE68A" stroke="#D97706" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="35" cy="26" r="2.4" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.8" />
          <circle cx="19" cy="24" r="2" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.8" />
        </svg>
      );
    case 'shower':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 13h10a8 8 0 0 1 8 8" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
          <path d="M18 22h20a10 10 0 0 0-20 0Z" fill="#CBD5E1" stroke="#475569" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M21 28v3M28 29v4M35 28v3M24 35v4M32 35v4" stroke="#0EA5E9" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'toilet':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="13" y="8" width="12" height="16" rx="3" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2.4" />
          <path d="M13 24h22v3a10 10 0 0 1-10 10h-2a10 10 0 0 1-10-10v-3Z" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M17 37l-1 4h14l-1-4" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="19" cy="14" r="1.8" fill="#38BDF8" />
        </svg>
      );
    case 'pajamas':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M15 9l-8 5 3.5 7 4.5-2v20h18V19l4.5 2L41 14l-8-5-9 5-9-5Z" fill="#C4B5FD" stroke="#6D28D9" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="24" cy="21" r="1.8" fill="#FEF08A" />
          <circle cx="24" cy="28" r="1.8" fill="#FEF08A" />
          <circle cx="24" cy="35" r="1.8" fill="#FEF08A" />
          <path d="M18 16l2 2M30 16l-2 2" stroke="#6D28D9" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'sleep':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="15" fill="#E0E7FF" stroke="#4F46E5" strokeWidth="2.4" />
          <path d="M14 26h9l-9 9h9" stroke="#4338CA" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M25 18h7l-7 7h7" stroke="#6366F1" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M31 11h5l-5 5h5" stroke="#818CF8" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'snack':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 14c-1-4 1-7 4-8" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M26 11c4-2 8-1 9 3-4 2-7 1-9-3Z" fill="#4ADE80" stroke="#15803D" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 15c-6 0-12 4-12 12 0 7 4 13 9 13 1.5 0 2.5-.8 3-.8s1.5.8 3 .8c5 0 9-6 9-13 0-8-6-12-12-12Z" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="19" cy="23" r="2" fill="#FEE2E2" />
        </svg>
      );
    case 'lunch':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="24" r="13.5" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.5" />
          <circle cx="24" cy="24" r="8.5" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="2" />
          <path d="M7 13v22M5 13v6a2 2 0 0 0 4 0v-6" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M41 13v22M41 13c2.5 2 2.5 7 0 9" stroke="#475569" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'dinner':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 24h28a14 14 0 0 1-28 0Z" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.5" />
          <path d="M16 17c0-2.5 2-3.5 2-5.5M24 17c0-2.5 2-3.5 2-5.5M32 17c0-2.5 2-3.5 2-5.5" stroke="#EA580C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M15 39h18" stroke="#C2410C" strokeWidth="2.8" strokeLinecap="round" />
          <circle cx="24" cy="30" r="2.2" fill="#FEF3C7" />
        </svg>
      );
    case 'water':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M24 8S12 21 12 29a12 12 0 0 0 24 0c0-8-12-21-12-21Z" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M18 30a6 6 0 0 0 6 6" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
        </svg>
      );
    case 'cooking':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M11 22h26v12a6 6 0 0 1-6 6H17a6 6 0 0 1-6-6V22Z" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.4" />
          <path d="M7 23h4M37 23h4" stroke="#9A3412" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M18 16c0-2 2-3 2-5M24 16c0-2 2-3 2-5M30 16c0-2 2-3 2-5" stroke="#FB923C" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'school':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M8 21L24 10l16 11v18H8V21Z" fill="#FEF3C7" stroke="#B45309" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="20" y="29" width="8" height="10" rx="1.5" fill="#92400E" />
          <circle cx="24" cy="21" r="3.5" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2" />
          <path d="M24 10V5M24 5h5l-1.5 2.5L29 10h-5" stroke="#DC2626" strokeWidth="2" fill="#FCA5A5" strokeLinejoin="round" />
        </svg>
      );
    case 'after-school':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="17" cy="18" r="5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.2" />
          <circle cx="31" cy="18" r="5" fill="#93C5FD" stroke="#1D4ED8" strokeWidth="2.2" />
          <path d="M9 36c0-5 3.6-8 8-8s8 3 8 8" fill="#FED7AA" stroke="#C2410C" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M23 36c0-5 3.6-8 8-8s8 3 8 8" fill="#DBEAFE" stroke="#1D4ED8" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="11" r="2.6" fill="#FDE047" stroke="#CA8A04" strokeWidth="1.8" />
        </svg>
      );
    case 'calendar':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="9" y="12" width="30" height="27" rx="5" fill="#FFFFFF" stroke="#0F766E" strokeWidth="2.4" />
          <path d="M9 19h30" stroke="#0F766E" strokeWidth="2.4" />
          <path d="M17 8v7M31 8v7" stroke="#0F766E" strokeWidth="2.8" strokeLinecap="round" />
          <rect x="15" y="25" width="5" height="5" rx="1" fill="#5EEAD4" />
          <rect x="23" y="25" width="5" height="5" rx="1" fill="#FDBA74" />
          <rect x="15" y="32" width="5" height="4" rx="1" fill="#BAE6FD" />
        </svg>
      );
    case 'phone':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path
            d="M15 10l6 6-3.5 4.5a20 20 0 0 0 10 10L32 27l6 6c-1.5 5-5 7-9 7-11 0-21-10-21-21 0-4 2-7.5 7-9Z"
            fill="#BBF7D0"
            stroke="#15803D"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <path d="M29 12a8 8 0 0 1 7 7M29 17a3 3 0 0 1 3 3" stroke="#16A34A" strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    case 'car':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M10 26l4-10h20l4 10" fill="#93C5FD" stroke="#1D4ED8" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="7" y="25" width="34" height="10" rx="4" fill="#60A5FA" stroke="#1D4ED8" strokeWidth="2.4" />
          <circle cx="15" cy="36" r="4" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <circle cx="33" cy="36" r="4" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <circle cx="12" cy="30" r="1.8" fill="#FEF08A" />
          <circle cx="36" cy="30" r="1.8" fill="#FEF08A" />
        </svg>
      );
    case 'bus':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="9" width="28" height="27" rx="5" fill="#FDE047" stroke="#A16207" strokeWidth="2.4" />
          <rect x="14" y="14" width="20" height="10" rx="2" fill="#E0F2FE" stroke="#0284C7" strokeWidth="2" />
          <circle cx="16" cy="30" r="2.2" fill="#FFFFFF" stroke="#A16207" strokeWidth="1.6" />
          <circle cx="32" cy="30" r="2.2" fill="#FFFFFF" stroke="#A16207" strokeWidth="1.6" />
          <path d="M15 36v4M33 36v4" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'swimming':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="17" cy="18" r="4.5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.2" />
          <path d="M22 25l6-6 7 4" stroke="#0284C7" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M6 31c3-3 6 3 9 0s6 3 9 0 6 3 9 0 6 3 9 0" stroke="#0EA5E9" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M6 38c3-3 6 3 9 0s6 3 9 0 6 3 9 0 6 3 9 0" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'walk':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="25" cy="11" r="4" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.2" />
          <path d="M24 16l-2 11M22 27l-7 11M22 27l8 4 3 7M24 19l8 4M24 19l-7 4" stroke="#047857" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'dog':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M12 19c-3-6 2-10 6-6M36 19c3-6-2-10-6-6" fill="#D97706" stroke="#92400E" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="24" cy="25" r="12" fill="#FDE68A" stroke="#92400E" strokeWidth="2.4" />
          <circle cx="19.5" cy="23" r="1.9" fill="#1E293B" />
          <circle cx="28.5" cy="23" r="1.9" fill="#1E293B" />
          <ellipse cx="24" cy="28" rx="3" ry="2.2" fill="#78350F" />
          <path d="M21 31.5c1.5 1.8 4.5 1.8 6 0" stroke="#78350F" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'gamepad':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="7" y="16" width="34" height="19" rx="9" fill="#DDD6FE" stroke="#6D28D9" strokeWidth="2.5" />
          <path d="M16 22v7M12.5 25.5h7" stroke="#5B21B6" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="31" cy="23.5" r="2" fill="#EF4444" />
          <circle cx="34.5" cy="27" r="2" fill="#22C55E" />
        </svg>
      );
    case 'tv':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M18 10l6 6 6-6" stroke="#475569" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="8" y="16" width="32" height="22" rx="4" fill="#CBD5E1" stroke="#334155" strokeWidth="2.4" />
          <rect x="12" y="20" width="24" height="14" rx="2" fill="#7DD3FC" stroke="#0284C7" strokeWidth="2" />
          <path d="M22 24l6 3-6 3v-6Z" fill="#FFFFFF" />
        </svg>
      );
    case 'meditation':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <circle cx="24" cy="13" r="4.5" fill="#FDBA74" stroke="#C2410C" strokeWidth="2.2" />
          <path d="M24 20c-6 0-10 5-10 9 3 1 6 1 10-1 4 2 7 2 10 1 0-4-4-9-10-9Z" fill="#99F6E4" stroke="#0F766E" strokeWidth="2.3" strokeLinejoin="round" />
          <path d="M12 36c4-3 8-3 12 0 4-3 8-3 12 0" stroke="#0F766E" strokeWidth="2.8" strokeLinecap="round" />
        </svg>
      );
    case 'medicine':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <g transform="rotate(-35 24 24)">
            <rect x="10" y="17" width="28" height="14" rx="7" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2.5" />
            <path d="M24 17h7a7 7 0 0 1 0 14h-7V17Z" fill="#FCA5A5" stroke="#DC2626" strokeWidth="2.5" />
          </g>
          <circle cx="35" cy="13" r="2.2" fill="#FDE047" />
        </svg>
      );
    case 'doctor':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="15" width="28" height="24" rx="5" fill="#FEF2F2" stroke="#DC2626" strokeWidth="2.4" />
          <path d="M18 15v-3a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v3" stroke="#DC2626" strokeWidth="2.4" />
          <path d="M24 21v12M18 27h12" stroke="#EF4444" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'vacuum':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M16 10l12 24" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
          <path d="M13 10h6" stroke="#0F766E" strokeWidth="3" strokeLinecap="round" />
          <rect x="20" y="32" width="16" height="7" rx="3" fill="#5EEAD4" stroke="#0F766E" strokeWidth="2.3" />
          <path d="M10 38h6M12 31l2-2M37 22l2 2" stroke="#F59E0B" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'laundry':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <rect x="10" y="9" width="28" height="30" rx="4" fill="#F1F5F9" stroke="#334155" strokeWidth="2.4" />
          <path d="M10 16h28" stroke="#334155" strokeWidth="2" />
          <circle cx="24" cy="27" r="8" fill="#BAE6FD" stroke="#0284C7" strokeWidth="2.4" />
          <path d="M18 28c2-2 4 2 6 0s4 2 6 0" stroke="#0284C7" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="15" cy="12.5" r="1.4" fill="#38BDF8" />
        </svg>
      );
    case 'shopping':
      return (
        <svg width={s} height={s} viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
          <path d="M8 12h5l4 18h18l4-13H15" fill="#FEF3C7" stroke="#D97706" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="19" cy="36" r="3" fill="#92400E" />
          <circle cx="33" cy="36" r="3" fill="#92400E" />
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
