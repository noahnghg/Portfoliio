import { Fragment } from "react";
import Mark from "./Mark";
import Effects from "./_components/Effects";
import NetworkCanvas from "./_components/NetworkCanvas";
import Rotator from "./_components/Rotator";
import { EMAIL, PHONE, socials, rotating, intro, journey, projects, marquee, offClock } from "./data";

/** Stagger index for entrance / reveal delays. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg className={`arrow ${className}`} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3.5 10.5 10.5 3.5M5 3.5h5.5V9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Chars({ text, start = 0 }: { text: string; start?: number }) {
  return (
    <>
      {Array.from(text).map((c, n) => (
        <span key={n} className="char" style={i(start + n)}>{c}</span>
      ))}
    </>
  );
}

function Words({ text }: { text: string }) {
  const words = text.split(" ");
  return (
    <>
      {words.map((w, n) => (
        <Fragment key={n}>
          <span className="word" style={i(n)}>{w}</span>
          {n < words.length - 1 ? " " : ""}
        </Fragment>
      ))}
    </>
  );
}

function Chips({ items, className = "" }: { items: string[]; className?: string }) {
  return (
    <ul className={`chips ${className}`}>
      {items.map((s, n) => <li key={s} style={i(n)}>{s}</li>)}
    </ul>
  );
}

/** A shuttlecock rallying over a net. */
function Rally() {
  const shuttle = (
    <g>
      <path d="M5 -4.5 L-15 -10 Q-17 0 -15 10 L5 4.5 Z" className="shuttle-skirt" />
      <path d="M-15 -10 L5 0 M-15 10 L5 0 M-16 0 L5 0" className="shuttle-ribs" />
      <circle cx="8" cy="0" r="5" className="shuttle-cork" />
    </g>
  );
  return (
    <svg className="rally" viewBox="0 0 600 300" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <line x1="20" y1="270" x2="580" y2="270" className="court" />
      <line x1="300" y1="150" x2="300" y2="270" className="net-post" />
      <rect x="296" y="150" width="8" height="60" className="net-mesh" />
      <path id="rally-path" d="M70 240 Q300 -40 530 240 Q300 10 70 240" className="trail" />
      <g className="shuttle-anim">
        <g transform="scale(1.7)">{shuttle}</g>
        <animateMotion dur="3.2s" repeatCount="indefinite" rotate="auto" calcMode="spline" keyPoints="0;0.5;1" keyTimes="0;0.5;1" keySplines="0.3 0 0.7 1;0.3 0 0.7 1">
          <mpath href="#rally-path" />
        </animateMotion>
      </g>
      <g className="shuttle-static" transform="translate(300 60) scale(1.7)">{shuttle}</g>
    </svg>
  );
}

/** Jab, cross, hook: called out in rhythm, with the target answering each hit. */
function Combo() {
  return (
    <div className="combo" aria-hidden="true">
      <div className="target">
        <span className="ring" style={i(0)} />
        <span className="ring" style={i(1)} />
        <span className="ring" style={i(2)} />
        <span className="bull" />
      </div>
      <div className="calls">
        {["Jab", "Cross", "Hook"].map((w, n) => <span key={w} style={i(n)}>{w}</span>)}
      </div>
    </div>
  );
}

export default function Home() {
  const introWords = intro.split(" ").length;

  return (
    <>
      <Effects />

      <div className="intro" aria-hidden="true">
        <div className="intro-inner">
          <Mark size={56} />
          <span className="intro-word">noahnghg<span className="dot">.</span></span>
        </div>
      </div>

      <div className="progress" aria-hidden="true" />

      <header className="nav">
        <div className="nav-pill">
          <a href="#top" className="brand" aria-label="noahnghg, back to top">
            <Mark size={28} />
            <span className="wordmark">noahnghg<span className="dot">.</span></span>
          </a>
          <nav aria-label="Sections">
            <ul>
              <li><a href="#journey">Journey</a></li>
              <li><a href="#projects">Work</a></li>
              <li><a href="#life">Off the clock</a></li>
              <li><a href="/resume.pdf" {...ext}>Résumé</a></li>
            </ul>
          </nav>
          <a href={`mailto:${EMAIL}`} className="nav-cta" data-magnetic="0.25">Get in touch</a>
        </div>
      </header>

      <main>
        {/* ───────── Hero ───────── */}
        <section id="top" className="hero">
          <NetworkCanvas />
          <div className="hero-shade" aria-hidden="true" />

          <div className="container hero-inner">
            <p className="status enter" style={i(0)}>
              <span className="pulse" aria-hidden="true" />
              Applied AI Engineer at OLG, Toronto
            </p>

            <h1 className="hero-name">
              <span className="visually-hidden">Hong Anh Khoa (Noah) Nguyen</span>
              <span className="name-line" aria-hidden="true"><Chars text="Noah" /></span>
              <span className="name-line" aria-hidden="true"><Chars text="Nguyen" start={4} /><span className="char dot" style={i(10)}>.</span></span>
            </h1>

            <p className="hero-line enter" style={i(8)}>
              <span>I like building</span>
              <Rotator words={rotating} />
              <span>that hold up under real load.</span>
            </p>

            <div className="hero-actions enter" style={i(10)}>
              <a href={`mailto:${EMAIL}`} className="btn btn-primary" data-magnetic="0.3">Get in touch</a>
              <a href="#projects" className="btn btn-ghost" data-magnetic="0.3">View projects</a>
              <a href="/resume.pdf" className="btn-link" {...ext}>Résumé (PDF)<Arrow /></a>
            </div>
          </div>

          <div className="container hero-foot enter" style={i(12)}>
            <span>Hong Anh Khoa (Noah) Nguyen</span>
            <span className="hero-foot-mid">Toronto, Calgary <span className="clock" data-clock /></span>
            <span className="scroll-cue" aria-hidden="true"><span className="scroll-line" />Scroll</span>
          </div>
        </section>

        {/* ───────── Marquee ───────── */}
        <section className="marquee-band" aria-label="Tools I use">
          <div className="marquee" aria-hidden="true">
            <div className="marquee-track">
              {[...marquee, ...marquee].map((m, n) => (
                <span key={n} className="marquee-item">{m}<span className="marquee-node" /></span>
              ))}
            </div>
          </div>
          <div className="marquee marquee-rev" aria-hidden="true">
            <div className="marquee-track">
              {[...marquee.slice().reverse(), ...marquee.slice().reverse()].map((m, n) => (
                <span key={n} className="marquee-item">{m}<span className="marquee-node" /></span>
              ))}
            </div>
          </div>
          <p className="visually-hidden">{marquee.join(", ")}</p>
        </section>

        {/* ───────── Statement ───────── */}
        <section id="about" className="statement light">
          <div className="container">
            <p className="statement-text" data-progress data-start="0.9" data-end="0.45" style={{ "--n": introWords } as React.CSSProperties}>
              <Words text={intro} />
            </p>
          </div>
        </section>

        {/* ───────── Journey ───────── */}
        <section id="journey" className="journey light">
          <div className="container">
            <div className="section-head reveal">
              <h2 className="rise">The journey so far</h2>
            </div>
            <div className="timeline" data-progress data-start="0.7" data-end="0.5">
              <span className="timeline-line" aria-hidden="true" />
              <ol>
                {journey.map((j) => (
                  <li key={j.mark} className="stop reveal">
                    <span className={`stop-node${j.current ? " current" : ""}`} aria-hidden="true" />
                    <span className="stop-mark rise" aria-hidden="true">{j.mark}</span>
                    <div className="stop-body">
                      <p className={`stop-when rise${j.current ? " current" : ""}`}>{j.dates}, {j.place}</p>
                      <h3 className="rise" style={i(1)}>{j.role}</h3>
                      <p className="stop-org rise" style={i(2)}>{j.org}</p>
                      <p className="stop-summary rise" style={i(3)}>{j.summary}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* ───────── Projects: horizontal ───────── */}
        <section id="projects" className="projects" data-hscroll>
          <div className="hs-sticky">
            <div className="hs-bar" aria-hidden="true"><span /></div>
            <div className="hs-track" data-track>
              <div className="hs-intro">
                <h2>Things I&apos;ve built</h2>
                <p>Side projects where I get to try ideas end to end.</p>
                <span className="hs-hint" aria-hidden="true">
                  <svg width="40" height="14" viewBox="0 0 40 14"><path d="M1 7h36M31 1l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </span>
              </div>

              {projects.map((p, n) => (
                <article key={p.name} className={`panel${p.live ? " featured" : ""}`} data-spotlight>
                  <div className="panel-text">
                    <div className="panel-top">
                      <span className="panel-kind">{p.kind}</span>
                      {p.live && <span className="live"><span className="pulse" aria-hidden="true" />Live</span>}
                    </div>
                    <h3>{p.name}</h3>
                    <p className="panel-summary">{p.summary}</p>
                    <Chips items={p.stack} className="chips-dark" />
                    {p.link ? (
                      <a className="panel-link" href={p.link.href} {...ext} data-magnetic="0.2">{p.link.label}<Arrow /></a>
                    ) : (
                      <span className="panel-link muted">Source available on request</span>
                    )}
                  </div>
                  <div className="panel-art" aria-hidden="true">
                    <span className="panel-num">{String(n + 1).padStart(2, "0")}</span>
                    <span className="orbit"><span /></span>
                  </div>
                </article>
              ))}

              <div className="hs-outro">
                <p>More experiments live on GitHub.</p>
                <a href="https://github.com/noahnghg" {...ext} className="btn btn-primary" data-magnetic="0.3">github.com/noahnghg<Arrow /></a>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── Off the clock ───────── */}
        <section id="life" className="life light reveal">
          <div className="container">
            <div className="section-head">
              <h2 className="rise">Off the clock</h2>
              <p className="rise section-sub" style={i(1)}>When the laptop closes, I&apos;m usually moving.</p>
            </div>
            <div className="life-grid">
              <article className="life-tile badminton rise" style={i(2)}>
                <Rally />
                <div className="life-text">
                  <h3>{offClock[0].name}</h3>
                  <p>{offClock[0].line}</p>
                </div>
              </article>
              <article className="life-tile boxing rise" style={i(3)}>
                <Combo />
                <div className="life-text">
                  <h3>{offClock[1].name}</h3>
                  <p>{offClock[1].line}</p>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* ───────── Contact ───────── */}
        <section id="contact" className="contact reveal">
          <div className="container">
            <div className="contact-mark rise"><Mark size={56} reversed /></div>
            <h2 className="contact-title">
              <Words text="Open to software and AI engineering roles." />
            </h2>

            <div className="contact-cta rise" style={i(8)}>
              <a href={`mailto:${EMAIL}`} className="mega-link" data-magnetic="0.12">
                <span>{EMAIL}</span>
                <span className="mega-arrow"><Arrow /></span>
              </a>
              <button type="button" className="copy" data-copy={EMAIL}>
                <span data-copy-label>Copy email</span>
              </button>
            </div>

            <div className="contact-foot rise" style={i(9)}>
              <ul className="contact-links">
                <li><a href={PHONE.href}>{PHONE.label}</a></li>
                {socials.map((s) => (
                  <li key={s.href}><a href={s.href} {...ext}>{s.long}<Arrow /></a></li>
                ))}
              </ul>
              <div className="sign" aria-hidden="true">
                <span className="signature">noahnghg</span>
                <span className="underline" />
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer reveal">
        <div className="footer-mega" aria-hidden="true">
          <Chars text="noahnghg" /><span className="char dot" style={i(8)}>.</span>
        </div>
        <div className="container footer-row">
          <span className="footer-sign"><Mark size={20} reversed />© 2026 Hong Anh Khoa (Noah) Nguyen</span>
          <span>Toronto <span className="clock" data-clock /></span>
          <a href="#top">Back to top</a>
        </div>
      </footer>
    </>
  );
}
