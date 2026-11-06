/* The main site links, shared by Nav, MobileMenu and Footer. */
export type NavPage = "about" | "work" | "services" | "contact";

export const navLinks: { id: Exclude<NavPage, "contact">; label: string; href: string }[] = [
  { id: "about", label: "About", href: "/about-us/" },
  { id: "work", label: "Work", href: "/work/" },
  { id: "services", label: "Services", href: "/services/" },
];
