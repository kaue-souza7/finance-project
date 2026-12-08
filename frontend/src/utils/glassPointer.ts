const GLASS_CONTROL_SELECTOR =
  'button[class*="rounded"], a[class*="rounded"][class*="bg-gradient-to-r"]';

interface PendingPoint {
  element: HTMLElement;
  x: number;
  y: number;
}

/**
 * Makes the specular highlight of glass controls follow the pointer.
 * The material itself is CSS-only; this only updates two custom properties.
 */
export function initGlassPointer(): void {
  if (typeof window === "undefined") return;

  const root = document.documentElement;
  if (root.dataset.glassPointer === "on") return;

  const finePointer = window.matchMedia("(pointer: fine)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reducedMotion.matches) return;

  root.dataset.glassPointer = "on";

  let frame = 0;
  let pending: PendingPoint | null = null;

  const flush = () => {
    frame = 0;
    if (!pending) return;

    const { element, x, y } = pending;
    element.style.setProperty("--glass-pointer-x", `${x}px`);
    element.style.setProperty("--glass-pointer-y", `${y}px`);
    pending = null;
  };

  const handlePointerMove = (event: PointerEvent) => {
    const target = (event.target as Element | null)?.closest?.(
      GLASS_CONTROL_SELECTOR,
    );

    if (!(target instanceof HTMLElement)) return;

    const rect = target.getBoundingClientRect();
    pending = {
      element: target,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };

    if (!frame) frame = window.requestAnimationFrame(flush);
  };

  document.addEventListener("pointermove", handlePointerMove, {
    passive: true,
  });
}
