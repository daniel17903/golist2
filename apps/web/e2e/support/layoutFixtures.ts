import { expect, test as base } from "../fixtures";
import { GoListApp } from "./goListApp";
import { installTestFont, waitForTestFont } from "./layout";
import { installSimulatedVisualViewport } from "./simulatedKeyboard";

// Same `app` fixture as the shared one, but with the deterministic test font
// installed before the first navigation (see installTestFont) and, for the
// keyboard specs, the simulated visualViewport (see simulatedKeyboard.ts).
export const test = base.extend<{ simulateKeyboard: boolean }>({
  simulateKeyboard: [false, { option: true }],

  app: async ({ page, initOptions, simulateKeyboard }, use, testInfo) => {
    await installTestFont(page);
    if (simulateKeyboard) {
      await installSimulatedVisualViewport(page);
    }
    const app = await GoListApp.install(page, initOptions);
    await app.goto();
    await waitForTestFont(page);
    await use(app);
    if (testInfo.status !== testInfo.expectedStatus) {
      await testInfo.attach("device-console.txt", { body: app.consoleMessages.join("\n"), contentType: "text/plain" });
    }
    expect(app.pageErrors, "uncaught page errors").toEqual([]);
  },
});

export { expect };
