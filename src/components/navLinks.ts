/* The main site links, shared by Nav, MobileMenu and Footer. */
export type NavPage = "about" | "work" | "services";

export const navLinks: { id: NavPage; label: string; href: string }[] = [
  { id: "about", label: "About", href: "/about-us/" },
  { id: "work", label: "Work", href: "/work/" },
  { id: "services", label: "Services", href: "/services/" },
];
