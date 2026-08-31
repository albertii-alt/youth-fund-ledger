// Shared SVG icon library — all icons are inline SVGs, sized via width/height props.
// Default size is 16×16. All icons inherit `currentColor` for stroke/fill.

interface IconProps {
  size?: number;
  className?: string;
  'aria-hidden'?: boolean;
}

const defaults: IconProps = { size: 16, 'aria-hidden': true };

export function IconMenu({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <line x1="2" y1="4"  x2="14" y2="4"  stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <line x1="2" y1="8"  x2="14" y2="8"  stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <line x1="2" y1="12" x2="14" y2="12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconLock({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <rect x="3" y="7" width="10" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 7V5a3 3 0 1 1 6 0v2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <circle cx="8" cy="10.5" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconKey({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <circle cx="6" cy="7" r="3" stroke="currentColor" strokeWidth="1.5" />
      <path d="M9 9l5 5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 12l-1 1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconClipboard({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <rect x="4" y="3" width="8" height="11" rx="1" stroke="currentColor" strokeWidth="1.5" />
      <path d="M6 3V2h4v1" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="6" y1="7"  x2="10" y2="7"  stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="6" y1="9"  x2="10" y2="9"  stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <line x1="6" y1="11" x2="9"  y2="11" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
    </svg>
  );
}

export function IconExpenses({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <rect x="2" y="4" width="12" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.5" />
      <path d="M2 7h12" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
      <circle cx="5.5" cy="10" r="0.75" fill="currentColor" />
      <circle cx="8"   cy="10" r="0.75" fill="currentColor" />
    </svg>
  );
}

export function IconInfo({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
      <line x1="8" y1="7" x2="8" y2="11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="8" cy="5" r="0.85" fill="currentColor" />
    </svg>
  );
}

export function IconDownload({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <path d="M8 2v8" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M5 7l3 3 3-3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 12h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconSpinner({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={`icon-spin ${className ?? ''}`} aria-hidden={rest['aria-hidden'] ?? true}>
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeDasharray="24 10" />
    </svg>
  );
}

export function IconSearch({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <circle cx="6.5" cy="6.5" r="4" stroke="currentColor" strokeWidth="1.5" />
      <line x1="9.5" y1="9.5" x2="13.5" y2="13.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconEdit({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <path d="M11.5 2.5a1.414 1.414 0 0 1 2 2L5 13H3v-2L11.5 2.5z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconUndo({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <path d="M3 7a5 5 0 1 1 0 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M3 4v3h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconUserMinus({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <circle cx="6.5" cy="5" r="3" stroke="currentColor" strokeWidth="1.4" />
      <path d="M1 14c0-3 2.5-5 5.5-5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <line x1="11" y1="11" x2="15" y2="11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </svg>
  );
}

export function IconCheck({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <path d="M3 8l3.5 3.5L13 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconHalfCircle({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <path d="M8 2a6 6 0 0 1 0 12V2z" fill="currentColor" />
      <circle cx="8" cy="8" r="6" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

export function IconMinus({ size = 16, className, ...rest }: IconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg" className={className} aria-hidden={rest['aria-hidden'] ?? true}>
      <line x1="4" y1="8" x2="12" y2="8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
