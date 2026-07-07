'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { ColorAscii, PORTRAIT_COLOR, OLG_COLOR, FPT_COLOR } from './asciiArt';

/* ─────────────────────────────────────────────────────────────
   noahnghg.code — a Terminal User Interface (TUI) portfolio.
   macOS terminal window chrome on the outside, an authentic
   keyboard-driven TUI (lazygit / k9s style) on the inside.
   ───────────────────────────────────────────────────────────── */

// Nord Frost palette (dark, calm) — https://www.nordtheme.com
const C = {
  bg: '#2e3440',      // nord0  · polar night
  bgAlt: '#3b4252',   // nord1  · elevated surfaces
  fg: '#d8dee9',      // nord4  · snow storm text
  fgMute: '#7b88a1',  // muted body / captions
  fgDim: '#4c566a',   // nord3  · dim lines / empty bar
  border: 'rgba(136, 192, 208, 0.25)',   // frost-tinted outline
  borderSoft: 'rgba(216, 222, 233, 0.09)',
  yellow: '#ebcb8b',  // nord13 · aurora yellow
  orange: '#d08770',  // nord12 · aurora orange
  red: '#bf616a',     // nord11 · aurora red
  magenta: '#d08770', // contact accent (aurora orange, distinct from purple)
  violet: '#b48ead',  // nord15 · aurora purple (experience)
  blue: '#81a1c1',    // nord9  · frost blue
  cyan: '#88c0d0',    // nord8  · frost cyan (primary)
  green: '#a3be8c',   // nord14 · aurora green
};

type SectionId = 'whoami' | 'experience' | 'education' | 'projects' | 'contact';

const NAV: { id: SectionId; label: string; path: string; key: string; color: string }[] = [
  { id: 'whoami',     label: 'whoami',     path: '~/whoami',     key: '1', color: C.cyan },
  { id: 'experience', label: 'experience', path: '~/experience', key: '2', color: C.violet },
  { id: 'education',  label: 'education',  path: '~/education',  key: '3', color: C.green },
  { id: 'projects',   label: 'projects',   path: '~/projects',   key: '4', color: C.blue },
  { id: 'contact',    label: 'contact',    path: '~/contact',    key: '5', color: C.magenta },
];

// ── Portfolio content (reused from the original site data) ──
const PROFILE = {
  name: 'Hong Anh Khoa Nguyen',
  alias: 'Noah Nguyen',
  role: 'Applied AI Engineer Intern @ OLG',
  edu: 'BSc Computer Science · University of Calgary',
  location: 'Toronto, Canada',
  focus: 'AI · ML · Distributed Systems · FinTech',
  status: 'Open for Winter & Summer 2027 internships',
  email: 'noahnghgwork@gmail.com',
  github: 'https://github.com/noahnghg',
  linkedin: 'https://www.linkedin.com/in/noahnghg',
  resume: '/resume.pdf',
  about: [
    'Applied AI Engineer Intern at OLG (Ontario Lottery and Gaming Corporation) and a Computer Science student at the University of Calgary. Passionate about applying artificial intelligence and cloud architectures to solve complex business pain points.',
    'Main focus: designing deep-learning inspection pipelines, constructing cognitive vector-search databases, deploying microservice backends, and fine-tuning retrieval-augmented LLM systems.',
  ],
};

const EXPERIENCE = [
  {
    title: 'Applied AI Engineer Intern',
    company: 'OLG (Ontario Lottery and Gaming Corporation)',
    period: 'May 2026 - Present',
    location: 'Toronto, Canada',
    description:
      'Designing and developing production LLM solutions and cognitive search applications for lottery and gaming channels. Engineering scalable AI systems using Azure AI Search, Azure Databricks, Azure OpenAI, FastAPI, React/Next.js, TypeScript, and SQL databases.',
    tech: ['FastAPI', 'React', 'Next.js', 'Azure', 'Azure AI Search', 'Azure Databricks', 'SQL'],
  },
  {
    title: 'Software Engineer Intern',
    company: 'FPT Software',
    period: 'Jul 2025 - Sep 2025',
    location: 'Ho Chi Minh City, Vietnam',
    description:
      'Architected and built a deep-learning-based automated car inspection system using object detection frameworks, optimizing pipeline performance.',
    tech: ['FastAPI', 'React.js', 'OpenCV'],
  },
];

const EDUCATION = [
  {
    institution: 'University of Calgary',
    degree: 'BSc in Computer Science',
    period: '2023 - 2027 (Expected)',
    gpa: '3.6/4.0',
    description: 'Focused on Software Engineering, Machine Learning, and Data Science.',
    coursework: [
      'Data Structures & Algorithms', 'Java OOP Design', 'Operating Systems',
      'Database Systems', 'Machine Learning', 'Web Based Systems',
    ],
    achievements: ["Dean's List 2023-2024"],
  },
  {
    institution: 'Garibaldi Secondary School',
    degree: 'IB Diploma / Dogwood Diploma',
    period: '2021 - 2023',
    gpa: '3.8/4.0',
    description: 'Studied abroad in Canada; completed the IB Diploma with strong mathematical results.',
    achievements: [
      'Top IB Math 12 Student (100% final grade)',
      '1st Place — BC Secondary School Math Contest 2022 (UofV)',
      'Several medals in UWaterloo Math Contests (Gr. 11, 12)',
    ],
  },
  {
    institution: 'Le Hong Phong High School for the Gifted',
    degree: 'Grade 10 — Specialized in Mathematics',
    period: '2020 - 2021',
    gpa: '8.9/10',
    description: "Specialized mathematics student at Vietnam's top high school.",
    achievements: [],
  },
];

const PROJECTS: {
  title: string; type: string; description: string; tech: string[]; github: string; site?: string;
}[] = [
  {
    title: 'Deep Notes',
    type: 'Obsidian Plugin',
    description:
      'An Obsidian plugin that deepens understanding of notes. Built with RAG, vector embeddings, and semantic search for real-time note connections.',
    tech: ['TypeScript', 'Obsidian API', 'RAG', 'Vector Search', 'Semantic Search'],
    github: 'https://github.com/noahnghg/DeepNotes',
    site: 'https://deepnotes.wiki',
  },
  {
    title: 'WiseXpense',
    type: 'Fintech Platform',
    description:
      'A smart fintech platform to track budget, credit, and expenses with the help of machine learning and AI integrations.',
    tech: ['Java', 'PostgreSQL', 'Python', 'FastAPI', 'Golang', 'Plaid API', 'Docker', 'React'],
    github: 'https://github.com/noahnghg/wisexpense',
  },
  {
    title: 'CoFocus',
    type: 'SENG 513 Project',
    description:
      'A collaborative productivity platform featuring real-time collaborative rooms and embedded AI assistants.',
    tech: ['Express.js', 'TypeScript', 'React', 'Supabase', 'PostgreSQL', 'Docker'],
    github: 'https://github.com/noahnghg/cofocus',
  },
  {
    title: 'CampusPlug',
    type: 'CPSC 457 Project',
    description:
      'A marketplace platform for students with authentication and a recommendation engine.',
    tech: ['Express.js', 'MySQL', 'React', 'Python', 'Flask', 'Scikit-learn'],
    github: 'https://github.com/noahnghg/campusplug',
  },
];

// ASCII banner rendered in the whoami / neofetch view (figlet "Standard")
const ASCII_NAME = [
  "                    _                 _           ",
  "  _ __   ___   __ _| |__  _ __   __ _| |__   __ _ ",
  " | '_ \\ / _ \\ / _` | '_ \\| '_ \\ / _` | '_ \\ / _` |",
  " | | | | (_) | (_| | | | | | | | (_| | | | | (_| |",
  " |_| |_|\\___/ \\__,_|_| |_|_| |_|\\__, |_| |_|\\__, |",
  "                                |___/       |___/ ",
].join('\n');


// Braille spinner + boot stages for the loading sequence
const SPINNER = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
const STAGES = [
  'loading noahnghg.code runtime v1.0.0',
  'mounting /portfolio filesystem',
  'calibrating nord-frost color grading',
  'compiling TUI widgets & panes',
  'indexing 4 projects · 2 roles · 3 schools',
  'establishing secure shell session',
  'warming up terminal renderer (80x24)',
];
const LAUNCH_CMD = './noahnghg.code';

const HELP_LINES = [
  'AVAILABLE COMMANDS',
  '  whoami / about ..... open the about section',
  '  experience / work .. open experience',
  '  education / edu .... open education',
  '  projects / ls ...... open projects',
  '  contact ............ open contact',
  '  resume ............. open resume.pdf in a new tab',
  '  github ............. open GitHub profile',
  '  neofetch ........... print system info banner',
  '  clear .............. clear the command output',
  '  help ............... show this help',
  '  exit / q ........... reboot the terminal',
];

export default function Home() {
  // phase: booting terminal vs. running the TUI app
  const [phase, setPhase] = useState<'boot' | 'app'>('boot');
  const [typedCmd, setTypedCmd] = useState('');
  const [progress, setProgress] = useState(0);
  const [spin, setSpin] = useState(0);
  const [maximized, setMaximized] = useState(false);
  const bootIvRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [active, setActive] = useState<SectionId>('whoami');
  const [insert, setInsert] = useState(false); // command line focused (vim INSERT)
  const [cmd, setCmd] = useState('');
  const [cmdOutput, setCmdOutput] = useState<{ text: string; color?: string }[]>([]);
  const [nowLabel, setNowLabel] = useState('');
  const [isMobile, setIsMobile] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // ── Track narrow viewports to drive the mobile layout ──
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 720px)');
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // ── Live clock in the status bar (Toronto) ──
  useEffect(() => {
    const tick = () => {
      const t = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Toronto', hour: '2-digit', minute: '2-digit', hour12: false,
      }).format(new Date());
      setNowLabel(`${t} EST`);
    };
    tick();
    const iv = setInterval(tick, 1000 * 15);
    return () => clearInterval(iv);
  }, []);

  // ── Boot sequence: type the launch command, then run a slow staged
  //    loader driven by a progress bar + braille spinner. ──
  const runBoot = useCallback(() => {
    if (bootIvRef.current) clearInterval(bootIvRef.current);
    setPhase('boot');
    setTypedCmd('');
    setProgress(0);
    setSpin(0);
    const timers: ReturnType<typeof setTimeout>[] = [];

    // 1. type the launch command, letter by letter
    for (let i = 0; i <= LAUNCH_CMD.length; i++) {
      timers.push(setTimeout(() => setTypedCmd(LAUNCH_CMD.slice(0, i)), 500 + i * 75));
    }

    // 2. once typed, start the progress interval (slow, organic pacing)
    const typedDone = 500 + LAUNCH_CMD.length * 75 + 450;
    timers.push(setTimeout(() => {
      bootIvRef.current = setInterval(() => {
        setSpin((s) => s + 1);
        setProgress((p) => {
          if (p >= 100) return 100;
          // jittered step with occasional stalls → feels like real work
          const step = [1, 1, 1, 2, 2, 0, 0, 3][Math.floor(Math.random() * 8)];
          return Math.min(100, p + step);
        });
      }, 95);
    }, typedDone));

    return () => {
      timers.forEach(clearTimeout);
      if (bootIvRef.current) clearInterval(bootIvRef.current);
    };
  }, []);

  useEffect(() => {
    const cleanup = runBoot();
    return cleanup;
  }, [runBoot]);

  // when the bar fills, stop ticking and hand off to the app after a beat
  useEffect(() => {
    if (phase !== 'boot' || progress < 100) return;
    if (bootIvRef.current) { clearInterval(bootIvRef.current); bootIvRef.current = null; }
    const t = setTimeout(() => setPhase('app'), 1050);
    return () => clearTimeout(t);
  }, [phase, progress]);

  // App starts in NORMAL mode (keyboard nav active); `:` or `/` enters the
  // command line. Blur back to NORMAL when returning to boot.
  useEffect(() => {
    if (phase === 'boot') inputRef.current?.blur();
  }, [phase]);

  const goto = useCallback((id: SectionId) => {
    setActive(id);
  }, []);

  const print = (lines: { text: string; color?: string }[]) => setCmdOutput(lines);

  // ── Command interpreter (vim-style `:` line) ──
  const runCommand = useCallback((raw: string) => {
    const input = raw.trim();
    if (!input) return;
    const [name, ...rest] = input.toLowerCase().split(/\s+/);
    const arg = rest.join(' ');

    const echo = { text: `noah@noahnghg ~ % ${input}`, color: C.fgMute };

    switch (name) {
      case 'help':
      case '?':
        print([echo, ...HELP_LINES.map((t, i) => ({ text: t, color: i === 0 ? C.cyan : C.fg }))]);
        break;
      case 'whoami':
      case 'about':
      case 'me':
        goto('whoami'); print([echo, { text: 'opening ~/whoami', color: C.green }]);
        break;
      case 'experience':
      case 'work':
      case 'exp':
        goto('experience'); print([echo, { text: 'opening ~/experience', color: C.green }]);
        break;
      case 'education':
      case 'edu':
      case 'school':
        goto('education'); print([echo, { text: 'opening ~/education', color: C.green }]);
        break;
      case 'projects':
      case 'ls':
      case 'proj':
        goto('projects'); print([echo, { text: 'opening ~/projects', color: C.green }]);
        break;
      case 'contact':
      case 'email':
        goto('contact'); print([echo, { text: 'opening ~/contact', color: C.green }]);
        break;
      case 'cd': {
        const dest = arg.replace(/^~\/?/, '').replace(/\/$/, '');
        const match = NAV.find((n) => n.id === dest || n.label === dest);
        if (match) { goto(match.id); print([echo, { text: `opening ~/${match.id}`, color: C.green }]); }
        else print([echo, { text: `cd: no such directory: ${arg || '~'}`, color: C.red }]);
        break;
      }
      case 'resume':
      case 'cv':
        window.open(PROFILE.resume, '_blank');
        print([echo, { text: 'opening resume.pdf ↗', color: C.green }]);
        break;
      case 'github':
      case 'gh':
        window.open(PROFILE.github, '_blank');
        print([echo, { text: 'opening github.com/noahnghg ↗', color: C.green }]);
        break;
      case 'linkedin':
      case 'in':
        window.open(PROFILE.linkedin, '_blank');
        print([echo, { text: 'opening linkedin.com/in/noahnghg ↗', color: C.green }]);
        break;
      case 'neofetch':
      case 'fetch':
        goto('whoami'); print([echo, { text: 'rendering system banner...', color: C.green }]);
        break;
      case 'pwd':
        print([echo, { text: `/home/noah/${active}`, color: C.fg }]);
        break;
      case 'clear':
      case 'cls':
        setCmdOutput([]);
        break;
      case 'sudo':
        print([echo, { text: 'noah is not in the sudoers file. This incident will be reported. :)', color: C.red }]);
        break;
      case 'exit':
      case 'q':
      case 'quit':
      case 'reboot':
        setCmdOutput([]); runBoot();
        break;
      default:
        print([echo, { text: `command not found: ${name} — type 'help'`, color: C.red }]);
    }
  }, [active, goto, runBoot]);

  // ── Global keyboard navigation (when not typing in the command line) ──
  useEffect(() => {
    if (phase !== 'app') return;
    const onKey = (e: KeyboardEvent) => {
      const typing = document.activeElement === inputRef.current;
      if (typing) return;

      const idx = NAV.findIndex((n) => n.id === active);
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault(); goto(NAV[(idx + 1) % NAV.length].id);
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault(); goto(NAV[(idx - 1 + NAV.length) % NAV.length].id);
      } else if (e.key === 'g') {
        goto('whoami');
      } else if (e.key === '/' || e.key === ':') {
        e.preventDefault(); inputRef.current?.focus();
      } else if (e.key === 'q') {
        setCmdOutput([]); runBoot();
      } else {
        const hit = NAV.find((n) => n.key === e.key);
        if (hit) { e.preventDefault(); goto(hit.id); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, active, goto, runBoot]);

  const submitCmd = (e: React.FormEvent) => {
    e.preventDefault();
    runCommand(cmd);
    setCmd('');
  };

  // ─────────────── render helpers ───────────────

  const Tag = ({ children }: { children: React.ReactNode }) => (
    <span className="tui-tag" style={{ fontSize: '0.72rem' }}>{children}</span>
  );

  // Panel with a labelled top border, lazygit-style
  const Panel = ({
    label, accent, children, style,
  }: { label: string; accent: string; children: React.ReactNode; style?: React.CSSProperties }) => (
    <div style={{ position: 'relative', border: `1px solid ${C.border}`, borderRadius: 3, minHeight: 0, ...style }}>
      <div
        style={{
          position: 'absolute', top: -9, left: 12, padding: '0 6px', background: C.bg,
          fontSize: '0.72rem', letterSpacing: '0.08em', color: accent, fontWeight: 700,
        }}
      >
        ─ {label} ─
      </div>
      {children}
    </div>
  );

  const SectionHeading = ({ text, color }: { text: string; color: string }) => (
    <div style={{ color, fontWeight: 700, marginBottom: 10, fontSize: '0.95rem' }}>
      <span style={{ color: C.fgDim }}># </span>{text}
    </div>
  );

  const renderWhoami = () => (
    <div>
      <div style={{ overflowX: 'auto', marginBottom: 18 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'clamp(10px, 2.5vw, 26px)', flexWrap: 'wrap' }}>
          <ColorAscii art={PORTRAIT_COLOR} fontSize={'clamp(0.28rem, 0.95vw, 0.46rem)'} lineHeight={1.0} letterSpacing={'0.02em'} />
          <div>
            <pre className="tui-typewriter" style={{ margin: 0, color: C.cyan, fontSize: 'clamp(0.44rem, 1.5vw, 0.72rem)', lineHeight: 1.15, whiteSpace: 'pre', fontWeight: 700 }}>
{ASCII_NAME}
            </pre>
            <div style={{ color: C.fgMute, fontSize: '0.78rem', marginTop: 4, paddingLeft: 2 }}>
              ~/noahnghg.code · portfolio.tui
            </div>
          </div>
        </div>
      </div>

      {/* neofetch info block */}
      <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '2px 14px', fontSize: '0.86rem', marginBottom: 20 }}>
        <span style={{ color: C.cyan, fontWeight: 700 }}>noah</span>
        <span style={{ color: C.fgMute }}>@ noahnghg.code</span>
        <span style={{ gridColumn: '1 / -1', color: C.borderSoft }}>{'─'.repeat(34)}</span>
        {[
          ['name', PROFILE.name, C.fg],
          ['alias', `“${PROFILE.alias}”`, C.fg],
          ['current role', PROFILE.role, C.violet],
          ['edu', PROFILE.edu, C.green],
          ['location', PROFILE.location, C.fg],
          ['focus', PROFILE.focus, C.blue],
          ['shell', 'zsh · noahnghg.code v1.0.0', C.fgMute],
        ].map(([k, v, col]) => (
          <React.Fragment key={k as string}>
            <span style={{ color: C.yellow, fontWeight: 700 }}>{k}</span>
            <span style={{ color: col as string }}>{v}</span>
          </React.Fragment>
        ))}
        <span style={{ color: C.yellow, fontWeight: 700 }}>status</span>
        <span style={{ color: C.green }}>● {PROFILE.status}</span>
      </div>

      {PROFILE.about.map((p, i) => (
        <p key={i} style={{ color: C.fg, lineHeight: 1.6, marginBottom: 12, maxWidth: 720, fontSize: '0.9rem' }}>
          {p}
        </p>
      ))}

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 6, fontSize: '0.86rem' }}>
        <span style={{ color: C.fgMute }}>
          $ <a className="tui-link" href={PROFILE.resume} target="_blank" rel="noopener noreferrer">open resume.pdf</a>
        </span>
        <span style={{ color: C.fgMute }}>
          $ <a className="tui-link" href={`mailto:${PROFILE.email}`}>mail noah</a>
        </span>
        <span style={{ color: C.fgMute }}>
          $ <a className="tui-link" href={PROFILE.github} target="_blank" rel="noopener noreferrer">git clone github/noahnghg</a>
        </span>
      </div>
    </div>
  );

  const renderExperience = () => (
    <div>
      <SectionHeading text="Professional Experience" color={C.violet} />
      {EXPERIENCE.map((e, i) => {
        const logo = e.company.startsWith('OLG')
          ? OLG_COLOR
          : e.company.startsWith('FPT')
          ? FPT_COLOR
          : null;
        return (
        <div
          key={i}
          style={{
            borderLeft: `2px solid ${C.violet}`, paddingLeft: 14, marginBottom: 22,
            marginLeft: 2,
          }}
        >
          {logo && (
            <div style={{ marginBottom: 8 }}>
              <ColorAscii art={logo} fontSize={'0.5rem'} lineHeight={1.05} />
            </div>
          )}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
            <span style={{ color: C.fg, fontWeight: 700, fontSize: '0.95rem' }}>{e.title}</span>
            <span style={{ color: C.violet }}>@ {e.company}</span>
          </div>
          <div style={{ color: C.fgMute, fontSize: '0.78rem', margin: '3px 0 8px' }}>
            {e.period} · {e.location}
          </div>
          <p style={{ color: C.fg, lineHeight: 1.55, fontSize: '0.87rem', marginBottom: 10, maxWidth: 720 }}>
            {e.description}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {e.tech.map((t) => <Tag key={t}>{t}</Tag>)}
          </div>
        </div>
        );
      })}
    </div>
  );

  const renderEducation = () => (
    <div>
      <SectionHeading text="Academic Timeline" color={C.green} />
      {EDUCATION.map((e, i) => (
        <div key={i} style={{ borderLeft: `2px solid ${C.green}`, paddingLeft: 14, marginBottom: 22, marginLeft: 2 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 8 }}>
            <span style={{ color: C.fg, fontWeight: 700, fontSize: '0.95rem' }}>{e.institution}</span>
            {e.gpa && (
              <span style={{ color: C.green, fontSize: '0.75rem', border: `1px solid ${C.green}55`, borderRadius: 2, padding: '0 6px' }}>
                GPA {e.gpa}
              </span>
            )}
          </div>
          <div style={{ color: C.green, fontSize: '0.82rem', margin: '2px 0' }}>{e.degree}</div>
          <div style={{ color: C.fgMute, fontSize: '0.78rem', marginBottom: 8 }}>{e.period}</div>
          <p style={{ color: C.fg, lineHeight: 1.55, fontSize: '0.87rem', marginBottom: e.coursework || e.achievements.length ? 8 : 0, maxWidth: 720 }}>
            {e.description}
          </p>
          {e.coursework && (
            <div style={{ marginBottom: 8 }}>
              <div style={{ color: C.fgMute, fontSize: '0.72rem', letterSpacing: '0.06em', marginBottom: 5 }}>KEY COURSEWORK</div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {e.coursework.map((c) => <Tag key={c}>{c}</Tag>)}
              </div>
            </div>
          )}
          {e.achievements.length > 0 && (
            <ul style={{ margin: '6px 0 0', paddingLeft: 0, listStyle: 'none' }}>
              {e.achievements.map((a) => (
                <li key={a} style={{ color: C.fg, fontSize: '0.83rem', lineHeight: 1.5 }}>
                  <span style={{ color: C.yellow }}>★ </span>{a}
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );

  const renderProjects = () => (
    <div>
      <SectionHeading text="Projects  ·  ls -la ~/projects" color={C.blue} />
      {PROJECTS.map((p, i) => (
        <div
          key={i}
          style={{
            border: `1px solid ${C.borderSoft}`, borderRadius: 3, padding: '12px 14px',
            marginBottom: 14, background: 'rgba(216,222,233,0.035)',
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', gap: 10, marginBottom: 6 }}>
            <span style={{ color: C.blue }}>{'>'}</span>
            <span style={{ color: C.fg, fontWeight: 700, fontSize: '0.95rem' }}>{p.title}</span>
            <span style={{ color: C.orange, fontSize: '0.73rem', border: `1px solid ${C.orange}55`, borderRadius: 2, padding: '0 6px' }}>
              {p.type}
            </span>
          </div>
          <p style={{ color: C.fg, lineHeight: 1.55, fontSize: '0.87rem', marginBottom: 10, maxWidth: 720 }}>
            {p.description}
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 }}>
            {p.tech.map((t) => <Tag key={t}>{t}</Tag>)}
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            <a className="tui-link" href={p.github} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.83rem' }}>
              [ git remote: source code ↗ ]
            </a>
            {p.site && (
              <a className="tui-link" href={p.site} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.83rem' }}>
                [ live site: {p.site.replace(/^https?:\/\//, '')} ↗ ]
              </a>
            )}
          </div>
        </div>
      ))}
    </div>
  );

  const renderContact = () => (
    <div>
      <SectionHeading text="Get in touch  ·  cat contact.txt" color={C.magenta} />
      <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 16px', fontSize: '0.9rem', maxWidth: 640 }}>
        <span style={{ color: C.yellow, fontWeight: 700 }}>email</span>
        <a className="tui-link" href={`mailto:${PROFILE.email}`}>{PROFILE.email}</a>
        <span style={{ color: C.yellow, fontWeight: 700 }}>github</span>
        <a className="tui-link" href={PROFILE.github} target="_blank" rel="noopener noreferrer">github.com/noahnghg</a>
        <span style={{ color: C.yellow, fontWeight: 700 }}>linkedin</span>
        <a className="tui-link" href={PROFILE.linkedin} target="_blank" rel="noopener noreferrer">linkedin.com/in/noahnghg</a>
        <span style={{ color: C.yellow, fontWeight: 700 }}>resume</span>
        <a className="tui-link" href={PROFILE.resume} target="_blank" rel="noopener noreferrer">resume.pdf ↗</a>
        <span style={{ color: C.yellow, fontWeight: 700 }}>location</span>
        <span style={{ color: C.fg }}>{PROFILE.location}</span>
      </div>
      <div style={{ marginTop: 22, padding: '12px 14px', border: `1px dashed ${C.magenta}66`, borderRadius: 3, maxWidth: 640 }}>
        <span style={{ color: C.green }}>● </span>
        <span style={{ color: C.fg, fontSize: '0.88rem' }}>{PROFILE.status}</span>
      </div>
    </div>
  );

  const renderSection = () => {
    switch (active) {
      case 'whoami': return renderWhoami();
      case 'experience': return renderExperience();
      case 'education': return renderEducation();
      case 'projects': return renderProjects();
      case 'contact': return renderContact();
    }
  };

  const activeNav = NAV.find((n) => n.id === active)!;

  // ─────────────── layout ───────────────
  return (
    <div
      className="desktop-bg"
      style={{
        width: '100vw', height: '100dvh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        padding: (maximized || isMobile) ? 0 : 'clamp(0px, 3vw, 28px)',
        overflow: 'hidden',
      }}
    >
      {/* ── macOS terminal window ── */}
      <div
        className="tui-scanlines"
        style={{
          position: 'relative',
          width: '100%', height: '100%',
          maxWidth: (maximized || isMobile) ? '100%' : 1180,
          maxHeight: (maximized || isMobile) ? '100%' : 760,
          background: C.bg,
          borderRadius: (maximized || isMobile) ? 0 : 10,
          border: isMobile ? 'none' : `1px solid ${C.border}`,
          boxShadow: isMobile ? 'none' : '0 30px 80px rgba(0, 0, 0, 0.5)',
          display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
      >
        {/* title bar */}
        <div
          style={{
            display: 'flex', alignItems: 'center', height: 38, flexShrink: 0,
            padding: '0 14px', background: C.bgAlt,
            borderBottom: `1px solid ${C.borderSoft}`,
          }}
        >
          <div style={{ display: 'flex', gap: 8 }}>
            <span className="tui-dot" style={{ background: C.red }} onClick={() => { setCmdOutput([]); runBoot(); }} title="reboot" />
            <span className="tui-dot" style={{ background: C.yellow }} title="minimize" />
            <span className="tui-dot" style={{ background: C.green }} onClick={() => setMaximized((m) => !m)} title="maximize" />
          </div>
          <div style={{ flex: 1, textAlign: 'center', color: C.fgMute, fontSize: isMobile ? '0.75rem' : '0.8rem', marginRight: 52, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {isMobile ? 'noahnghg.code' : `noah@portfolio — noahnghg.code — ${maximized ? '132×43' : '80×24'}`}
          </div>
        </div>

        {/* ── BOOT PHASE ── */}
        {phase === 'boot' ? (
          (() => {
            const cmdDone = typedCmd.length >= LAUNCH_CMD.length;
            const per = 100 / STAGES.length;
            const doneCount = Math.min(STAGES.length, Math.floor(progress / per));
            const barW = isMobile ? 18 : 34;
            const filled = Math.round((progress / 100) * barW);
            const frame = SPINNER[spin % SPINNER.length];
            return (
              <div style={{ flex: 1, padding: isMobile ? '16px 16px' : '20px 22px', fontSize: isMobile ? '0.74rem' : '0.85rem', color: C.fg, overflow: 'hidden', lineHeight: 1.7 }}>
                <div className="tui-boot-line" style={{ color: C.fgMute, marginBottom: 6 }}>
                  Last login: {new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: '2-digit' }).format(new Date())} on ttys001
                </div>
                <div style={{ marginBottom: cmdDone ? 14 : 6 }}>
                  <span style={{ color: C.green }}>guest@noahnghg</span>
                  <span style={{ color: C.fgMute }}> ~ % </span>
                  <span style={{ color: C.fg }}>{typedCmd}</span>
                  {!cmdDone && <span className="tui-cursor" />}
                </div>

                {cmdDone && (
                  <div className="tui-fade-in">
                    {/* completed stages */}
                    {STAGES.slice(0, doneCount).map((s) => (
                      <div key={s} style={{ color: C.fgMute }}>
                        <span style={{ color: C.green }}>  ✓ </span>{s}
                        <span style={{ color: C.green }}> … ok</span>
                      </div>
                    ))}
                    {/* current stage with live spinner */}
                    {progress < 100 && doneCount < STAGES.length && (
                      <div style={{ color: C.fg }}>
                        <span style={{ color: C.cyan }}>  {frame} </span>{STAGES[doneCount]}
                        <span style={{ color: C.fgMute }}> …</span>
                      </div>
                    )}
                    {progress >= 100 && (
                      <div className="tui-boot-line" style={{ color: C.green, fontWeight: 700, marginTop: 2 }}>
                        ✓ system ready — launching noahnghg.code<span className="tui-cursor tui-cursor-cyan" />
                      </div>
                    )}

                    {/* progress bar */}
                    <div style={{ marginTop: 18, display: 'flex', alignItems: 'center', gap: 12, fontSize: isMobile ? '0.8rem' : '0.95rem' }}>
                      <span style={{ whiteSpace: 'pre', letterSpacing: '-1px' }}>
                        <span style={{ color: C.fgDim, opacity: 0.4 }}>[</span>
                        <span className="tui-bar-fill">{'█'.repeat(filled)}</span>
                        <span style={{ color: C.fgDim, opacity: 0.35 }}>{'░'.repeat(barW - filled)}</span>
                        <span style={{ color: C.fgDim, opacity: 0.4 }}>]</span>
                      </span>
                      <span style={{ color: progress >= 100 ? C.green : C.cyan, fontWeight: 700, minWidth: 44 }}>
                        {String(progress).padStart(3, ' ')}%
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          /* ── APP PHASE ── */
          <div className="tui-power-on" style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <div className="tui-body" style={{ padding: isMobile ? 8 : 12 }}>
              {/* NAV pane — vertical list on desktop, horizontal tab strip on mobile */}
              <Panel
                label="NAV"
                accent={C.cyan}
                style={{
                  width: isMobile ? '100%' : 210, flexShrink: 0,
                  padding: isMobile ? '12px 8px 9px' : '14px 8px 10px',
                  display: 'flex', flexDirection: 'column',
                }}
              >
                <div
                  className={isMobile ? 'tui-scroll' : undefined}
                  style={{
                    display: 'flex',
                    flexDirection: isMobile ? 'row' : 'column',
                    gap: isMobile ? 6 : 2,
                    overflowX: isMobile ? 'auto' : 'visible',
                    paddingBottom: isMobile ? 2 : 0,
                  }}
                >
                  {NAV.map((n) => {
                    const isActive = n.id === active;
                    return (
                      <div
                        key={n.id}
                        className={`tui-nav-item${isActive ? ' active' : ''}`}
                        onClick={() => goto(n.id)}
                        style={{
                          padding: isMobile ? '6px 12px' : '6px 10px', borderRadius: 2,
                          fontSize: isMobile ? '0.8rem' : '0.86rem',
                          display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 8,
                          flexShrink: 0,
                        }}
                      >
                        <span style={{ color: isActive ? C.bg : n.color, fontWeight: 700, width: isMobile ? 'auto' : 14 }}>{n.key}</span>
                        {!isMobile && <span style={{ color: isActive ? C.bg : n.color }}>{isActive ? '▸' : ' '}</span>}
                        <span>{isMobile ? n.label : n.path}</span>
                      </div>
                    );
                  })}
                </div>
                {!isMobile && (
                  <div style={{ marginTop: 'auto', paddingTop: 12, color: C.fgMute, fontSize: '0.68rem', lineHeight: 1.7 }}>
                    <div><span style={{ color: C.cyan }}>j/k ↑↓</span> navigate</div>
                    <div><span style={{ color: C.cyan }}>1-5</span> jump to section</div>
                    <div><span style={{ color: C.cyan }}>/ or :</span> command line</div>
                    <div><span style={{ color: C.cyan }}>q</span> reboot</div>
                  </div>
                )}
              </Panel>

              {/* CONTENT pane */}
              <Panel
                label={activeNav.path}
                accent={activeNav.color}
                style={{
                  flex: 1, minWidth: 0,
                  marginLeft: isMobile ? 0 : 12, marginTop: isMobile ? 10 : 0,
                  display: 'flex', flexDirection: 'column',
                }}
              >
                <div className="tui-scroll" style={{ padding: isMobile ? '16px 14px' : '18px 20px', flex: 1, minHeight: 0 }}>
                  {renderSection()}
                </div>
              </Panel>
            </div>

            {/* command output (only when there is any) */}
            {cmdOutput.length > 0 && (
              <div
                style={{
                  margin: '0 12px', padding: '8px 12px', maxHeight: 130, overflowY: 'auto',
                  borderTop: `1px solid ${C.borderSoft}`, fontSize: '0.8rem', lineHeight: 1.5,
                }}
                className="tui-scroll"
              >
                {cmdOutput.map((l, i) => (
                  <div key={i} style={{ color: l.color || C.fg, whiteSpace: 'pre-wrap' }}>{l.text}</div>
                ))}
              </div>
            )}

            {/* command line */}
            <form
              onSubmit={submitCmd}
              style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: isMobile ? '9px 12px' : '8px 16px',
                borderTop: `1px solid ${C.borderSoft}`, background: C.bgAlt,
              }}
            >
              {!isMobile && <span style={{ color: C.green, fontSize: '0.85rem', flexShrink: 0 }}>noah@noahnghg</span>}
              {!isMobile && <span style={{ color: C.violet, fontSize: '0.85rem', flexShrink: 0 }}>{activeNav.path}</span>}
              <span style={{ color: C.cyan, fontSize: '0.85rem', flexShrink: 0 }}>❯</span>
              <input
                ref={inputRef}
                className="tui-cmd-input"
                value={cmd}
                onChange={(e) => setCmd(e.target.value)}
                onFocus={() => setInsert(true)}
                onBlur={() => setInsert(false)}
                onKeyDown={(e) => { if (e.key === 'Escape') inputRef.current?.blur(); }}
                placeholder={isMobile ? "type a command — try: projects, resume, help" : "press : or / to type a command  ·  try: projects, resume, github, neofetch, help"}
                spellCheck={false}
                autoComplete="off"
                aria-label="command line"
                style={{ fontSize: '0.85rem' }}
              />
            </form>

            {/* status bar */}
            <div
              style={{
                display: 'flex', alignItems: 'center', gap: 0, flexShrink: 0,
                background: activeNav.color, color: C.bg, fontSize: '0.74rem', fontWeight: 700,
              }}
            >
              <span style={{ padding: '4px 12px', background: 'rgba(0,0,0,0.16)' }}>{insert ? 'INSERT' : 'NORMAL'}</span>
              <span style={{ padding: '4px 12px' }}>{activeNav.path}</span>
              <span style={{ marginLeft: 'auto', padding: '4px 12px', opacity: 0.85, display: 'flex', gap: isMobile ? 10 : 14 }}>
                {!isMobile && <span>utf-8</span>}
                <span>{nowLabel}</span>
                {!isMobile && <span>noahnghg.code v1.0.0</span>}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
