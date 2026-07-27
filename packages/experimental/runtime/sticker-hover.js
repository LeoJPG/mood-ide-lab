(() => {
  'use strict';

  const CLASS_NAME = 'mood-sticker-peek';
  const DEFAULT_BOUNDS = Object.freeze({ right: 12, bottom: 20, width: 310, height: 62 });
  let frame = 0;
  let lastX = -1;
  let lastY = -1;
  let workbench = null;

  function px(style, name, fallback) {
    const value = Number.parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  }

  function update() {
    frame = 0;
    workbench ||= document.querySelector('.monaco-workbench');
    if (!workbench) return;

    const style = getComputedStyle(workbench);
    const right = px(style, '--mood-sticker-hit-right', DEFAULT_BOUNDS.right);
    const bottom = px(style, '--mood-sticker-hit-bottom', DEFAULT_BOUNDS.bottom);
    const width = px(style, '--mood-sticker-hit-width', DEFAULT_BOUNDS.width);
    const height = px(style, '--mood-sticker-hit-height', DEFAULT_BOUNDS.height);
    const inside = lastX >= innerWidth - right - width
      && lastX <= innerWidth - right
      && lastY >= innerHeight - bottom - height
      && lastY <= innerHeight - bottom;

    workbench.classList.toggle(CLASS_NAME, inside);
  }

  function schedule(event) {
    lastX = event.clientX;
    lastY = event.clientY;
    if (!frame) frame = requestAnimationFrame(update);
  }

  addEventListener('pointermove', schedule, { passive: true });
  addEventListener('pointerleave', () => {
    workbench?.classList.remove(CLASS_NAME);
  }, { passive: true });
  addEventListener('resize', update, { passive: true });
})();
