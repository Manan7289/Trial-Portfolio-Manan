import Link from 'next/link';
import SectionTitle from '@/components/site/SectionTitle';

const PRACTICE = [
  'Say what the evidence is: simulated, software-in-the-loop, or flown. Nothing on this site has flown yet.',
  'Measure against a baseline before calling a result good.',
  'Write the failure cases down first, then make the system handle them.',
];

/** Each group names where it was actually used, so a reader can check it. */
const CAPABILITIES: { group: string; items: string; where: { href: string; label: string }[] }[] = [
  {
    group: 'Estimation and navigation',
    items: 'Error-state Kalman filtering, stereo-inertial odometry, optical flow, map matching, integrity monitoring',
    where: [{ href: '/work/gnss-denied-navigation', label: 'Navigation without GNSS' }],
  },
  {
    group: 'Autonomy and flight software',
    items: 'MAVLink v2, ArduPilot and PX4 in SITL, mission state machines, fault detection and recovery, A* planning, minimum-jerk trajectories, cascaded PID',
    where: [{ href: '/work/dronecore', label: 'dronecore' }],
  },
  {
    group: 'Perception and ML',
    items: 'PyTorch, instance and semantic segmentation, monocular depth, test-time augmentation, evaluation against baselines',
    where: [
      { href: '/work/cadastraai', label: 'CadastraAI' },
      { href: '/work/depth-wizard', label: 'Depth Wizard' },
    ],
  },
  {
    group: 'Engineering',
    items: 'Python (primary), C++, Java, TypeScript, SQL · ROS 2 and Gazebo · Linux and WSL2 · pytest and mypy · FastAPI and Flask · Git',
    where: [],
  },
];

const EXPERIENCE = [
  {
    org: 'Finlatics',
    role: 'Equity Markets Analyst',
    period: 'Oct – Dec 2024',
    desc: 'Researched banking, oil and gas and capital goods stocks and managed a simulated portfolio, finishing with a verified Finscore of 55.05, ahead of the BSE 500 benchmark.',
    links: [
      { href: '/certifications/finlatics_certificate.pdf', label: 'Certificate' },
      { href: '/certifications/finlatics_lor.pdf', label: 'Letter of recommendation' },
    ],
  },
  {
    org: 'Enactus, Bennett University',
    role: 'Project Management Member',
    period: 'Aug 2024 – Aug 2025',
    desc: 'Planned timelines and coordinated resources for student-run social entrepreneurship projects.',
    links: [],
  },
  {
    org: 'CodeChef Club, Bennett University',
    role: 'Competitive Programming Member',
    period: 'Aug 2024 – Feb 2026',
    desc: 'Graph, dynamic programming and data structure problems in timed contests; reviewed peers’ solutions for complexity.',
    links: [],
  },
];

const CERTS = [
  'Machine Learning Specialization, DeepLearning.AI and Stanford Online',
  'AWS Academy: Generative AI Foundations, Cloud Developing, Cloud Security Foundations, Cloud Foundations',
  'Software Engineering, NPTEL',
];

export default function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="scroll-mt-20 grain">
      <div className="wrap py-[clamp(4.5rem,9vw,7rem)]">
        <SectionTitle id="about-title" title="About" />

        <div className="grid-12 gap-y-12">
          <div className="col-span-12 md:col-span-6" data-reveal="rise">
            <p className="t-lede">
              I’m a computer science student at Bennett University, working on the software side of autonomous aircraft: estimation,
              mission logic and the checks that decide when a system should stop trusting itself.
            </p>
            <p className="t-body mt-5 text-ink-2">
              Most of my time goes into dronecore, which I designed and built on my own. Before that I worked in teams on geospatial
              machine learning, which is where I learned to judge a model against a baseline and a held-out set before calling it good.
            </p>
            <h3 className="t-label mt-10">How I work</h3>
            <ol className="mt-4 space-y-3">
              {PRACTICE.map((p, i) => (
                <li key={p} className="flex gap-4 t-body">
                  <span className="t-data text-accent pt-0.5">{i + 1}</span>
                  <span>{p}</span>
                </li>
              ))}
            </ol>
          </div>

          <aside className="col-span-12 md:col-span-5 md:col-start-8" data-reveal="rise" style={{ ['--d' as string]: '100ms' }}>
            <h3 className="t-label">Education</h3>
            <p className="t-h3 mt-3">B.Tech, Computer Science and Engineering</p>
            <p className="t-body text-ink-2 mt-1">Bennett University, Greater Noida</p>
            <p className="t-data text-ink-2 mt-1">Aug 2024 – May 2028 · CGPA 7.8 / 10</p>

            <h3 className="t-label mt-10">Languages</h3>
            <p className="t-body mt-3">English (fluent), Hindi (native), German (intermediate)</p>

            <h3 className="t-label mt-10">Certifications</h3>
            <ul className="mt-3 space-y-2 t-small text-ink-2">
              {CERTS.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          </aside>
        </div>

        <div className="mt-[clamp(3.5rem,7vw,5.5rem)]">
          <h3 className="t-h3" data-reveal="rise">
            Capabilities
          </h3>
          <p className="t-small text-ink-2 mt-2 max-w-[38rem]" data-reveal="rise">
            Grouped by where I have used them; each links to the work that shows it.
          </p>
          <dl className="mt-6">
            {CAPABILITIES.map((c) => (
              <div key={c.group} className="grid-12 gap-y-2 py-5 border-t border-rule-soft last:border-b" data-reveal="rise">
                <dt className="col-span-12 md:col-span-3 font-medium">{c.group}</dt>
                <dd className="col-span-12 md:col-span-6 t-body text-ink-2">{c.items}</dd>
                <dd className="col-span-12 md:col-span-3 t-small md:text-right">
                  {c.where.map((w, i) => (
                    <span key={w.href}>
                      {i > 0 && ', '}
                      <Link href={w.href} className="link">
                        {w.label}
                      </Link>
                    </span>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-[clamp(3.5rem,7vw,5.5rem)]">
          <h3 className="t-h3" data-reveal="rise">
            Experience
          </h3>
          <ul className="mt-6">
            {EXPERIENCE.map((e) => (
              <li key={e.org} className="grid-12 gap-y-1 py-5 border-t border-rule-soft last:border-b" data-reveal="rise">
                <p className="col-span-12 md:col-span-3 t-data text-ink-2 pt-0.5">{e.period}</p>
                <div className="col-span-12 md:col-span-8">
                  <p>
                    <span className="font-medium">{e.role}</span>
                    <span className="text-ink-2">, {e.org}</span>
                  </p>
                  <p className="t-body text-ink-2 mt-1.5">{e.desc}</p>
                  {e.links.length > 0 && (
                    <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 t-small">
                      {e.links.map((l) => (
                        <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer" className="link">
                          {l.label} (PDF)
                        </a>
                      ))}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
