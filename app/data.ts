export const EMAIL = "noahnghgwork@gmail.com";
export const PHONE = { href: "tel:+18255593010", label: "+1 (825) 559-3010" };

export const socials = [
  { href: "https://www.linkedin.com/in/noahnghg", label: "LinkedIn", long: "linkedin.com/in/noahnghg" },
  { href: "https://github.com/noahnghg", label: "GitHub", long: "github.com/noahnghg" },
  { href: "https://noahnghg.dev", label: "noahnghg.dev", long: "noahnghg.dev" },
];

export const intro =
  "I like building distributed and AI/ML systems: pipelines, retrieval engines and agents that hold up under real load. Right now that means enterprise AI at OLG in Toronto, alongside Computer Science at the University of Calgary.";

export const journey = [
  {
    mark: "OLG",
    role: "Applied AI Engineer (Co-op)",
    org: "Ontario Lottery and Gaming Corporation",
    place: "Toronto",
    dates: "2026 to now",
    current: true,
    summary:
      "Building an enterprise AI platform that helps OLG reshape its workforce: search that understands skills, pipelines that keep company knowledge in sync, and agents that take the busywork out of writing tickets and stories.",
  },
  {
    mark: "FPT",
    role: "Software Engineer Intern",
    org: "FPT Software",
    place: "Ho Chi Minh City",
    dates: "Summer 2025",
    current: false,
    summary:
      "Taught computer-vision models to spot manufacturing defects, then connected what they found to the right repair manuals so technicians could get to a fix sooner.",
  },
  {
    mark: "UofC",
    role: "B.Sc. Computer Science",
    org: "University of Calgary, Science Co-op",
    place: "Calgary",
    dates: "2023 to 2028",
    current: false,
    summary: "Studying the foundations, from operating systems and networks to machine learning, and on the Dean's Honour List.",
  },
];

export type Project = {
  name: string;
  kind: string;
  live?: boolean;
  link?: { href: string; label: string };
  summary: string;
  stack: string[];
  /** Real product screens, in the order the scroll shows them. */
  screens: { src: string; alt: string }[];
  /** Which side the screens sit on, how far they zoom in, and towards what. */
  view: { side: "right" | "left"; zoom: number; origin: string };
};

export const projects: Project[] = [
  {
    name: "Deep Notes",
    kind: "Open-source Obsidian plugin",
    live: true,
    link: { href: "https://deepnotes.wiki", label: "deepnotes.wiki" },
    summary:
      "Turns your notes into a study partner. It asks Socratic questions, builds quizzes and flashcards, and gives feedback, with Gemini in the cloud or Ollama on your own machine.",
    stack: ["TypeScript", "React", "Gemini", "Ollama"],
    screens: [
      { src: "/work/deepnotes-1.webp", alt: "Deep Notes in Obsidian, asking questions beside a lecture note on algorithms" },
      { src: "/work/deepnotes-2.webp", alt: "A follow-up question that goes deeper into an answer" },
      { src: "/work/deepnotes-3.webp", alt: "The session scored, with feedback on each answer" },
      { src: "/work/deepnotes-4.webp", alt: "A review being scheduled from the session" },
    ],
    view: { side: "right", zoom: 1.55, origin: "100% 22%" },
  },
  {
    name: "WiseXpense",
    kind: "Personal finance engine",
    link: { href: "https://github.com/noahnghg/WiseXpense", label: "Source" },
    summary:
      "Listens to connected Canadian bank accounts and streams back plain-language spending insights moments after new transactions land.",
    stack: ["Go", "Kafka", "gRPC", "React"],
    screens: [
      { src: "/work/wisexpense-1.webp", alt: "WiseXpense overview with sample data: this month's spending told as a story" },
      { src: "/work/wisexpense-2.webp", alt: "Transactions with notes on pacing and subscriptions" },
      { src: "/work/wisexpense-3.webp", alt: "Budgets by category" },
      { src: "/work/wisexpense-4.webp", alt: "Savings goals and their progress" },
    ],
    view: { side: "left", zoom: 1.06, origin: "50% 0%" },
  },
];

export const marquee = [
  "Python", "TypeScript", "Go", "FastAPI", "Azure", "Databricks", "Kafka", "gRPC",
  "PyTorch", "LangChain", "MCP", "PostgreSQL", "Docker", "React", "Ollama", "Gemini",
];

export const offClock = [
  {
    name: "Badminton",
    line: "The fastest racket sport there is, and my favourite way to switch off. Quick feet, quicker decisions.",
  },
  {
    name: "Boxing",
    line: "Footwork, rhythm and patience. It turns out those are good habits for debugging, too.",
  },
];
