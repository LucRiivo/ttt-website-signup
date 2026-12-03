"use client";

// TTTFG-5925 (Daniel, 2 Dec 2026): the Tax enquiry's industry is a searchable list instead of a plain dropdown. Type to
// narrow it, or click the search icon for the whole list, as the CRM's lookup does; pick with the mouse or the arrow keys
// and Enter. "Other" is always last and opens a box to type in. The names are the CRM's own industries.
import React, { useMemo, useRef, useState } from 'react';
import { Search } from 'lucide-react';

// Also the bank name search (Daniel, 3 Dec 2026): `noun` and `one` change the words, nothing else.
export default function IndustryPicker({ id, className, options, value, onPick, noun = 'industries', one = 'industry' }: {
    id: string;
    className: string;
    /** Industry names, without "Other" (it is added last). */
    options: readonly string[];
    /** The name shown when the list is closed: the picked industry, "Other", or empty. */
    value: string;
    /** A name from the list, "Other", or null when the box is cleared. */
    onPick: (name: string | null) => void;
    noun?: string;
    one?: string;
}) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [active, setActive] = useState(0);
    const list = useRef<HTMLUListElement>(null);
    const box = useRef<HTMLInputElement>(null);

    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        const hits = q ? options.filter(o => o.toLowerCase().includes(q)) : [...options];
        return [...hits, 'Other'];
    }, [options, query]);

    const pick = (name: string) => { onPick(name); setOpen(false); setQuery(''); };
    const move = (by: number) => {
        const n = (active + by + shown.length) % shown.length;
        setActive(n);
        list.current?.children[n]?.scrollIntoView({ block: 'nearest' });
    };

    return (
        <>
            <input ref={box} id={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} aria-autocomplete="list"
                aria-activedescendant={open ? `${id}-opt-${active}` : undefined} autoComplete="off"
                className={`${className} pr-11`} placeholder={`Search ${noun}`}
                value={open ? query : value}
                onBlur={() => { setOpen(false); setQuery(''); }}
                onChange={e => { setQuery(e.target.value); setActive(0); setOpen(true); if (!e.target.value && value) onPick(null); }}
                onKeyDown={e => {
                    if (e.key === 'ArrowDown') { e.preventDefault(); if (!open) setOpen(true); else move(1); }
                    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
                    else if (e.key === 'Enter' && open) { e.preventDefault(); pick(shown[active]); }
                    else if (e.key === 'Escape') { setOpen(false); setQuery(''); }
                }} />
            {/* Like the CRM lookup: the search icon opens the whole list. */}
            <button type="button" aria-label={`Show all ${noun}`} aria-controls={`${id}-list`} aria-expanded={open}
                onMouseDown={e => { e.preventDefault(); if (open) { setOpen(false); setQuery(''); } else { setOpen(true); setQuery(''); setActive(0); box.current?.focus(); } }}
                className={`absolute right-1 top-1 w-9 h-9 grid place-items-center rounded-md ${open ? 'text-[#0077BB] bg-blue-50' : 'text-slate-500 hover:text-[#0077BB] hover:bg-blue-50'}`}>
                <Search size={18} />
            </button>
            {open && (
                <ul ref={list} id={`${id}-list`} role="listbox" aria-label={noun}
                    className="absolute z-30 left-0 right-0 mt-1 max-h-56 overflow-y-auto overscroll-contain bg-white border border-slate-200 rounded-lg shadow-lg py-1 text-sm">
                    {shown.map((o, i) => (
                        <li key={o} id={`${id}-opt-${i}`} role="option" aria-selected={i === active}
                            onMouseDown={e => { e.preventDefault(); pick(o); }} onMouseEnter={() => setActive(i)}
                            className={`px-3 py-2 cursor-pointer ${i === active ? 'bg-blue-50 text-[#0077BB]' : 'text-slate-700'} ${o === 'Other' ? 'border-t border-slate-100' : ''} ${o === value ? 'font-semibold' : ''}`}>
                            {o}
                        </li>
                    ))}
                    {shown.length === 1 && <li className="px-3 py-2 text-slate-500 text-xs" aria-hidden="true">No match. Choose Other to type your {one}.</li>}
                </ul>
            )}
        </>
    );
}
