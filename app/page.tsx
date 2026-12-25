import Image from "next/image";
import Mark from "./Mark";
import Cube from "./_components/Cube";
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

/** Letters rise one by one; assistive tech reads the full name instead. */
function Letters({ word, from }: { word: string; from: number }) {
  return (
    <span className="name-word">
      {[...word].map((c, n) => <span key={n} style={i(from + n)}>{c}</span>)}
    </span>
  );
}

/** A rally over the net, seen from the side. */
function Rally() {
  return (
    <svg className="rally" viewBox="0 0 600 320" aria-hidden="true">
      <path className="rally-floor" d="M10 290H590M300 290V168" />
      <path className="rally-net" d="M300 168V232" />
      <path className="rally-arc" d="M80 236Q300 -92 520 236" pathLength={1} />
      <path className="rally-arc rally-arc-2" d="M520 236Q300 12 80 236" pathLength={1} />
      <g className="rally-shuttle">
        <path className="shuttle-skirt" d="M8 -7L-26 -17Q-31 0 -26 17L8 7Z" />
        <path className="shuttle-ribs" d="M8 -3L-28 -9M8 0H-29M8 3L-28 9" />
        <path className="shuttle-cork" d="M8 -7H12A7 7 0 0 1 12 7H8Z" />
      </g>
    </svg>
  );
}

export default function Home() {
  return (
    <>
      <Motion />

      <header className="bar" data-on="navy">
        <div className="container bar-row">
          <a href="#top" className="bar-mark" aria-label="Noah Nguyen, back to top"><Mark size={36} /></a>
          <nav aria-label="Sections">
            {sections.map((s) => <a key={s.href} href={s.href}>{s.label}</a>)}
          </nav>
        </div>
      </header>

      {/* ───────── Hero: the cube ───────── */}
      <section id="top" className="hero" data-tone="navy">
        <Cube />
        <p className="cube-hint enter" style={i(3)} aria-hidden="true">Swipe a row to turn it</p>
        <div className="container hero-copy">
          <h1 className="name">
            <span className="visually-hidden">Hong Anh Khoa (Noah) Nguyen</span>
            <span className="name-row" aria-hidden="true"><Letters word="Noah" from={0} /> <Letters word="Nguyen" from={4} /></span>
          </h1>
          <div className="hero-side">
            <p className="hero-line enter" style={i(0)}>
              I build distributed systems, retrieval engines and AI agents that hold up under real load.
            </p>
            <div className="hero-actions enter" style={i(1)}>
              <a href={`mailto:${EMAIL}`} className="btn btn-primary">Get in touch</a>
              <a href="/resume.pdf" className="btn btn-line" {...ext}>Résumé (PDF)</a>
            </div>
          </div>
        </div>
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
            <ul className="kit-grid" data-in>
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
              <h2 className="section-title">Things I&apos;ve built</h2>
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
                  <p className="case-kind">{p.kind}{p.live && <span>Live</span>}</p>
                  <h3>{p.name}</h3>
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
            <p>When the laptop closes, I&apos;m usually moving.</p>
          </div>
          <div className="life-pair">
            <article className="badminton" data-in data-replay>
              <Rally />
              <div><h3>{offClock[0].name}</h3><p>{offClock[0].line}</p></div>
            </article>
            <article className="boxing" data-in data-replay>
              <p className="calls" aria-hidden="true">{["Jab", "Cross", "Hook"].map((w, n) => <span key={w} style={i(n)}>{w}</span>)}</p>
              <div><h3>{offClock[1].name}</h3><p>{offClock[1].line}</p></div>
            </article>
          </div>
        </section>

        {/* ───────── Contact ───────── */}
        <section id="contact" className="contact" data-tone="sky">
          <div className="container">
            <h2 data-in>Open to software and AI engineering roles.</h2>
            <div className="contact-mail">
              <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
              <button type="button" className="btn btn-line" data-copy={EMAIL}>Copy email</button>
            </div>
            <ul className="contact-links">
              <li><a href={PHONE.href}>{PHONE.label}</a></li>
              {socials.map((s) => <li key={s.href}><a href={s.href} {...ext}>{s.long}</a></li>)}
            </ul>
          </div>
        </section>
      </main>

      <footer className="footer" data-tone="navy">
        <div className="container">
          <span>© 2026 Hong Anh Khoa (Noah) Nguyen</span>
          <span>Toronto <span data-clock /></span>
          <a href="#top">Back to top</a>
        </div>
      </footer>
    </>
  );
}
