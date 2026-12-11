'use client';
/**
 * A link to the résumé PDF that opens it in a preview dialog. Without JavaScript, or with a modifier key or a middle
 * click, it is an ordinary link to the PDF. The dialog's code loads on first use (and is fetched early when the
 * pointer or focus reaches the link).
 */
import dynamic from 'next/dynamic';
import { type AnchorHTMLAttributes, type MouseEvent, useRef, useState, useTransition } from 'react';
import { RESUME_PDF } from '@/data/site';

const load = () => import('./ResumeDialog');
const ResumeDialog = dynamic(load, { ssr: false });

export default function ResumeLink({ children, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const trigger = useRef<HTMLAnchorElement>(null);
  const show = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    startTransition(() => setOpen(true));
  };
  return (
    <>
      <a
        {...rest}
        ref={trigger}
        href={RESUME_PDF}
        aria-haspopup="dialog"
        onClick={show}
        onPointerEnter={() => void load()}
        onFocus={() => void load()}
      >
        {children}
      </a>
      {open && <ResumeDialog onClose={() => setOpen(false)} trigger={trigger} />}
    </>
  );
}
