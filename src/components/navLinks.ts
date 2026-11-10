/* The main site links. Nav uses `navLinks` (plus its "Get in touch" button);
   the Mobile Menu uses `menuLinks`, which adds Home and Contact (Figma /menu). */
export type NavPage = "home" | "about" | "work" | "services" | "contact";

export const navLinks: { id: Exclude<NavPage, "home" | "contact">; label: string; href: string }[] = [
  { id: "about", label: "About", href: "/about-us/" },
  { id: "work", label: "Work", href: "/work/" },
  { id: "services", label: "Services", href: "/services/" },
];

export const menuLinks: { id: NavPage; label: string; href: string }[] = [
  { id: "home", label: "Home", href: "/" },
  ...navLinks,
  { id: "contact", label: "Contact", href: "/contact/" },
];
