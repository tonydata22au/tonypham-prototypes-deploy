'use client';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { trapTab } from '@/lib/focus-trap';

export function AboutPanel({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => opener?.focus?.();
  }, []);
  return (
    <div ref={box} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="about-title" className="atlas-about"
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } trapTab(e, box.current); }}>
      <div className="flex items-start justify-between gap-3">
        <h2 id="about-title" className="m-0 text-lg">About Analysis Atlas</h2>
        <button type="button" className="atlas-btn" onClick={onClose} aria-label="Close"><X size={18} aria-hidden="true" /></button>
      </div>
      <p>Pick an answer at each step and the map narrows down to a way to analyse your data. Or press Ctrl+K (⌘K on a Mac) and describe what you want to find out.</p>
      <p>Prefer to start from a business problem, such as a sales drop or an A/B test? Switch to “By business problem”, pick one, and you get a plan of techniques in order. Your file stays in this tab: it is never uploaded.</p>
      <p>Each method has a sandbox with sliders, so you can see how it behaves before you use it. Some sandboxes run the real calculation. The rest say they are illustrative.</p>
      <p>Explanation layout inspired by Untools.</p>
      <p className="m-0 font-semibold">Built by Tony Pham</p>
    </div>
  );
}
