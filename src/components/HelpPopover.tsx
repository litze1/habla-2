// Help Popover Component
import { useState, useRef, useEffect, type ReactNode } from 'react';
import { HelpCircle, X } from 'lucide-react';
import { t, type Locale } from '../i18n';

interface HelpPopoverProps {
  helpKey: keyof typeof import('../i18n/de').de.help;
  locale: Locale;
  children: ReactNode | ((state: { open: boolean; setOpen: (open: boolean) => void }) => ReactNode);
  position?: 'top' | 'bottom' | 'left' | 'right';
}

export function HelpPopover({ helpKey, locale, children, position = 'top' }: HelpPopoverProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
        if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
          setOpen(false);
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const helpText = t(locale, `help.${helpKey}`);

  const positions = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  const arrowPositions = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-[6px] border-transparent border-t-gray-800',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-[6px] border-transparent border-b-gray-800',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-[6px] border-transparent border-l-gray-800',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-[6px] border-transparent border-r-gray-800',
  };

  return (
    <div className="relative inline-flex">
      <button
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
        aria-label={t(locale, 'app.help') || 'Hilfe'}
        aria-expanded={open}
      >
        <HelpCircle className="w-5 h-5" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className={`fixed z-50 max-w-xs px-3 py-2.5 text-sm text-white bg-gray-900 rounded-lg shadow-lg animate-popover-enter ${positions[position]}`}
          role="tooltip"
        >
          <div className={arrowPositions[position]} />
          <div className="flex items-start gap-2">
            <div className="flex-1">{helpText}</div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="text-white/60 hover:text-white p-0.5 flex-shrink-0"
              aria-label={t(locale, 'app.close') || 'Schließen'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {typeof children === 'function' ? children({ open, setOpen }) : children}
    </div>
  );
}

// Inline help icon for settings
export function SettingsHelpIcon({ helpKey, locale }: { helpKey: keyof typeof import('../i18n/de').de.help; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
        if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
          setOpen(false);
        }
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const helpText = t(locale, `help.${helpKey}`);

  return (
    <div className="relative inline-flex">
      <button
        ref={triggerRef}
        onClick={(e) => {
          e.stopPropagation();
          setOpen(!open);
        }}
        className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
        aria-label={t(locale, 'app.help') || 'Hilfe'}
        aria-expanded={open}
      >
        <HelpCircle className="w-5 h-5" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="fixed z-50 max-w-xs px-3 py-2.5 text-sm text-white bg-gray-900 rounded-lg shadow-lg animate-popover-enter bottom-full left-1/2 -translate-x-1/2 mb-2"
          role="tooltip"
        >
          <div className="top-full left-1/2 -translate-x-1/2 border-t-[6px] border-transparent border-t-gray-800 absolute w-0 h-0" />
          <div className="flex items-start gap-2">
            <div className="flex-1">{helpText}</div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
              }}
              className="text-white/60 hover:text-white p-0.5 flex-shrink-0"
              aria-label={t(locale, 'app.close') || 'Schließen'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}