/* Every page the automatic checks cover. Add new pages here. */
export const pages = [
  { name: "home", path: "/" },
  { name: "services", path: "/services/" },
  { name: "about-us", path: "/about-us/" },
  { name: "work", path: "/work/" },
  { name: "contact", path: "/contact/" },
  { name: "work-tag-ux-design", path: "/work/?tag=ux-design" },
  { name: "work-tax-traders", path: "/work/tax-traders/" },
  { name: "andy-brown", path: "/andy-brown/" },
  { name: "andrew-smith", path: "/andrew-smith/" },
  { name: "katie-tat", path: "/katie-tat/" },
  { name: "jonathan-tillick", path: "/jonathan-tillick/" },
  { name: "georgie-mccowan", path: "/georgie-mccowan/" },
  { name: "gligor-kotushevski", path: "/gligor-kotushevski/" },
  { name: "geoffrey-ballenden", path: "/geoffrey-ballenden/" },
  { name: "lynne-paynter", path: "/lynne-paynter/" },
];

/* The widths every page is checked at, and the Figma frame each falls in. */
export const widths = [
  { width: 375, frame: "mobile" },
  { width: 640, frame: "tablet" },
  { width: 1280, frame: "desktop" },
  { width: 1920, frame: "desktop" },
] as const;

export type Frame = (typeof widths)[number]["frame"];
