import { useEffect } from "react";

const KEYBOARD_INSET_CSS_VAR = "--keyboard-inset";
// How far the browser scrolled the visual viewport inside the layout viewport (iOS Safari does this
// while the keyboard is open). Sheets use it as their top limit so they never start above the visible area.
const KEYBOARD_OFFSET_TOP_CSS_VAR = "--keyboard-offset-top";

const updateKeyboardInset = () => {
  const viewport = window.visualViewport;

  if (!viewport) {
    document.documentElement.style.setProperty(KEYBOARD_INSET_CSS_VAR, "0px");
    document.documentElement.style.setProperty(KEYBOARD_OFFSET_TOP_CSS_VAR, "0px");
    return;
  }

  const keyboardInset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
  document.documentElement.style.setProperty(KEYBOARD_INSET_CSS_VAR, `${keyboardInset}px`);
  // The visual viewport can be panned to the bottom of the layout viewport while the keyboard is open (inset 0 but
  // offsetTop > 0), so the offset must not depend on the inset. Pinch zoom (scale > 1) moves it too and is no keyboard.
  const offsetTop = viewport.scale <= 1.01 ? Math.max(0, Math.round(viewport.offsetTop)) : 0;
  document.documentElement.style.setProperty(KEYBOARD_OFFSET_TOP_CSS_VAR, `${offsetTop}px`);
};

export const useKeyboardInset = () => {
  useEffect(() => {
    updateKeyboardInset();

    const viewport = window.visualViewport;

    window.addEventListener("resize", updateKeyboardInset);
    window.addEventListener("orientationchange", updateKeyboardInset);
    viewport?.addEventListener("resize", updateKeyboardInset);
    viewport?.addEventListener("scroll", updateKeyboardInset);

    return () => {
      window.removeEventListener("resize", updateKeyboardInset);
      window.removeEventListener("orientationchange", updateKeyboardInset);
      viewport?.removeEventListener("resize", updateKeyboardInset);
      viewport?.removeEventListener("scroll", updateKeyboardInset);
      document.documentElement.style.removeProperty(KEYBOARD_INSET_CSS_VAR);
      document.documentElement.style.removeProperty(KEYBOARD_OFFSET_TOP_CSS_VAR);
    };
  }, []);
};
