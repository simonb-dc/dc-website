/* Every page the automatic checks cover. Add new pages here. */
export const pages = [
  { name: "services", path: "/services/" },
  { name: "about-us", path: "/about-us/" },
];

/* The widths every page is checked at, and the Figma frame each falls in. */
export const widths = [
  { width: 375, frame: "mobile" },
  { width: 640, frame: "tablet" },
  { width: 1280, frame: "desktop" },
  { width: 1920, frame: "desktop" },
] as const;

export type Frame = (typeof widths)[number]["frame"];
