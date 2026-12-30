import { expect, test } from "./fixtures";
import type { GoListApp } from "./support/goListApp";

const iphoneUserAgent =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const firefoxUserAgent = "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";
const desktopUserAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

// Playwright's incognito contexts never get the real event (nor does the dev server have a manifest).
// Returns whether the page took over the installation (preventDefault).
const sendInstallPrompt = (device: GoListApp) =>
  device.page.evaluate(() => {
    const event = new Event("beforeinstallprompt", { cancelable: true });
    Reflect.set(event, "prompt", () => {
      Reflect.set(window, "__installPrompts", Number(Reflect.get(window, "__installPrompts") ?? 0) + 1);
      return Promise.resolve();
    });
    return !window.dispatchEvent(event);
  });

const installSheet = (device: GoListApp) =>
  device.page.getByRole("dialog").filter({ has: device.page.getByRole("heading", { name: "Install GoList" }) });

test.describe("install offer", () => {
  test("the button opens the browser's install dialog", async ({ app }) => {
    await expect(installSheet(app)).toHaveCount(0);
    expect(await sendInstallPrompt(app)).toBe(true);
    await installSheet(app).getByRole("button", { name: "Install app" }).click();
    await expect(installSheet(app)).toHaveCount(0);
    expect(await app.page.evaluate(() => Reflect.get(window, "__installPrompts"))).toBe(1);
  });

  test("stays away for a week after it was dismissed", async ({ app }) => {
    await sendInstallPrompt(app);
    await installSheet(app).getByRole("button", { name: "Not now" }).click();
    await expect(installSheet(app)).toHaveCount(0);

    await app.goto();
    await sendInstallPrompt(app);
    await app.addItem("milk");
    await expect(installSheet(app)).toHaveCount(0);

    await app.page.evaluate(() => {
      localStorage.setItem("golist.installOfferShownAt", String(Date.now() - 8 * 24 * 60 * 60 * 1000));
    });
    await app.goto();
    await sendInstallPrompt(app);
    await expect(installSheet(app)).toBeVisible();
  });

  test("waits until an open dialog is closed", async ({ app }) => {
    await app.openAddDialog();
    await sendInstallPrompt(app);
    await expect(app.page.getByRole("dialog")).toHaveCount(1);
    await expect(installSheet(app)).toHaveCount(0);
    await app.page.mouse.click(200, 4);
    await expect(installSheet(app)).toBeVisible();
  });

  test("shows the manual steps on iOS and in Firefox", async ({ newDevice }) => {
    const iphone = await newDevice({ contextOptions: { userAgent: iphoneUserAgent } });
    await iphone.page.goto("/");
    await expect(installSheet(iphone).getByText("Add to Home Screen")).toBeVisible();
    await installSheet(iphone).getByRole("button", { name: "Got it" }).click();
    await expect(installSheet(iphone)).toHaveCount(0);

    const firefox = await newDevice({ contextOptions: { userAgent: firefoxUserAgent } });
    await firefox.page.goto("/");
    await expect(installSheet(firefox).getByText("Open the browser menu")).toBeVisible();
  });

  test("leaves desktop browsers alone", async ({ newDevice }) => {
    const desktop = await newDevice({ contextOptions: { userAgent: desktopUserAgent } });
    await desktop.goto();
    expect(await sendInstallPrompt(desktop)).toBe(false);
    await desktop.addItem("milk");
    await expect(installSheet(desktop)).toHaveCount(0);
  });
});
