import Image from "next/image";
import Mark from "./Mark";
import Room from "./_components/room/Room";
import Tape from "./_components/room/Tape";
import Motion from "./_components/Motion";
import { CompanyLogo, Tech } from "./_components/Logos";
import { techIcons } from "./icons";
import { EMAIL, PHONE, socials, intro, journey, projects, marquee, offClock } from "./data";

/** Stagger index, read by the entrance animations. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

const sections = [
  { href: "#journey", label: "Journey" },
  { href: "#work", label: "Work" },
  { href: "#contact", label: "Contact" },
];

const line = "I build distributed systems, retrieval engines and AI agents that hold up under real load.";

/** One line of the name, a reel for each letter. Assistive tech reads the full name instead. */
function NameLine({ text }: { text: string }) {
  return <span className="name-line" aria-hidden="true">{[...text].map((c, n) => <span key={n} className="reel"><span>{c}</span></span>)}</span>;
}

/** Five shots of a rally over the net, each a little flatter and faster than the last. */
const rally = ["M60 232C150 20 330 6 520 214", "M520 214C420 40 250 24 96 206", "M96 206C200 66 350 62 488 190", "M488 190C400 96 262 92 132 184", "M132 184C260 112 400 128 556 268"];
function Rally() {
  return (
    <svg className="drawing rally" viewBox="0 0 600 300" aria-hidden="true">
      <path className="court" d="M20 276H580M300 276V196" />
      {rally.map((d, n) => <path key={d} className="shot-path" d={d} pathLength={1} style={i(n)} />)}
      <circle className="landing" cx="556" cy="268" r="6" />
    </svg>
  );
}

/** Boxers call punches by number. This combination is drawn as a chart of four beats. */
const combo = [[1, "Jab"], [2, "Cross"], [3, "Hook"], [2, "Cross"]] as const;
function Combo() {
  return (
    <ol className="drawing combo">
      {combo.map(([n, punch], k) => <li key={k} style={{ ...i(k), "--n": n } as React.CSSProperties}><strong>{n}</strong><i aria-hidden="true" /><span>{punch}</span></li>)}
    </ol>
  );
}

export default function Home() {
  return (
    <>
      <Motion />

      <a className="skip" href="#about">Skip to content</a>
      <header className="bar" data-on="ink">
        <div className="container bar-row">
          <a href="#top" className="bar-mark" aria-label="Noah Nguyen, back to top"><Mark size={36} /></a>
          <nav aria-label="Sections">
            {sections.map((s) => <a key={s.href} href={s.href}>{s.label}</a>)}
          </nav>
        </div>
      </header>

      {/* ───────── Hero: the room, the name and the tape ───────── */}
      <section id="top" className="hero" data-tone="ink">
        <Room />
        <div className="hero-copy">
          <h1 className="hero-name">
            <span className="visually-hidden">Noah Nguyen</span>
            <NameLine text="Noah" />
            <NameLine text="Nguyen" />
          </h1>
          <p className="hero-line">{line.split(" ").map((w, n) => <span key={n}><span style={i(n)}>{`${w} `}</span></span>)}</p>
          <div className="hero-actions">
            <a href={`mailto:${EMAIL}`} className="btn btn-primary">Get in touch</a>
            <a href="/resume.pdf" className="btn btn-line" {...ext}>Résumé (PDF)</a>
            <span className="hero-extras">
              <button type="button" className="btn btn-text" data-look disabled>Look around</button>
              <button type="button" className="btn btn-text" data-encore disabled>Play again</button>
            </span>
          </div>
        </div>
        <Tape />
      </section>

      <main>
        {/* ───────── Statement ───────── */}
        <section id="about" className="about" data-tone="paper">
          <div className="container">
            <p className="statement" data-words>
              {intro.split(" ").map((w, n) => <span key={n}>{w} </span>)}
            </p>
          </div>
          <div className="container kit">
            <h2 className="kit-title">Day to day</h2>
            <ul className="kit-list" translate="no" data-in>
              {marquee.map((name, n) => (
                <li key={name} style={{ ...i(n), "--brand": techIcons[name]?.hex } as React.CSSProperties}>
                  <Tech name={name} />
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ───────── Journey ───────── */}
        <section id="journey" className="journey" data-tone="paper">
          <div className="container">
            <h2 className="section-title">The journey so far</h2>
            <ol className="stops">
              {journey.map((j) => (
                <li key={j.mark} className={`stop stop-${j.mark.toLowerCase()}`} data-in>
                  <div className="plate"><CompanyLogo mark={j.mark} /></div>
                  <div className="stop-body">
                    <p className="stop-when"><span>{j.dates}</span><span>{j.place}</span></p>
                    <div>
                      <h3>{j.role}</h3>
                      <p className="stop-org">{j.org}</p>
                    </div>
                    <p className="stop-summary">{j.summary}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ───────── Work ───────── */}
        <div id="work">
          <section className="work-head" data-tone="ink">
            <div className="container">
              <h2 className="section-title">Things I’ve built</h2>
              <p>Side projects where I get to try ideas end to end.</p>
            </div>
          </section>

          {projects.map((p) => (
            <section
              key={p.name}
              className={`case case-${p.view.side}`}
              data-tone={p.view.tone}
              data-case={p.view.side}
              data-zoom={p.view.zoom}
              aria-label={p.name}
            >
              <div className="case-stage">
                <div className="case-text">
                  <p className="case-kind">{p.kind}</p>
                  <h3 translate="no">{p.name}</h3>
                  <p className="case-summary">{p.summary}</p>
                  <ul className="case-stack">
                    {p.stack.map((t) => <li key={t}><Tech name={t} />{t}</li>)}
                  </ul>
                  {p.link && <a className="btn btn-primary" href={p.link.href} {...ext}>{p.link.label}</a>}
                </div>
                <div className="screen">
                  <div className="view" style={{ transformOrigin: p.view.origin, "--focus": p.view.focus } as React.CSSProperties}>
                    {p.screens.map((s) => (
                      <Image key={s.src} className="shot" src={s.src} alt={s.alt} width={1800} height={1130} sizes="(max-width: 60rem) 150vw, 100vw" />
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ))}

          <p className="work-outro" data-tone="ink">
            <span className="container">More experiments live on <a href="https://github.com/noahnghg" {...ext}>github.com/noahnghg</a></span>
          </p>
        </div>

        {/* ───────── Off the clock ───────── */}
        <section id="life" className="life" data-tone="paper">
          <div className="container life-head">
            <h2 className="section-title">Off the clock</h2>
            <p>When the laptop closes, I’m usually moving.</p>
          </div>
          <div className="life-pair">
            <article className="badminton" data-in>
              <Rally />
              <div className="life-text"><h3>{offClock[0].name}</h3><p>{offClock[0].line}</p></div>
            </article>
            <article className="boxing" data-in>
              <Combo />
              <div className="life-text"><h3>{offClock[1].name}</h3><p>{offClock[1].line}</p></div>
            </article>
          </div>
        </section>

      </main>

      {/* ───────── Contact: one screen, and the end of the page ───────── */}
      <footer id="contact" className="contact" data-tone="sky">
        <div className="container">
          <h2 data-in>Open to software and AI engineering roles.</h2>
          <div className="contact-mail">
            <a href={`mailto:${EMAIL}`} translate="no">{EMAIL}</a>
            <button type="button" className="btn btn-line" data-copy={EMAIL}>Copy email</button>
            <span className="visually-hidden" role="status" data-copied />
          </div>
          <div className="contact-end">
            <ul>
              {socials.map((s) => <li key={s.href}><a href={s.href} {...ext}>{s.label}</a></li>)}
              <li><a href={PHONE.href}>{PHONE.label}</a></li>
            </ul>
            <p>© 2026 Hong Anh Khoa (Noah) Nguyen</p>
          </div>
        </div>
      </footer>
    </>
  );
}
