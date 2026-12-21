export default function Logo({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#1E5748" />
      <rect x="14" y="16" width="36" height="6.5" rx="3.25" fill="#F5F0E4" />
      <rect x="14" y="28.5" width="27" height="6.5" rx="3.25" fill="#F5F0E4" />
      <rect x="14" y="41" width="17" height="6.5" rx="3.25" fill="#D8A13F" />
      <circle cx="45" cy="44.5" r="4.2" fill="#D8A13F" />
    </svg>
  );
}
