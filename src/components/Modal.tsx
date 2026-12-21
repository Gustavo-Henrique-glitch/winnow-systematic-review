import { useEffect, type ReactNode } from 'react';

interface ModalProps {
  children: ReactNode;
  onClose?: () => void;
  labelledBy?: string;
  widthClassName?: string;
}

/** Shared dialog shell: backdrop, centered surface, Escape and backdrop close. */
export default function Modal({
  children,
  onClose,
  labelledBy,
  widthClassName = 'max-w-[480px]',
}: ModalProps) {
  useEffect(() => {
    if (!onClose) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`w-full ${widthClassName} max-h-[90vh] overflow-y-auto rounded-2xl border border-line bg-surface p-6 shadow-[0_28px_70px_-24px_rgba(23,34,29,0.45)] motion-safe:animate-rise`}
      >
        {children}
      </div>
    </div>
  );
}
