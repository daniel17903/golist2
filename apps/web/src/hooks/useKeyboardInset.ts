import { useEffect } from "react";

const KEYBOARD_INSET_CSS_VAR = "--keyboard-inset";
// How far the browser scrolled the visual viewport inside the layout viewport (iOS Safari does this
// while the keyboard is open). Sheets use it as their top limit so they never start above the visible area.
const KEYBOARD_OFFSET_TOP_CSS_VAR = "--keyboard-offset-top";

let lastVisibleHeight = Infinity;

// A focused field that sits below the fixed part of a sheet (e.g. the quantity of an item without one, in
// landscape where the whole sheet scrolls) can end up behind the keyboard once the inset shrinks the sheet.
const keepFocusedFieldVisible = () => {
  const active = document.activeElement;
  if (active instanceof HTMLElement && active.closest(".modal")) {
    active.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
};

const updateKeyboardInset = () => {
  const viewport = window.visualViewport;

  if (!viewport) {
    document.documentElement.style.setProperty(KEYBOARD_INSET_CSS_VAR, "0px");
    document.documentElement.style.setProperty(KEYBOARD_OFFSET_TOP_CSS_VAR, "0px");
    lastVisibleHeight = Infinity;
    return;
  }

  const keyboardInset = Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop));
  document.documentElement.style.setProperty(KEYBOARD_INSET_CSS_VAR, `${keyboardInset}px`);
  // The visual viewport can be panned to the bottom of the layout viewport while the keyboard is open (inset 0 but
  // offsetTop > 0), so the offset must not depend on the inset. Pinch zoom (scale > 1) moves it too and is no keyboard.
  const isPinchZoomed = viewport.scale > 1.01;
  const offsetTop = isPinchZoomed ? 0 : Math.max(0, Math.round(viewport.offsetTop));
  document.documentElement.style.setProperty(KEYBOARD_OFFSET_TOP_CSS_VAR, `${offsetTop}px`);
  // The sheets shrink with the visible height: afterwards the focused field may need to be scrolled back in. Not
  // while pinch-zoomed: zooming shrinks the visual viewport too, and the user is positioning the view on purpose.
  if (viewport.height < lastVisibleHeight && !isPinchZoomed) {
    keepFocusedFieldVisible();
  }
  lastVisibleHeight = viewport.height;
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
