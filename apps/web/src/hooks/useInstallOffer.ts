import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { getInstallMode } from "../domain/installOffer";
import { readDisplayEnvironment } from "../domain/iosBrowserTab";
import type { PopupId } from "./usePopupStack";

// Not in TypeScript's DOM types: only Chromium browsers have it.
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<unknown>;
}

declare global {
  interface WindowEventMap {
    beforeinstallprompt: BeforeInstallPromptEvent;
  }
}

const shownAtStorageKey = "golist.installOfferShownAt";
const repeatAfterMs = 7 * 24 * 60 * 60 * 1000;

// Invite links on iOS get their own sheet (useInviteLanding); do not stack a second one on that visit.
const openedWithInvite = new URLSearchParams(window.location.search).has("shareToken");

// Captured at module scope: the browser sends the event once per page load, possibly before React has mounted.
let promptEvent: BeforeInstallPromptEvent | null = null;
let notifyPromptChange = () => {};

const setPromptEvent = (event: BeforeInstallPromptEvent | null) => {
  promptEvent = event;
  notifyPromptChange();
};

window.addEventListener("beforeinstallprompt", (event) => {
  // On desktop the browser keeps its own install UI.
  if (getInstallMode(readDisplayEnvironment(), true) === "prompt") {
    event.preventDefault();
    setPromptEvent(event);
  }
});

const subscribe = (onChange: () => void) => {
  notifyPromptChange = onChange;
  return () => { notifyPromptChange = () => {}; };
};

const hasPromptEvent = () => promptEvent !== null;

type InstallOfferOptions = {
  isLoaded: boolean;
  isPopupOpen: boolean;
  openPopup: (id: PopupId) => void;
  closePopup: (id: PopupId) => void;
};

// Offers to install GoList when it runs in a mobile browser: once no other popup is open, at most once a week.
export const useInstallOffer = ({ isLoaded, isPopupOpen, openPopup, closePopup }: InstallOfferOptions) => {
  const hasPrompt = useSyncExternalStore(subscribe, hasPromptEvent);
  const installMode = useMemo(() => {
    const mode = getInstallMode(readDisplayEnvironment(), hasPrompt);
    return mode === "ios" && openedWithInvite ? null : mode;
  }, [hasPrompt]);

  useEffect(() => {
    if (!isLoaded || isPopupOpen || !installMode) {
      return;
    }
    if (Date.now() - Number(localStorage.getItem(shownAtStorageKey)) < repeatAfterMs) {
      return;
    }
    // Stored on opening, so every way of closing the sheet (back gesture, reload, ...) counts.
    localStorage.setItem(shownAtStorageKey, String(Date.now()));
    openPopup("install");
  }, [isLoaded, isPopupOpen, installMode, openPopup]);

  const closeInstallOffer = useCallback(() => closePopup("install"), [closePopup]);

  const installApp = useCallback(() => {
    // Must run inside the tap; the browser accepts each event only once.
    void promptEvent?.prompt();
    setPromptEvent(null);
    closePopup("install");
  }, [closePopup]);

  return { installMode, installApp, closeInstallOffer };
};
