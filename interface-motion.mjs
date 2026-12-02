// Animate deliberate navigation only. Routine background refreshes stay still.
export function initInterfaceMotion() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)'), active = new WeakMap();
  // Next/previous slide the calendar in from that side; other changes (view, Today) fade and settle.
  document.addEventListener('click', event => {
    const button = reduced.matches ? null : event.target.closest('button[data-calendar-view], #previous-period, #next-period, #calendar-today');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    const side = button.id === 'next-period' ? 1 : button.id === 'previous-period' ? -1 : 0;
    const from = side ? { opacity: .35, transform: `translateX(${side * 28}px)` } : { opacity: .4, transform: 'translateY(6px) scale(.995)' };
    requestAnimationFrame(() => {
      for (const view of document.querySelectorAll('#week-view, #month-view, #year-view, #mobile-month-agenda, #mobile-week-days')) {
        if (!view.getClientRects().length || !view.animate) continue;
        active.get(view)?.cancel();
        active.set(view, view.animate([from, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' }));
      }
    });
  });
}
