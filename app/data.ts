export const EMAIL = "noahnghgwork@gmail.com";
export const PHONE = { href: "tel:+18255593010", label: "+1 (825) 559-3010" };

export const socials = [
  { href: "https://www.linkedin.com/in/noahnghg", label: "LinkedIn" },
  { href: "https://github.com/noahnghg", label: "GitHub" },
];

export const intro =
  "I like building distributed and AI/ML systems: pipelines, retrieval engines and agents that hold up under real load. Right now that means enterprise AI at OLG in Toronto, alongside Computer Science at the University of Calgary.";

/** Results from the résumé, for the tape under the room. `down` marks a figure that fell, which is the good direction for all of them. */
export const figures: { where: string; value: string; what: string; down?: boolean }[] = [
  { where: "OLG", value: "92%", what: "precision matching roles to skills" },
  { where: "OLG", value: "40%", what: "indexing time", down: true },
  { where: "OLG", value: "900+", what: "documents kept in sync" },
  { where: "OLG", value: "60%", what: "time to draft a story", down: true },
  { where: "Deep Notes", value: "75%", what: "memory for AI embeddings", down: true },
  { where: "Deep Notes", value: "<200 ms", what: "to search 5,000 notes" },
  { where: "Deep Notes", value: "300+", what: "downloads" },
];

export const journey = [
  {
    mark: "OLG",
    role: "Software Engineer Co-op, AI/ML",
    org: "Ontario Lottery and Gaming Corporation",
    place: "Toronto",
    dates: "May to Dec 2026",
    current: true,
    summary:
      "Built an enterprise AI platform that helps OLG reshape its workforce: search that understands skills, pipelines that keep company knowledge in sync, and agents that take the busywork out of writing tickets and stories. In January 2027 I start there as an Advanced Analytics and Performance Analyst.",
  },
  {
    mark: "FPT",
    role: "Software Engineer Intern",
    org: "FPT Software",
    place: "Remote",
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
    summary: "Studying the foundations, from operating systems and networks to machine learning, and on the Dean’s Honour List.",
  },
];

export type Project = {
  name: string;
  kind: string;
  link?: { href: string; label: string };
  summary: string;
  stack: string[];
  /** Real product screens, in the order the scroll shows them. */
  screens: { src: string; alt: string }[];
  /** The ground, which side the screens sit on, how far they zoom in and towards what, and what stays in frame when cropped. */
  view: { tone: "ink" | "sky" | "blue"; side: "right" | "left"; zoom: number; origin: string; focus: string };
};

export const projects: Project[] = [
  {
    name: "Deep Notes",
    kind: "Open-source Obsidian plugin",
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
    view: { tone: "ink", side: "right", zoom: 1.55, origin: "100% 22%", focus: "100% 0" },
  },
  {
    name: "DoomType",
    kind: "Real-time type racing",
    link: { href: "https://doomtype.onrender.com", label: "Play it live" },
    summary:
      "Start a room, send the link, and race up to eight people on a book page or on code from a public GitHub repo. The server keeps time and ranks every racer over WebSockets, and can replay a race from its event log to carry on after a crash.",
    stack: ["TypeScript", "React", "Node.js", "PostgreSQL", "GraphQL"],
    screens: [
      { src: "/work/doomtype-1.webp", alt: "A DoomType room with its link to share and four racers waiting" },
      { src: "/work/doomtype-2.webp", alt: "Four racers partway through a book page, with live speed and accuracy" },
      { src: "/work/doomtype-3.webp", alt: "A race on code from a GitHub repo" },
      { src: "/work/doomtype-4.webp", alt: "Results with standings and a speed graph" },
    ],
    view: { tone: "sky", side: "left", zoom: 1, origin: "0% 0%", focus: "0% 0" },
  },
  {
    name: "Apartment 404",
    kind: "Two-player browser mystery",
    link: { href: "https://apartment-404.onrender.com", label: "Play it live" },
    summary:
      "A first-person mystery for two people on two laptops. One of you is in the flat today, the other is in the same flat in 1994, and you solve it by telling each other what you see. The rooms are built in Three.js, collisions run on Rapier, a physics engine written in Rust, and a Go server keeps both players in sync.",
    stack: ["TypeScript", "Three.js", "Rapier (Rust)", "Go"],
    screens: [
      { src: "/work/apartment404-flat-1994.webp", alt: "The living room in 1994: a lamp on, red curtains and a city at night in the window" },
      { src: "/work/apartment404-flat-today.webp", alt: "The same corner today, by flashlight: peeling walls and a boarded-up window" },
      { src: "/work/apartment404-corridor-1994.webp", alt: "The corridor outside in 1994, hung with paper charms, with footprints showing the safe way across" },
      { src: "/work/apartment404-corridor-today.webp", alt: "The same corridor today, flooded and dark" },
    ],
    view: { tone: "ink", side: "right", zoom: 1, origin: "0% 0%", focus: "50% 0" },
  },
  {
    name: "Repo to Resume",
    kind: "Open-source Claude skill",
    link: { href: "https://github.com/noahnghg/repo-to-resume", label: "Source" },
    summary:
      "Turns a codebase into resume bullets you can defend in an interview. It scans the repo for evidence, asks up to four questions about what code can’t show, then writes two versions: one you can paste as is, and one with placeholders for the numbers worth measuring.",
    stack: ["Python", "Claude"],
    screens: [
      { src: "/work/repotoresume-1.webp", alt: "The scan of WiseXpense: its languages, frameworks, tests and commits, and what it couldn’t find" },
      { src: "/work/repotoresume-2.webp", alt: "Four questions about the project, asked before any bullet is written" },
      { src: "/work/repotoresume-3.webp", alt: "Three verified resume bullets, with the files that back them up" },
      { src: "/work/repotoresume-4.webp", alt: "A bullet with placeholders, how to measure them, and a check of verbs, keywords and length" },
    ],
    view: { tone: "sky", side: "left", zoom: 1, origin: "0% 0%", focus: "0% 0" },
  },
  {
    name: "WiseXpense",
    kind: "Personal finance, on your own machine",
    link: { href: "https://github.com/noahnghg/WiseXpense", label: "Source" },
    summary:
      "A money manager that runs entirely on your own computer. It reads your bank transactions, keeps them in a local SQLite file, and tells you what happened, why it matters and the one thing worth doing about it. No hosting, no sign-up, no login.",
    stack: ["Go", "gRPC", "SQLite", "Docker"],
    screens: [
      { src: "/work/wisexpense-1.webp", alt: "WiseXpense overview with sample data: this month's spending told as a story" },
      { src: "/work/wisexpense-2.webp", alt: "Transactions with notes on pacing and subscriptions" },
      { src: "/work/wisexpense-3.webp", alt: "Budgets by category" },
      { src: "/work/wisexpense-4.webp", alt: "Savings goals and their progress" },
    ],
    view: { tone: "blue", side: "right", zoom: 1, origin: "0% 0%", focus: "9% 0" },
  },
];

export const marquee = [
  "Python", "TypeScript", "Go", "FastAPI", "Azure", "Databricks", "gRPC",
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
