"use client";

// Daniel, 9 Dec 2026 (website demo feedback): under the Tax enquiry's tax number, "I can't find my tax number?" opens a
// card with SARS's own ways to get it (SMS and USSD). Opens on hover and on click (or Enter); Esc, a click elsewhere or
// leaving it closes a hover-opened card. Drawn in one layer over the page (portal, fixed) and kept inside the window, so
// no container cuts it off.
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Info, MessageSquare, PhoneCall } from 'lucide-react';

const WIDTH = 340;

export default function TaxNumberHelp() {
    const btn = useRef<HTMLButtonElement>(null);
    const card = useRef<HTMLDivElement>(null);
    const [open, setOpen] = useState<null | 'hover' | 'click'>(null);
    const [pos, setPos] = useState<{ top: number; left: number; arrow: number; above: boolean } | null>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

    const place = useCallback(() => {
        const b = btn.current?.getBoundingClientRect();
        if (!b) return;
        const w = Math.min(WIDTH, window.innerWidth - 16);
        const left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8));
        const h = card.current?.offsetHeight ?? 280;
        const below = b.bottom + 10;
        // Below the link; above it when there is no room below (the pointer then sits on the card's bottom edge).
        const above = below + h > window.innerHeight - 8 && b.top - h - 10 > 8;
        setPos({ top: above ? b.top - h - 10 : below, left, above, arrow: Math.max(14, Math.min(b.left + 18 - left, w - 22)) });
    }, []);

    // Placed once the card is on screen (its height is known), and again on resize or scroll.
    useLayoutEffect(() => { if (!open) return; const id = requestAnimationFrame(place); return () => cancelAnimationFrame(id); }, [open, place]);
    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (!btn.current?.contains(e.target as Node) && !card.current?.contains(e.target as Node)) setOpen(null); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); btn.current?.focus(); } };
        window.addEventListener('mousedown', away); window.addEventListener('keydown', key);
        window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
        return () => { window.removeEventListener('mousedown', away); window.removeEventListener('keydown', key); window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
    }, [open, place]);

    const enter = () => { if (closeTimer.current) clearTimeout(closeTimer.current); setOpen(o => o ?? 'hover'); };
    const leave = () => { closeTimer.current = setTimeout(() => setOpen(o => (o === 'hover' ? null : o)), 200); };

    return (
        <>
            <button ref={btn} type="button" aria-expanded={!!open} aria-controls="tax-number-help"
                onMouseEnter={enter} onMouseLeave={leave} onClick={() => setOpen(o => (o === 'click' ? null : 'click'))}
                className="mt-1.5 inline-flex items-center gap-1 text-[0.8rem] font-medium text-[#0077BB] hover:underline underline-offset-2">
                <Info size={14} aria-hidden="true" />I can&rsquo;t find my tax number?
            </button>
            {open && typeof document !== 'undefined' && createPortal(
                <div ref={card} id="tax-number-help" role="dialog" aria-label="Don't know your tax number?" onMouseEnter={enter} onMouseLeave={leave}
                    style={{ position: 'fixed', top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: Math.min(WIDTH, typeof window !== 'undefined' ? window.innerWidth - 16 : WIDTH), zIndex: 1000 }}
                    className="bg-white rounded-xl shadow-2xl border border-slate-200 border-t-4 border-t-[#0077BB] p-4 text-left text-sm text-slate-700">
                    <span aria-hidden="true" style={{ position: 'absolute', ...(pos?.above ? { bottom: -8 } : { top: -9 }), left: pos?.arrow ?? 18 }}
                        className={`w-4 h-4 rotate-45 -z-10 ${pos?.above ? 'bg-white border-r border-b border-slate-200' : 'bg-[#0077BB]'}`} />
                    <p className="flex items-center gap-2 text-[#0077BB] font-bold text-base mb-1"><Info size={18} aria-hidden="true" />Don&rsquo;t know your tax number?</p>
                    <p className="mb-3">Get it straight away from SARS on your phone:</p>
                    <div className="flex gap-2.5 mb-3">
                        <MessageSquare size={18} className="flex-none mt-0.5 text-slate-500" aria-hidden="true" />
                        <div><p className="font-semibold text-slate-800">SMS</p>
                            <p>Send an SMS to <b>47277</b> with:<br />TRN [space] your ID or passport number</p>
                            <p className="text-slate-500 text-xs mt-0.5">Example: TRN 9501015123084</p></div>
                    </div>
                    <div className="flex gap-2.5 mb-3">
                        <PhoneCall size={18} className="flex-none mt-0.5 text-slate-500" aria-hidden="true" />
                        <div><p className="font-semibold text-slate-800">USSD</p>
                            <p>Dial <b>*134*7277#</b> on your phone, choose the service and enter your ID or passport number. Your tax number shows on the screen.</p></div>
                    </div>
                    <p className="text-xs text-slate-500 border-t border-slate-100 pt-2">Your mobile number must be linked to your SARS profile.</p>
                </div>, document.body)}
        </>
    );
}
