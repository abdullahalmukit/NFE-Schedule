/** About us → developer card (Menu, last section). Names and links are not translated. */
export const DEVELOPER = {
  name: "Abdullah al Mukit",
  initials: "AM",
  department: "Dept. of Software Engineering – 241",
  university: "Daffodil International University",
  links: [
    { kind: "portfolio", label: "mukit.swe.bd", url: "https://mukit.swe.bd/" },
    { kind: "email", label: "mukit.swe42@gmail.com", url: "mailto:mukit.swe42@gmail.com" },
    {
      kind: "linkedin",
      label: "abdullah-al-mukit",
      url: "https://www.linkedin.com/in/abdullah-al-mukit-12-12-2003-/",
    },
    { kind: "github", label: "abdullahalmukit", url: "https://github.com/abdullahalmukit" },
  ],
} as const;

export type DeveloperLinkKind = (typeof DEVELOPER.links)[number]["kind"];
