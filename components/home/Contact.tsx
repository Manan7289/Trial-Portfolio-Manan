import { AVAILABILITY, EMAIL, GITHUB, LINKEDIN, LOCATION, RESUME_PDF } from '@/data/site';

export default function Contact() {
  return (
    <section id="contact" aria-labelledby="contact-title" className="scroll-mt-20 border-t border-ink/70">
      <div className="wrap py-[clamp(4.5rem,10vw,8rem)] grid-12 gap-y-10">
        <div className="col-span-12 md:col-span-7">
          <h2 id="contact-title" className="t-display text-[clamp(3.25rem,9vw,7.5rem)]" data-reveal="rise">
            Write to me.
          </h2>
          <p className="t-lede mt-6 max-w-[34rem] text-ink-2" data-reveal="rise" style={{ ['--d' as string]: '80ms' }}>
            {AVAILABILITY}
          </p>
          <p className="mt-8" data-reveal="rise" style={{ ['--d' as string]: '140ms' }}>
            <a href={`mailto:${EMAIL}`} className="font-serif text-[clamp(1.35rem,3vw,2.1rem)] link break-all">
              {EMAIL}
            </a>
          </p>
        </div>
        <ul className="col-span-12 md:col-span-4 md:col-start-9 self-end t-body" data-reveal="fade">
          <li className="py-3 border-t border-rule-soft">
            <a href={RESUME_PDF} className="link inline-flex gap-2">
              Resume (PDF) <span className="arrow" aria-hidden>→</span>
            </a>
          </li>
          <li className="py-3 border-t border-rule-soft">
            <a href={GITHUB} target="_blank" rel="noopener noreferrer" className="link inline-flex gap-2">
              GitHub <span className="arrow" aria-hidden>↗</span>
            </a>
          </li>
          <li className="py-3 border-t border-rule-soft">
            <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" className="link inline-flex gap-2">
              LinkedIn <span className="arrow" aria-hidden>↗</span>
            </a>
          </li>
          <li className="py-3 border-y border-rule-soft text-ink-2">{LOCATION}</li>
        </ul>
      </div>
    </section>
  );
}
