import { describe, expect, it } from "vitest";
import { getInstallMode } from "./installOffer";
import type { DisplayEnvironment } from "./iosBrowserTab";

const environment = (userAgent: string, overrides: Partial<DisplayEnvironment> = {}): DisplayEnvironment => ({
  userAgent,
  platform: "",
  maxTouchPoints: 5,
  standalone: undefined,
  displayModeStandalone: false,
  ...overrides,
});

const androidChrome = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0 Mobile Safari/537.36";
const androidFirefox = "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";
const iosSafari =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const iosInstagram =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0";
const desktopChrome = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36";

describe("getInstallMode", () => {
  it.each([
    ["Chrome on Android with an install prompt", environment(androidChrome), true, "prompt"],
    ["Chrome on Android without one (already installed)", environment(androidChrome), false, null],
    ["Firefox on Android", environment(androidFirefox), false, "firefox"],
    ["Safari on iOS", environment(iosSafari, { standalone: false }), false, "ios"],
    ["an in-app browser on iOS", environment(iosInstagram), false, null],
    ["desktop Chrome", environment(desktopChrome), true, null],
    ["the installed app on Android", environment(androidFirefox, { displayModeStandalone: true }), false, null],
    ["the installed app on iOS", environment(iosSafari, { standalone: true }), false, null],
  ])("%s", (_name, display, hasInstallPrompt, expected) => {
    expect(getInstallMode(display, hasInstallPrompt)).toBe(expected);
  });
});
