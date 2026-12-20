// Viewports of the Brise visual comparison (see docs/design/brise/brise-reference.md).
export type ViewportId =
  | "320x568"
  | "360x780"
  | "375x667"
  | "390x844"
  | "412x915"
  | "430x932"
  | "844x390"
  | "820x1180"
  | "1280x800"
  | "1440x900";

export type VisualViewport = { id: ViewportId; width: number; height: number; label: string };

export const viewports: Record<ViewportId, VisualViewport> = {
  "320x568": { id: "320x568", width: 320, height: 568, label: "Smartphone 320 (iPhone SE 1)" },
  "360x780": { id: "360x780", width: 360, height: 780, label: "Smartphone 360 (Android klein)" },
  "375x667": { id: "375x667", width: 375, height: 667, label: "Smartphone 375 (iPhone SE 2/3)" },
  "390x844": { id: "390x844", width: 390, height: 844, label: "Smartphone 390 (iPhone 14)" },
  "412x915": { id: "412x915", width: 412, height: 915, label: "Smartphone 412 (Pixel 7)" },
  "430x932": { id: "430x932", width: 430, height: 932, label: "Smartphone 430 (iPhone 14 Pro Max)" },
  "844x390": { id: "844x390", width: 844, height: 390, label: "Smartphone Querformat 844×390" },
  "820x1180": { id: "820x1180", width: 820, height: 1180, label: "iPad 820×1180" },
  "1280x800": { id: "1280x800", width: 1280, height: 800, label: "Desktop 1280×800" },
  "1440x900": { id: "1440x900", width: 1440, height: 900, label: "Desktop 1440×900" },
};

export const phoneViewports: readonly ViewportId[] = ["320x568", "360x780", "375x667", "390x844", "412x915", "430x932"];
export const phoneAndLandscape: readonly ViewportId[] = [...phoneViewports, "844x390"];
export const tabletViewports: readonly ViewportId[] = ["820x1180"];
export const desktopViewports: readonly ViewportId[] = ["1280x800", "1440x900"];

// Height of the simulated on-screen keyboard (portrait phones). The reference
// draws the same grey area (`?kb=`), the app harness paints it as an overlay.
export const keyboardHeight = 300;
