import { Directive, ElementRef, Input, OnChanges, inject } from '@angular/core';

/**
 * Animates an element's number from its previous value to a new one with an
 * eased count-up (the "live hype" effect on the admin dashboard KPIs). Re-runs
 * whenever the bound value changes, so realtime increments animate too.
 */
@Directive({ selector: '[countUp]', standalone: true })
export class CountUpDirective implements OnChanges {
  @Input('countUp') value = 0;
  private readonly el = inject(ElementRef<HTMLElement>).nativeElement;
  private current = 0;

  ngOnChanges(): void {
    const to = this.value || 0;
    if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.current = to;
      this.el.textContent = to.toLocaleString();
      return;
    }
    const from = this.current;
    const start = performance.now();
    const dur = 900;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const eased = 1 - Math.pow(1 - t, 3);
      this.el.textContent = Math.round(from + (to - from) * eased).toLocaleString();
      if (t < 1) requestAnimationFrame(tick);
      else this.current = to;
    };
    requestAnimationFrame(tick);
  }
}
