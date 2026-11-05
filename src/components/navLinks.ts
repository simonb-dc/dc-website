/* The main site links, shared by Nav, MobileMenu and Footer.
   Work has no page yet, so it stays "#". */
export type NavPage = "about" | "work" | "services";

export const navLinks: { id: NavPage; label: string; href: string }[] = [
  { id: "about", label: "About", href: "/about-us/" },
  { id: "work", label: "Work", href: "#" },
  { id: "services", label: "Services", href: "/services/" },
];
