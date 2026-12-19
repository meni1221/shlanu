/**
 * Page scroll lock for popups and full-screen overlays.
 *
 * `overflow: hidden` on the body alone does not stop the page behind a
 * popup from scrolling on iOS Safari — a drag on the backdrop still moves
 * the content underneath. Pinning the body with `position: fixed` at the
 * current scroll offset freezes the background on every browser, and the
 * offset is restored when the last popup closes.
 *
 * Locks are counted, so nested popups (a confirmation over a form dialog)
 * keep the page frozen until the outermost one closes.
 */

let lockCount = 0;
let savedScrollY = 0;
let savedBodyStyle: Record<string, string> | null = null;
let savedHtmlOverscroll = '';

const BODY_PROPS = ['position', 'top', 'left', 'right', 'width', 'overflow'] as const;

export const lockScroll = (): void => {
  lockCount += 1;
  if (lockCount > 1) return;

  const { body, documentElement } = document;
  savedScrollY = window.scrollY;
  savedBodyStyle = Object.fromEntries(
    BODY_PROPS.map((prop) => [prop, body.style[prop]])
  );
  savedHtmlOverscroll = documentElement.style.overscrollBehavior;

  body.style.position = 'fixed';
  body.style.top = `-${savedScrollY}px`;
  body.style.left = '0';
  body.style.right = '0';
  body.style.width = '100%';
  body.style.overflow = 'hidden';
  documentElement.style.overscrollBehavior = 'none';
};

export const unlockScroll = (): void => {
  if (lockCount === 0) return;
  lockCount -= 1;
  if (lockCount > 0) return;

  const { body, documentElement } = document;
  if (savedBodyStyle) {
    for (const prop of BODY_PROPS) {
      body.style[prop] = savedBodyStyle[prop] ?? '';
    }
    savedBodyStyle = null;
  }
  documentElement.style.overscrollBehavior = savedHtmlOverscroll;

  // `scroll-behavior: smooth` is set on the page; restoring the offset
  // must be instant or the background visibly slides back into place.
  window.scrollTo({ top: savedScrollY, behavior: 'instant' as ScrollBehavior });
};
