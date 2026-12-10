/**
 * Editorial section opener: a hairline that draws, a serif title and an optional standfirst.
 * Server component; the line is revealed by RevealObserver.
 */
export default function SectionTitle({
  title,
  standfirst,
  id,
  tone = 'paper',
  as: H = 'h2',
}: {
  title: React.ReactNode;
  standfirst?: React.ReactNode;
  id?: string;
  tone?: 'paper' | 'plate';
  as?: 'h2' | 'h3';
}) {
  return (
    <div className="grid-12 gap-y-4 mb-12 md:mb-16">
      <div
        aria-hidden
        data-reveal="rule"
        className={`col-span-12 h-px ${tone === 'plate' ? 'bg-plate-rule' : 'bg-ink/70'}`}
      />
      <H id={id} className="col-span-12 md:col-span-6 t-h2 pt-2" data-reveal="rise">
        {title}
      </H>
      {standfirst && (
        <p
          className={`col-span-12 md:col-span-5 md:col-start-8 t-body pt-3 ${tone === 'plate' ? 'text-plate-ink-2' : 'text-ink-2'}`}
          data-reveal="rise"
          style={{ ['--d' as string]: '80ms' }}
        >
          {standfirst}
        </p>
      )}
    </div>
  );
}
