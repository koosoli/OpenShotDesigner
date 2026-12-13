import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Escape scrolling toolbars without detaching the menu from its keyboard/dismiss root. */
export function PanelMenu({ children, className, onClick }: {
  children: ReactNode;
  className: string;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = ref.current;
    const trigger = menu?.previousElementSibling;
    if (!menu || !trigger || !menu.showPopover) return;
    menu.showPopover();
    const place = () => {
      const { left, top, bottom } = trigger.getBoundingClientRect();
      const x = Math.max(8, Math.min(left, window.innerWidth - menu.offsetWidth - 8));
      const y = bottom + 4 + menu.offsetHeight <= window.innerHeight - 8
        ? bottom + 4 : Math.max(8, top - menu.offsetHeight - 4);
      menu.style.inset = `${y}px auto auto ${x}px`;
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      if (menu.matches(':popover-open')) menu.hidePopover();
    };
  }, []);
  return (
    <div ref={ref} popover={typeof HTMLElement !== 'undefined' && typeof HTMLElement.prototype.showPopover === 'function' ? 'manual' : undefined} onClick={onClick}
      className={`panel-menu ${className}`}>
      {children}
    </div>
  );
}
