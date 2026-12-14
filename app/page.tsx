import Mark from "./Mark";
import Effects from "./_components/Effects";
import Thread from "./_components/Thread";
import RubiksCube from "./_components/RubiksCube";
import { EMAIL, PHONE, socials, intro, journey, projects, marquee, offClock } from "./data";

/** Stagger index for arrival delays. */
const i = (n: number) => ({ "--i": n }) as React.CSSProperties;
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

function Arrow({ className = "" }: { className?: string }) {
  return (
    <svg className={`arrow ${className}`} width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <path d="M3.5 10.5 10.5 3.5M5 3.5h5.5V9" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** A point on the page's thread. */
function Node({ className = "" }: { className?: string }) {
  return <span className={`node ${className}`} data-node aria-hidden="true" />;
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

/** Jab, cross, hook: called out in rhythm, with the bag answering each hit. */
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
  return (
    <>
      <Effects />
      <Thread />

      {/* ───────── Hero ───────── */}
      <section id="top" className="hero" data-tone="dark">

        <div className="container hero-inner">
          <div className="hero-main">
          <h1 className="hero-name">
            <span className="visually-hidden">Hong Anh Khoa (Noah) Nguyen</span>
            <span className="name-line" aria-hidden="true"><span>Noah</span></span>
            <span className="name-line" aria-hidden="true">
              <span>Nguyen<span className="stop-dot"><Node className="node-hero" /></span></span>
            </span>
          </h1>

          <p className="hero-line arrive" style={i(5)}>
            I build distributed systems, retrieval engines and AI agents that hold up under real load.
          </p>

          <div className="hero-actions arrive" style={i(6)}>
            <a href={`mailto:${EMAIL}`} className="btn btn-primary">Get in touch</a>
            <a href="/resume.pdf" className="btn btn-ghost" {...ext}>Résumé (PDF)<Arrow /></a>
          </div>
          </div>

          <div className="hero-cube arrive" style={i(7)}>
            <RubiksCube />
          </div>
        </div>
      </section>

      <main>
        {/* ───────── Statement ───────── */}
        <section id="about" className="statement" data-tone="light">
          <div className="container">
            <div className="rail">
              <div className="statement-body" data-lights>
                <Node />
                <p className="statement-text rise">{intro}</p>
                <p className="tools rise" style={i(1)}>
                  <span className="tools-label">Day to day</span>
                  {marquee.join(", ")}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── Journey ───────── */}
        <section id="journey" className="journey" data-tone="light">
          <div className="container">
            <div className="rail">
              <h2 className="section-title">The journey so far</h2>
              <ol className="stops">
                {journey.map((j) => (
                  <li key={j.mark} className={`stop${j.current ? " current" : ""}`} data-lights>
                    <Node />
                    <span className="stop-mark" aria-hidden="true">{j.mark}</span>
                    <div className="stop-body">
                      <p className="stop-when rise">{j.dates} · {j.place}</p>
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

        {/* ───────── Work ───────── */}
        <section id="work" className="work" data-tone="dark">
          <div className="container">
            <div className="rail">
              <div className="work-head" data-lights>
                <Node />
                <h2 className="section-title rise">Things I&apos;ve built</h2>
                <p className="work-sub rise" style={i(1)}>Side projects where I get to try ideas end to end.</p>
              </div>

              <ol className="work-list">
                {projects.map((p) => (
                  <li key={p.name} className="work-row" data-lights>
                    <Node />
                    <div className="work-title">
                      <p className="work-kind rise">
                        {p.kind}
                        {p.live && <span className="live">Live</span>}
                      </p>
                      <h3 className="work-name rise" style={i(1)}>{p.name}</h3>
                    </div>
                    <div className="work-detail">
                      <p className="work-summary rise" style={i(2)}>{p.summary}</p>
                      <p className="work-stack rise" style={i(3)}>{p.stack.join(" / ")}</p>
                      <div className="rise" style={i(4)}>
                        {p.link ? (
                          <a className="work-link" href={p.link.href} {...ext}>{p.link.label}<Arrow /></a>
                        ) : (
                          <span className="work-link quiet">Source available on request</span>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>

              <p className="work-outro">
                More experiments live on <a href="https://github.com/noahnghg" {...ext}>github.com/noahnghg<Arrow /></a>
              </p>
            </div>
          </div>
        </section>

        {/* ───────── Off the clock ───────── */}
        <section id="life" className="life" data-tone="light">
          <div className="container">
            <div className="rail">
              <div className="life-head" data-lights>
                <Node />
                <h2 className="section-title rise">Off the clock</h2>
                <p className="life-sub rise" style={i(1)}>When the laptop closes, I&apos;m usually moving.</p>
              </div>
              <div className="life-grid">
                <article className="life-tile badminton" data-loop>
                  <Rally />
                  <div className="life-text">
                    <h3>{offClock[0].name}</h3>
                    <p>{offClock[0].line}</p>
                  </div>
                </article>
                <article className="life-tile boxing" data-loop>
                  <Combo />
                  <div className="life-text">
                    <h3>{offClock[1].name}</h3>
                    <p>{offClock[1].line}</p>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>

        {/* ───────── Contact ───────── */}
        <section id="contact" className="contact" data-tone="dark">
          <div className="container">
            <div className="rail">
              <div className="contact-body" data-lights>
                <span className="contact-mark" data-node aria-hidden="true"><Mark size={56} reversed /></span>
                <h2 className="contact-title rise">Open to software and AI engineering roles.</h2>

                <div className="contact-cta rise" style={i(1)}>
                  <a href={`mailto:${EMAIL}`} className="mail-link">{EMAIL}<Arrow /></a>
                  <button type="button" className="copy" data-copy={EMAIL}>
                    <span data-copy-label>Copy email</span>
                  </button>
                </div>

                <div className="contact-foot">
                  <ul className="contact-links rise" style={i(2)}>
                    <li><a href={PHONE.href}>{PHONE.label}</a></li>
                    {socials.map((s) => (
                      <li key={s.href}><a href={s.href} {...ext}>{s.long}<Arrow /></a></li>
                    ))}
                  </ul>
                  <span className="signature" aria-hidden="true">noahnghg</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" data-tone="dark">
        <div className="container footer-row">
          <span className="footer-sign"><Mark size={20} reversed />© 2026 Hong Anh Khoa (Noah) Nguyen</span>
          <span>Toronto <span className="clock" data-clock /></span>
          <a href="#top">Back to top</a>
        </div>
      </footer>
    </>
  );
}
