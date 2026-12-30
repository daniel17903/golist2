import { isIosBrowserTab, type DisplayEnvironment } from "./iosBrowserTab";

// How GoList can be installed from this browser: with the browser's own install dialog, or by hand through
// the menu (iOS and Firefox give web pages no way to start the installation).
export type InstallMode = "prompt" | "ios" | "firefox";

// Null when there is nothing to offer: already running as the installed app, not a phone or tablet, or a
// browser that cannot install the app (or already has: then it never sends the install prompt event).
export const getInstallMode = (environment: DisplayEnvironment, hasInstallPrompt: boolean): InstallMode | null => {
  if (isIosBrowserTab(environment)) {
    // In-app browsers (Instagram, ...) have no "Safari/" in their user agent and cannot add to the home screen.
    return environment.userAgent.includes("Safari/") ? "ios" : null;
  }
  if (environment.displayModeStandalone || !environment.userAgent.includes("Android")) {
    return null;
  }
  if (hasInstallPrompt) {
    return "prompt";
  }
  return environment.userAgent.includes("Firefox/") ? "firefox" : null;
};
