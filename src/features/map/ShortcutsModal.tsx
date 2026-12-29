import { useEffect, useRef } from 'react';
import { Keyboard, X } from 'lucide-react';
import { TRANSLATIONS } from '@/i18n/translations';
import { useMapStore } from '@/store/useMapStore';

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const locale = useMapStore((s) => s.locale);
  const t = TRANSLATIONS[locale];
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0E14]/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="atlas-modal-enter w-full max-w-md rounded-[1.5rem] border border-white/10 bg-white/[0.04] p-1.5 shadow-2xl">
        <div className="rounded-[calc(1.5rem-0.375rem)] border border-white/10 bg-[#131823] p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#F5A623]">
                <Keyboard className="h-4 w-4" aria-hidden="true" />
                <span>AtlasGG</span>
              </div>
              <h2
                id="shortcuts-modal-title"
                className="font-display mt-1 text-lg font-bold text-white"
              >
                {t.shortcuts.title}
              </h2>
              <p className="text-xs text-[#94A3B8]">{t.shortcuts.subtitle}</p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={t.garages.close}
              className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-[#1B2230] text-[#94A3B8] hover:text-white"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <ul className="mt-4 divide-y divide-white/[0.07]">
            {t.shortcuts.items.map((item) => (
              <li key={item.key} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-[#CBD5E1]">{item.desc}</span>
                <kbd className="font-mono-num rounded-md border border-white/15 bg-[#0B0E14] px-2 py-0.5 text-xs font-semibold text-[#FBBF24]">
                  {item.key}
                </kbd>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
