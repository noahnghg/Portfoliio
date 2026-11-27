import Mark from "./Mark";
import Motion from "./Motion";

/** Stagger index for entrance / reveal delays. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;

const EMAIL = "noahnghgwork@gmail.com";

const experience = [
  {
    role: "Applied AI Engineer (Co-op)",
    org: "Ontario Lottery and Gaming Corporation (OLG) · Toronto, ON",
    dates: "May 2026 — Present",
    current: true,
    metrics: [
      ["5 wks → 20 h", "job-profile creation"],
      ["92%", "retrieval precision"],
      ["40s → 15s", "median answer latency"],
      ["−60%", "story drafting time"],
    ],
    bullets: [
      "Led design, development and deployment of a full-stack enterprise AI platform (React TypeScript, FastAPI, Azure SQL) for workforce reorganization, standardizing 300+ job profiles for 100+ concurrent users, secured with Entra ID SSO and RBAC.",
      "Designed a hybrid retrieval system on Azure AI Search — BM25, vector similarity (top-50 nearest neighbours), semantic reranking and level-aware filtering across 147 SFIA-9 competencies — reaching 92% precision for automated skill identification.",
      "Engineered distributed ingestion and embedding pipelines syncing 900+ SharePoint documents via Microsoft Graph API with Azure Databricks, Document Intelligence and OpenAI, powering multi-agent retrieval on Microsoft Agent Framework; cut indexing time 40%.",
      "Built a custom MCP server with FastMCP exposing Jira and Confluence as tools for in-house AI agents, letting business analysts auto-generate user stories, tickets and pages across 100+ stories.",
    ],
    stack: "React · TypeScript · FastAPI · Azure AI Search · Databricks · Azure OpenAI · FastMCP",
  },
  {
    role: "Software Engineer Intern",
    org: "FPT Software · Ho Chi Minh City, Vietnam",
    dates: "Jul 2025 — Sep 2025",
    current: false,
    metrics: [],
    bullets: [
      "Fine-tuned YOLOv8 and Mask R-CNN in PyTorch on a 5,000+ image client dataset, reaching 99.2% recall on critical defect classes.",
      "Built a context-aware RAG pipeline with LangChain and Gemini linking CV-detected defect metadata to technical manuals, cutting Mean Time to Repair by 25%.",
      "Served models at sub-100ms inference latency via asynchronous FastAPI endpoints.",
    ],
    stack: "PyTorch · YOLOv8 · Mask R-CNN · LangChain · Gemini · FastAPI",
  },
];

type Project = {
  name: string;
  tag: string;
  hot?: boolean;
  link?: { href: string; label: string };
  summary: string;
  bullets: string[];
  stack: string;
};

const projects: Project[] = [
  {
    name: "Deep Notes",
    tag: "Open source · 200+ users",
    hot: true,
    link: { href: "https://deepnotes.wiki", label: "deepnotes.wiki" },
    summary:
      "An Obsidian learning plugin offering Socratic questioning, quizzes, flashcards and feedback via Gemini and local Ollama models.",
    bullets: [
      "Hybrid retrieval engine from scratch (BM25 + vectors + Reciprocal Rank Fusion): under 200 ms on a 5,000-note vault, about 4× faster than built-in search.",
      "Index cut 74% (1.2 GB → 310 MB) with seeded rotation and int8 quantization, under 1% accuracy loss.",
      "Context caching for 32K+ token prompts dropped billed input tokens 90%+.",
    ],
    stack: "TypeScript · React · Obsidian · Gemini · Ollama",
  },
  {
    name: "WiseXpense",
    tag: "Personal finance · Go",
    link: { href: "https://github.com/noahnghg/WiseXpense", label: "Source" },
    summary:
      "A personal-finance engine in Go that streams AI spending insights from connected Canadian bank accounts.",
    bullets: [
      "First insight in under 2 seconds by isolating LLM generation in a server-streaming gRPC microservice.",
      "Stateless, event-driven pipeline with goroutines, channels, Apache Kafka (franz-go) and Server-Sent Events, delivering insights 4s after each Plaid sync.",
    ],
    stack: "Go · React · TypeScript · GCP · Plaid · Kafka · gRPC",
  },
  {
    name: "CoFocus",
    tag: "Collaboration · Full-stack",
    summary: "A full-stack collaboration platform for workspaces, channels and messages.",
    bullets: [
      "RESTful APIs over a normalized 12-table relational schema.",
      "GitLab CI/CD with automated tests, Docker builds and multi-environment deploys — releases went from 25 manual minutes to 4 automated.",
    ],
    stack: "TypeScript · React · Express · PostgreSQL · Docker · GitLab CI/CD",
  },
  {
    name: "CampusPlug",
    tag: "Marketplace · Recsys",
    link: { href: "https://github.com/noahnghg/CampusPlug", label: "Source" },
    summary: "A full-stack student marketplace for the University of Calgary.",
    bullets: [
      "RESTful APIs with JWT authentication and hashed credentials.",
      "Python/Flask recommendation microservice returning rankings in under 150 ms at 50 concurrent requests.",
    ],
    stack: "Python · React · Express · Flask · MySQL · scikit-learn",
  },
];

const skills = [
  ["Languages", "Python, Java, TypeScript, Go, C, JavaScript, SQL"],
  ["AI & ML", "LLMs, RAG, AI agents, MCP (FastMCP), Microsoft Agent Framework, LangChain, PyTorch, scikit-learn"],
  ["Backend & Data", "FastAPI, Node.js, Express.js, Flask, React, REST APIs, gRPC, Apache Kafka, PostgreSQL, MySQL, SQL Server, Azure SQL, Prisma"],
  ["Cloud & Tooling", "Azure (AI Search, Databricks, OpenAI, Document Intelligence, SQL, Entra ID), Microsoft Graph API, SharePoint, GCP, Docker, Linux, Git, GitLab CI/CD, TeamCity"],
];

const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function Wordmark() {
  return (
    <span className="wordmark">
      noahnghg<span className="dot">.</span>
    </span>
  );
}

export default function Home() {
  return (
    <>
      <Motion />
      <div className="progress" aria-hidden="true" />

      <main className="wrap">
        <section id="top" className="hero">
          <div className="hero-main">
            <p className="eyebrow enter" style={{ "--i": 0 } as React.CSSProperties}>
              <Mark size={28} live />
              <span>noahnghg · Software Engineer — Distributed &amp; AI/ML Systems</span>
            </p>
            <h1>
              <span className="line"><span style={{ "--i": 1 } as React.CSSProperties}>Hong Anh Khoa</span></span>
              <span className="line"><span style={{ "--i": 2 } as React.CSSProperties}>(Noah) Nguyen</span></span>
            </h1>
            <p className="lede enter" style={{ "--i": 4 } as React.CSSProperties}>
              I like building distributed systems and AI/ML systems — event-driven pipelines, retrieval engines and
              agents that hold up under real load. Currently shipping enterprise AI at OLG in Toronto; studying Computer
              Science at the University of Calgary.
            </p>
            <div className="actions enter" style={{ "--i": 5 } as React.CSSProperties}>
              <a href={`mailto:${EMAIL}`} className="btn btn-primary">Get in touch</a>
              <a href="#projects" className="btn btn-ghost">View projects</a>
              <a href="/resume.pdf" className="btn btn-ghost" {...ext}>Résumé (PDF)</a>
            </div>
          </div>

          <aside className="glance enter" style={{ "--i": 6 } as React.CSSProperties} aria-label="At a glance">
            <div className="glance-head">
              <div>
                <Mark size={48} />
                <Wordmark />
              </div>
              <p className="label">At a glance</p>
            </div>
            <dl>
              <div><dt>Now</dt><dd>Applied AI Engineer, OLG</dd></div>
              <div><dt>Focus</dt><dd>Distributed systems · AI/ML</dd></div>
              <div><dt>Based in</dt><dd>Toronto · Calgary</dd></div>
              <div><dt>Studying</dt><dd>B.Sc. CS, UCalgary ’28</dd></div>
            </dl>
            <div className="links">
              <a href="https://www.linkedin.com/in/noahnghg" {...ext}>LinkedIn <span className="arrow">↗</span></a>
              <a href="https://github.com/noahnghg" {...ext}>GitHub <span className="arrow">↗</span></a>
              <a href="https://noahnghg.dev" {...ext}>noahnghg.dev <span className="arrow">↗</span></a>
            </div>
          </aside>
        </section>

        <section id="experience" className="section reveal">
          <div className="section-head rise"><span>01</span><h2>Experience</h2></div>
          <div className="timeline">
            {experience.map((job, n) => (
              <article key={job.role} className="job rise" style={i(n + 1)}>
                <span className={`job-dot ${job.current ? "current" : "past"}`} aria-hidden="true" />
                <div className="job-head">
                  <div>
                    <h3>{job.role}</h3>
                    <p className="org">{job.org}</p>
                  </div>
                  <p className={`dates ${job.current ? "current" : ""}`}>{job.dates}</p>
                </div>
                {job.metrics.length > 0 && (
                  <div className="metrics">
                    {job.metrics.map(([value, label]) => (
                      <div key={label} className="metric"><strong>{value}</strong><span>{label}</span></div>
                    ))}
                  </div>
                )}
                <ul className="bullets">
                  {job.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
                <p className="stack">{job.stack}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="projects" className="section reveal">
          <div className="section-head rise"><span>02</span><h2>Projects</h2></div>
          <div className="grid">
            {projects.map((p, n) => (
              <article key={p.name} className="card rise" style={i(n + 1)}>
                <div className="card-top">
                  <span className={`tag ${p.hot ? "hot" : ""}`}>{p.tag}</span>
                  {p.link ? (
                    <a href={p.link.href} {...ext}>{p.link.label} <span className="arrow">↗</span></a>
                  ) : (
                    <span className="muted" style={{ fontSize: 14 }}>Source available on request</span>
                  )}
                </div>
                <h3>{p.name}</h3>
                <p className="body2" style={{ margin: 0 }}>{p.summary}</p>
                <ul className="bullets">
                  {p.bullets.map((b) => <li key={b}>{b}</li>)}
                </ul>
                <p className="stack">{p.stack}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="skills" className="section reveal" style={{ gap: 36 }}>
          <div className="section-head rise"><span>03</span><h2>Skills</h2></div>
          <dl className="skills">
            {skills.map(([k, v], n) => (
              <div key={k} className="rise" style={i(n + 1)}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
        </section>

        <section id="education" className="section reveal" style={{ gap: 36 }}>
          <div className="section-head rise"><span>04</span><h2>Education</h2></div>
          <div className="edu rise" style={i(1)}>
            <div className="edu-main">
              <h3>University of Calgary</h3>
              <p style={{ fontWeight: 500 }}>B.Sc. Computer Science · Science Co-op Program</p>
              <p>
                Dean&apos;s Honour List (2023–2024). Coursework in Data Structures &amp; Algorithms, Operating Systems,
                Computer Networks, Database Systems and Machine Learning.
              </p>
            </div>
            <p className="edu-meta">Sep 2023 — May 2028 (expected)<br />Calgary, AB</p>
          </div>
        </section>

        <section id="contact" className="contact reveal">
          <div className="contact-main rise">
            <div className="contact-brand">
              <Mark size={44} reversed />
              <Wordmark />
              <span className="mono">05 — Contact</span>
            </div>
            <h2>Open to software and AI engineering roles.</h2>
          </div>
          <div className="contact-links rise" style={i(2)}>
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
            <a href="tel:+18255593010">+1 (825) 559-3010</a>
            <a href="https://www.linkedin.com/in/noahnghg" {...ext}>linkedin.com/in/noahnghg <span className="arrow">↗</span></a>
            <a href="https://github.com/noahnghg" {...ext}>github.com/noahnghg <span className="arrow">↗</span></a>
            <span className="signature" aria-hidden="true">noahnghg</span>
            <span className="underline" aria-hidden="true" />
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap">
          <span className="sign">
            <Mark size={20} />
            <span className="signature" aria-hidden="true">noahnghg</span>
            <span>© 2026 Hong Anh Khoa (Noah) Nguyen</span>
          </span>
          <a href="#top">Back to top ↑</a>
        </div>
      </footer>
    </>
  );
}
