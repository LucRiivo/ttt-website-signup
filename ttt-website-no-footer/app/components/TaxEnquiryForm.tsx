"use client";

// The Tax enquiry (TTTFG-5925, Daniel, 2 Dec 2026): five steps in place of the single-page Tax form. Ticking "I agree
// to TTT Financial Group's Terms & Conditions" is the client's signed Letter of Engagement, so there is no separate
// signing step afterwards. Only the Tax card opens this form; Insurance, Advisory and Accounting are unchanged.
import React, { useEffect, useRef, useState } from 'react';
import {
    User, Mail, Smartphone, IdCard, FileText, Coins, Briefcase, Building2, MessageSquare, ChevronLeft, ChevronRight,
    CheckCircle2, Tag, Info, Share2, Phone, Check, Send, Users, Download, CalendarClock,
} from 'lucide-react';
/** Daniel, 14 Dec 2026: "Download PDF" on the agreement card opens the Dec 2026 Terms and Conditions. */
const TERMS_PDF = '/terms/TTT-Tax-Services-Terms-and-Conditions-Dec-2026.pdf';
import LoeTermsContent from './LoeTermsContent';
import IndustryPicker from './IndustryPicker';
import TaxNumberHelp from './TaxNumberHelp';
import { getServiceBranding, TAX_ENQUIRY_NEXT_STEPS } from '@/app/lib/email-templates';

/** Phone and reply address for the thank-you screen, from the same branding as the emails (never typed in twice). */
const TAX_BRAND = getServiceBranding('tax');
import { getIndustries, getTaxLinkPeople, submitTaxEnquiry } from '../actions';
import { notifyOnboardingSubmitted, notifyTaxFormOpen } from '@/app/lib/embed-events';
import { duplicateText, type DuplicateKind } from '@/app/lib/duplicate-text';
import WhatsAppOptIn from './ui/WhatsAppOptIn';
import { check, CLIENT_TYPES, COMMON_INDUSTRIES, HELP_WITH, INCOME_NOT_SURE, INCOME_OTHER, INCOME_TYPES, SERVICES, type TaxEnquiryInput } from '@/app/lib/tax-enquiry';

const STEPS = ['Your details', 'Your income', 'Service', 'About you', 'Confirm'] as const;
const field = 'block w-full pl-10 pr-3 py-2.5 border rounded-lg focus:ring-2 focus:ring-[#0077BB] focus:border-[#0077BB] focus:outline-none transition-colors bg-slate-50 focus:bg-white text-slate-900 placeholder-slate-400 sm:text-sm shadow-sm';
const LETTERS = /[^A-Za-zÀ-ÖØ-öø-ÿ '’-]/g;
const ACCOUNT_NAME_CHARS = /[^A-Za-zÀ-ÖØ-öø-ÿ .&'’-]/g;

type Errors = Partial<Record<string, string>>;
/** The browser's token for its saved, unfinished Tax enquiry (TTTFG-5925). */
const DRAFT_KEY = 'ttt.taxEnquiry.draft';

const EMPTY: TaxEnquiryInput = {
    firstName: '', surname: '', mobile: '', email: '', idNumber: '', taxNumber: '', clientType: 0,
    incomeTypes: [], otherIncome: '', services: [], helpWith: null, industryId: '', otherIndustry: '', jobTitle: '', company: '',
    bankName: '', accountName: '', accountType: '', accountNumber: '', branchCode: '',
    // Daniel, 9 Dec 2026 (after the demo, option A): the Terms, email and WhatsApp ticks start ticked.
    // Daniel, 14 Dec 2026: marketingOptIn is the "Tax deadlines & tips" tick (T&Cs clause 11.3), ticked to start.
    notes: '', acceptedTerms: true, marketingOptIn: true, whatsappOptIn: true, referralCode: '', referralSource: '', marketerSlug: '',
};

export default function TaxEnquiryForm({ onBack }: { onBack?: () => void }) {
    const [step, setStep] = useState(0);
    const [d, setD] = useState<TaxEnquiryInput>(EMPTY);
    const [err, setErr] = useState<Errors>({});
    const [industries, setIndustries] = useState<{ id: string; name: string }[]>([]);
    const [otherBox, setOtherBox] = useState(false);
    const [marketer, setMarketer] = useState<{ slug: string; displayName: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState('');
    const [done, setDone] = useState(false);
    const [duplicate, setDuplicate] = useState<null | DuplicateKind>(null);
    const top = useRef<HTMLDivElement>(null);
    // TTTFG-5925 (Luc and Daniel, 10 Dec 2026): each section is saved in the background when the visitor moves on (step 1
    // since 10 Dec, every section since 11 Dec), so a drop-off still reaches Leads ("Not finished") and shows where it
    // stopped. The token of that lead stays in this browser, so the rest of the form, and a later visit, add to the same
    // lead. Storage can be blocked (a private window, the WordPress iframe in Safari): then
    // the server matches them by ID number instead.
    const draftToken = useRef<string | undefined>(undefined);
    const lastSaved = useRef('');
    const saving = useRef<Promise<void> | null>(null);
    // The ?marketer= slug as the URL has it, from the first moment: a visitor who fills in step 1 before the link lookup
    // answers still saves the lead with the link's person (the server checks the slug). Found 10 Dec 2026.
    const urlSlug = useRef('');
    useEffect(() => { const s = (new URLSearchParams(window.location.search).get('marketer') || '').trim().toLowerCase(); if (/^[a-z0-9-]{1,40}$/.test(s)) urlSlug.current = s; }, []);
    useEffect(() => { try { draftToken.current = localStorage.getItem(DRAFT_KEY) || undefined; } catch { /* storage blocked */ } }, []);
    const keepToken = (t: string | undefined) => {
        draftToken.current = t;
        try { if (t) localStorage.setItem(DRAFT_KEY, t); else localStorage.removeItem(DRAFT_KEY); } catch { /* storage blocked */ }
    };
    /** Saves waiting for the one before them to finish, in order (sent at once when the tab closes, see below). */
    const pending = useRef<Record<string, unknown>[]>([]);
    const post = (answers: Record<string, unknown>) =>
        // keepalive: the browser finishes the save even if the tab is closed straight after Next (10 Dec 2026).
        fetch('/api/tax-enquiry/draft', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...answers, draftToken: draftToken.current }) });
    /** TTTFG-5925 (Daniel, 11 Dec 2026): every Next saves the sections finished so far, with the number of the section
     *  just finished (1 to 4), so a lead that stops shows where it stopped. The server never lowers that number, so Back
     *  then Next is safe. Sent only when the answers changed since the last save. Never waits and never shows anything;
     *  saves run one after another, so a quick Back and Next cannot make two leads. */
    const saveSections = (lastStep: number) => {
        const answers: Record<string, unknown> = {
            firstName: d.firstName, surname: d.surname, mobile: d.mobile, email: d.email, idNumber: d.idNumber, taxNumber: d.taxNumber,
            clientType: d.clientType, marketerSlug: d.marketerSlug || urlSlug.current, lastStep,
            ...(lastStep >= 2 ? { incomeTypes: d.incomeTypes, otherIncome: d.otherIncome } : {}),
            ...(lastStep >= 3 ? { services: d.services, helpWith: d.helpWith } : {}),
            ...(lastStep >= 4 ? { industryId: d.industryId, otherIndustry: d.otherIndustry, jobTitle: d.jobTitle, company: d.company } : {}),
        };
        const key = JSON.stringify(answers);
        if (key === lastSaved.current) return;
        lastSaved.current = key;
        pending.current.push(answers);
        saving.current = (saving.current ?? Promise.resolve()).then(async () => {
            const at = pending.current.indexOf(answers);
            if (at < 0) return; // sent already when the tab closed
            pending.current.splice(at, 1);
            try {
                const res = await post(answers);
                const r: { saved: boolean; token?: string } = res.ok ? await res.json() : { saved: false };
                if (r.token) keepToken(r.token);
                if (!r.saved && lastSaved.current === key) lastSaved.current = ''; // tried again on the next Next
            } catch (e) { console.error('Background save failed (submit saves everything):', e); if (lastSaved.current === key) lastSaved.current = ''; }
        });
    };
    // A save still waiting for the one before it would be lost when the tab closes, so it goes at once. Only when the
    // lead is known (a token), so the two requests can never make two leads.
    useEffect(() => {
        const flush = () => {
            if (!pending.current.length || !draftToken.current) return;
            const all = pending.current; pending.current = [];
            for (const p of all) void post(p).catch(() => undefined);
        };
        window.addEventListener('pagehide', flush);
        return () => window.removeEventListener('pagehide', flush);
    }, []);

    useEffect(() => { getIndustries().then(setIndustries).catch(console.error); }, []);
    // The host page hides its welcome block while this form is open, and shows it again when the visitor goes back to
    // the service cards. Its listener can start after the form (LiteSpeed delays it), so it may ask; the form answers.
    useEffect(() => {
        notifyTaxFormOpen(true);
        const ask = (e: MessageEvent) => { if (e.source === window.parent && e.data?.type === 'TTT_TAX_FORM_QUERY') notifyTaxFormOpen(true); };
        window.addEventListener('message', ask);
        return () => { window.removeEventListener('message', ask); notifyTaxFormOpen(false); };
    }, []);
    // A referral link (?ref=&src=) and a business associate's magic link (?marketer=) work as on the old Tax form; a tax
    // consultant's ?marketer= link makes them the lead's tax consultant and owner (TTTFG-5925).
    useEffect(() => {
        const p = new URLSearchParams(window.location.search);
        const ref = p.get('ref');
        if (ref) { setD(x => ({ ...x, referralCode: ref, referralSource: p.get('src') || '' })); }
        const slug = (p.get('marketer') || '').trim().toLowerCase();
        if (!slug || !/^[a-z0-9-]{1,40}$/.test(slug)) return;
        let live = true;
        getTaxLinkPeople().then(list => { const m = list.find(a => a.slug === slug); if (live && m) { setMarketer(m); setD(x => ({ ...x, marketerSlug: m.slug })); } }).catch(console.error);
        return () => { live = false; };
    }, []);

    const set = <K extends keyof TaxEnquiryInput>(k: K, v: TaxEnquiryInput[K]) => { setD(x => ({ ...x, [k]: v })); setErr(e => ({ ...e, [k]: undefined })); };
    const show = (k: string, msg: string) => { setErr(e => ({ ...e, [k]: msg || undefined })); return !msg; };
    /** Digits only as they type. Spaces (a pasted "082 555 0142") go quietly; any other character is dropped and said
     *  why. The length limit applies after that, so a pasted number with spaces keeps all its digits. */
    const digits = (k: 'mobile' | 'idNumber' | 'taxNumber' | 'accountNumber' | 'branchCode', label: string, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const noSpaces = e.target.value.replace(/\s/g, '');
        const clean = noSpaces.replace(/\D/g, '').slice(0, max);
        setD(x => ({ ...x, [k]: clean }));
        setErr(x => ({ ...x, [k]: /\D/.test(noSpaces) ? `${label} can only contain digits.` : undefined }));
    };
    const letters = (k: 'firstName' | 'surname' | 'accountName', label: string) => (e: React.ChangeEvent<HTMLInputElement>) => {
        const clean = e.target.value.replace(k === 'accountName' ? ACCOUNT_NAME_CHARS : LETTERS, '').slice(0, 60);
        setD(x => ({ ...x, [k]: clean }));
        setErr(x => ({ ...x, [k]: clean !== e.target.value ? `${label} can only contain letters.` : undefined }));
    };

    const stepOk = (n: number): boolean => {
        if (n === 0) return [show('firstName', check.firstName(d.firstName)), show('surname', check.surname(d.surname)), show('mobile', check.mobile(d.mobile)),
            show('email', check.email(d.email)), show('idNumber', check.idNumber(d.idNumber)), show('taxNumber', check.taxNumber(d.taxNumber)),
            show('clientType', check.clientType(d.clientType))].every(Boolean);
        if (n === 1) return [show('incomeTypes', d.incomeTypes.length ? '' : 'Tick at least one type of income.'),
            show('otherIncome', d.incomeTypes.includes(INCOME_OTHER) ? check.otherText(d.otherIncome, 'what other income you receive') : '')].every(Boolean);
        if (n === 2) return [show('services', d.services.length ? '' : 'Choose at least one service.'), show('helpWith', d.helpWith != null ? '' : 'Choose what you would like help with.')].every(Boolean);
        if (n === 3) return [show('otherIndustry', d.industryId === 'other' ? check.otherText(d.otherIndustry, 'your industry') : ''),
            show('jobTitle', check.jobTitle(d.jobTitle)), show('company', check.company(d.company))].every(Boolean);
        return show('acceptedTerms', d.acceptedTerms ? '' : 'Tick this box to accept the Terms & Conditions.');
    };
    /** Next, Back and the step bar never move the page (Daniel, 2 Dec 2026). Only when the top of the form is out of
     *  sight (a phone, after Next at the bottom of a long step) does it come back into view. Inside the WordPress iframe
     *  the observer still sees the visitor's window, so this works there too. */
    const revealTop = () => {
        const el = top.current;
        if (!el || typeof IntersectionObserver === 'undefined') return;
        const io = new IntersectionObserver(([e]) => {
            io.disconnect();
            if (!e.isIntersecting || e.intersectionRect.top > e.boundingClientRect.top + 2) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        io.observe(el);
    };
    const go = (n: number) => { if (n > step) saveSections(Math.min(n, 4)); setStep(n); setFailed(''); revealTop(); };
    /** Submit keeps the page where it was too (Daniel, 7 Dec 2026): the thank-you or duplicate screen moves the page only
     *  when its top is out of sight. Runs after the screen has rendered, so the ref holds the new screen. */
    useEffect(() => { if (done || duplicate) revealTop(); }, [done, duplicate]); // eslint-disable-line react-hooks/exhaustive-deps
    /** After a failed Next or Submit: the first answer with a problem comes into view (on a phone the Next button is far
     *  below it) and takes the focus, so the visitor sees what to fix. */
    const showFirstProblem = () => setTimeout(() => {
        const bad = top.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]');
        if (!bad) return;
        bad.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        const input = bad.matches('input, textarea, select') ? bad : bad.closest('div')?.querySelector<HTMLElement>('input, textarea, select');
        input?.focus({ preventScroll: true });
    }, 60);
    const next = () => { if (stepOk(step)) go(step + 1); else showFirstProblem(); };
    /** The step bar: back to any step freely; forward checks each step on the way and stops at the first one with a
     *  problem, so a click on 5 lands on 5 only when 1 to 4 are complete (Daniel, 2 Dec 2026). */
    const jump = (n: number) => {
        if (n === step) return;
        if (n < step) { go(n); return; }
        for (let i = step; i < n; i++) if (!stepOk(i)) { if (i !== step) go(i); showFirstProblem(); return; }
        go(n);
    };

    const submit = async () => {
        if (!stepOk(4)) { showFirstProblem(); return; }
        setBusy(true); setFailed('');
        try {
            await saving.current; // the step 1 save finishes first, so submit completes that lead instead of making another
            const r = await submitTaxEnquiry({ ...d, marketerSlug: d.marketerSlug || urlSlug.current, userAgent: navigator.userAgent, draftToken: draftToken.current });
            if ('duplicate' in r && r.duplicate) { keepToken(undefined); setDuplicate(r.duplicate); return; }
            if (!r.success) { setFailed(r.error || 'Your enquiry was not sent. Please try again.'); return; }
            keepToken(undefined);
            setDone(true); notifyOnboardingSubmitted('tax');
        } catch (e) {
            console.error('Tax enquiry failed:', e);
            setFailed('Your enquiry was not sent. Please try again, or email info@ttt-tax.co.za.');
        } finally { setBusy(false); }
    };

    // Dataverse's industries when the site can read them, else the form's own copy (the server matches the name back).
    const industryNames = (industries.length ? industries.map(i => i.name) : [...COMMON_INDUSTRIES]).filter(n => !/^other$/i.test(n));
    const industryLabel = otherBox ? 'Other' : d.industryId === 'other' ? d.otherIndustry : industries.find(i => i.id === d.industryId)?.name ?? '';
    const pickIndustry = (name: string | null) => {
        setErr(e => ({ ...e, otherIndustry: undefined }));
        setOtherBox(name === 'Other');
        if (name === null || name === 'Other') { setD(x => ({ ...x, industryId: name ? 'other' : '', otherIndustry: '' })); return; }
        const hit = industries.find(i => i.name === name);
        setD(x => (hit ? { ...x, industryId: hit.id, otherIndustry: '' } : { ...x, industryId: 'other', otherIndustry: name }));
    };


    const toggleIncome = (v: number) => {
        let list = d.incomeTypes.includes(v) ? d.incomeTypes.filter(x => x !== v) : [...d.incomeTypes, v];
        // "Not sure" stands alone: ticking it clears the others, and ticking another clears it.
        if (v === INCOME_NOT_SURE && list.includes(v)) list = [v];
        else if (v !== INCOME_NOT_SURE) list = list.filter(x => x !== INCOME_NOT_SURE);
        set('incomeTypes', list);
    };

    if (duplicate) return <Duplicate kind={duplicate} email={d.email} onBack={() => setDuplicate(null)} topRef={top} />;
    if (done) return <ThankYou email={d.email} topRef={top} />;

    return (
        <div ref={top} className="tax-enquiry relative bg-white font-sans text-slate-900 max-w-3xl mx-auto px-1 sm:px-4 lg:px-8 py-2 sm:py-4 w-full scroll-mt-4">
            {/* globals.css draws a 3px-offset outline on every :focus-visible; on these boxes it sat outside the blue
                focus ring as a second border (Daniel, 2 Dec 2026). Tailwind's utilities sit in a layer and cannot
                override it, so this plain rule turns it off for the form's own fields only. */}
            <style>{`.tax-enquiry input:not([type=checkbox]):not([type=radio]):focus-visible,.tax-enquiry textarea:focus-visible,.tax-enquiry select:focus-visible{outline:none}`}</style>
            <Stepper step={step} onGo={jump} />
            <div className="relative bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="h-1 bg-slate-200"><div className="h-full bg-[#0077BB] transition-all duration-300" style={{ width: `${(step + 1) * 20}%` }} /></div>
                <div className="p-5 sm:px-7 sm:py-5 sm:min-h-[464px]">
                    <p className="text-xs font-bold tracking-wider uppercase text-slate-500"><span className="text-[#0077BB]">Step {step + 1}</span> of 5</p>

                    {step === 0 && <>
                        <Title icon={User}>Your details</Title>
                        <Lead>So we can reach you and look up your SARS profile before we call.</Lead>
                        <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4">
                            {/* Daniel, 9 Dec 2026 (Luc's demo): on a phone first name and surname stack like every other field. */}
                            <Field wide label="First name" required id="firstName" icon={User} error={err.firstName}>
                                <input id="firstName" {...bad(err.firstName)} className={cls(err.firstName)} value={d.firstName} maxLength={50} autoComplete="given-name" onChange={letters('firstName', 'First name')} />
                            </Field>
                            <Field wide label="Surname" required id="surname" icon={User} error={err.surname}>
                                <input id="surname" {...bad(err.surname)} className={cls(err.surname)} value={d.surname} maxLength={50} autoComplete="family-name" onChange={letters('surname', 'Surname')} />
                            </Field>
                            <Field wide label="Client type" required id="clientType" icon={Users} error={err.clientType}>
                                <select id="clientType" {...bad(err.clientType)} className={cls(err.clientType)} value={d.clientType ?? ''} onChange={e => set('clientType', e.target.value === '' ? null : Number(e.target.value))}>
                                    {CLIENT_TYPES.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                                </select>
                            </Field>
                            <Field wide label="Mobile number" required id="mobile" icon={Smartphone} error={err.mobile}>
                                <input id="mobile" {...bad(err.mobile)} className={cls(err.mobile)} value={d.mobile} inputMode="numeric" placeholder="0821234567" autoComplete="tel-national" onChange={digits('mobile', 'Mobile number', 10)} />
                            </Field>
                            <Field wide label="Email address" required id="email" icon={Mail} error={err.email}>
                                <input id="email" type="email" {...bad(err.email)} className={cls(err.email)} value={d.email} maxLength={100} placeholder="name@example.co.za" autoComplete="email" onChange={e => set('email', e.target.value)} />
                            </Field>
                            <Field wide label="SA ID number" required id="idNumber" icon={IdCard} error={err.idNumber}>
                                <input id="idNumber" {...bad(err.idNumber)} className={cls(err.idNumber)} value={d.idNumber} inputMode="numeric" onChange={digits('idNumber', 'ID number', 13)} />
                            </Field>
                            {/* Daniel, 9 Dec 2026 (demo feedback): required, with SARS's ways to find it under the field. */}
                            <Field wide label="SARS tax number" required id="taxNumber" icon={FileText} error={err.taxNumber}>
                                <input id="taxNumber" {...bad(err.taxNumber)} className={cls(err.taxNumber)} value={d.taxNumber} inputMode="numeric" placeholder="e.g. 0123456789" onChange={digits('taxNumber', 'Tax number', 10)} />
                                <TaxNumberHelp />
                            </Field>
                        </div>
                    </>}

                    {step === 1 && <>
                        <Title icon={Coins}>Your income</Title>
                        <Lead>What type of income do you receive? <Req /> <span className="text-slate-500 font-normal">Tick all that apply.</span></Lead>
                        <div role="group" aria-label="Type of income" className="grid grid-cols-2 gap-2">
                            {INCOME_TYPES.map(t => <Choice key={t.value} type="checkbox" name="income" checked={d.incomeTypes.includes(t.value)} onChange={() => toggleIncome(t.value)}>{t.label}</Choice>)}
                        </div>
                        {d.incomeTypes.includes(INCOME_OTHER) && <div className="mt-4">
                            <Field label="Please tell us what other income you receive" id="otherIncome" icon={MessageSquare} error={err.otherIncome}>
                                <input id="otherIncome" {...bad(err.otherIncome)} className={cls(err.otherIncome)} value={d.otherIncome} maxLength={60} placeholder="e.g. royalties, trust income" onChange={e => set('otherIncome', e.target.value)} />
                            </Field></div>}
                        <Err msg={err.incomeTypes} />
                    </>}

                    {step === 2 && <>
                        <Title icon={Briefcase}>Service required</Title>
                        <Lead>What service do you need? <Req /> <span className="text-slate-500 font-normal">Tick all that apply.</span></Lead>
                        <div role="group" aria-label="Service required" className="grid sm:grid-cols-2 gap-2">
                            {SERVICES.map(s => <Choice key={s} type="checkbox" name="service" checked={d.services.includes(s)} onChange={() => set('services', toggle(d.services, s))}>{s}</Choice>)}
                        </div>
                        <Err msg={err.services} />
                        <p className="text-[0.95rem] font-medium text-slate-800 mt-5 mb-2.5">What would you like help with? <Req /> <span className="text-slate-500 font-normal">Choose one.</span></p>
                        <div role="radiogroup" aria-label="What would you like help with" className="grid grid-cols-2 gap-2">
                            {HELP_WITH.map(h => <Choice key={h.value} type="radio" name="helpWith" checked={d.helpWith === h.value} onChange={() => set('helpWith', h.value)}>{h.label}</Choice>)}
                        </div>
                        <Err msg={err.helpWith} />
                    </>}

                    {step === 3 && <>
                        <Title icon={Briefcase}>About you</Title>
                        <Lead>A little background so your consultant is prepared before they call. <span className="text-slate-500">All optional.</span></Lead>
                        {/* Luc, 10 Dec 2026: one field per row (was three across), each the full width of the card (Daniel, 10 Dec). */}
                        <div>
                            <Field label="Job title" id="jobTitle" icon={User} error={err.jobTitle}>
                                <input id="jobTitle" {...bad(err.jobTitle)} className={cls(err.jobTitle)} value={d.jobTitle} maxLength={60} placeholder="e.g. Sales manager" onChange={e => set('jobTitle', e.target.value)} />
                            </Field>
                            <Field label="Company name" id="company" icon={Building2} error={err.company}>
                                <input id="company" {...bad(err.company)} className={cls(err.company)} value={d.company} maxLength={80} placeholder="e.g. Acme (Pty) Ltd" onChange={e => set('company', e.target.value)} />
                            </Field>
                            <Field label="Industry" id="industry" icon={Building2}>
                                <IndustryPicker id="industry" className={cls()} options={industryNames} value={industryLabel} onPick={pickIndustry} />
                            </Field>
                            {otherBox && <Field label="Your industry" id="otherIndustry" icon={MessageSquare} error={err.otherIndustry}>
                                <input id="otherIndustry" {...bad(err.otherIndustry)} className={cls(err.otherIndustry)} value={d.otherIndustry} maxLength={60} placeholder="Type your industry" onChange={e => set('otherIndustry', e.target.value)} />
                            </Field>}
                        </div>
                        {/* Daniel, 9 Dec 2026 (demo feedback): no bank details on the enquiry (was 3 Dec 2026). */}
                    </>}

                    {step === 4 && <>
                        <Title icon={MessageSquare}>Additional information</Title>
                        <div className="grid grid-cols-2 gap-x-3 sm:gap-x-4 mt-4">
                        <Field wide label="Referral code" optional="(optional)" id="referralCode" icon={Tag}>
                            <input id="referralCode" className={cls()} value={d.referralCode} maxLength={40} placeholder="Enter your referral code" onChange={e => set('referralCode', e.target.value)} />
                        </Field>
                        {marketer && <Field wide label="Your TTT Business Associate" id="marketer" icon={User}>
                            <input id="marketer" className={`${cls()} bg-slate-100 text-slate-700 cursor-not-allowed`} value={marketer.displayName} readOnly aria-readonly="true" tabIndex={-1} />
                        </Field>}
                        <div className="mb-3.5 col-span-2 sm:col-span-1 min-w-0">
                            <label htmlFor="notes" className="flex justify-between gap-2 text-sm font-medium text-slate-700 mb-1.5"><span>Anything else we should know? <span className="text-slate-500 font-normal">(optional)</span></span><span className="text-xs text-slate-500 font-normal">{d.notes.length}/500</span></label>
                            <textarea id="notes" rows={1} maxLength={500} value={d.notes} onChange={e => set('notes', e.target.value)} placeholder="e.g. a SARS issue or a deadline"
                                className="block w-full px-3 py-2.5 border border-slate-300 rounded-lg focus:ring-2 focus:ring-[#0077BB] focus:border-[#0077BB] focus:outline-none bg-slate-50 focus:bg-white text-slate-900 placeholder-slate-400 sm:text-sm shadow-sm resize-y min-h-[46px]" />
                        </div>
                        </div>
                        {/* Daniel, 9 Dec 2026 (after the demo, option A): "I agree to TTT Tax Services' Terms and Conditions",
                            ticked to start; the link opens the full Letter of Engagement here as a drop-down, with the email and
                            WhatsApp choices (also ticked to start) at its bottom. Was a pop-up with the two ticks below. */}
                        {/* Daniel, 14 Dec 2026: "Your agreement" card. The full text (Letter of Engagement + Dec 2026 Standard T&Cs)
                            in a grey scroll box, Download PDF opens the Dec 2026 PDF, the acceptance tick sits under the box (ticked to
                            start). The WhatsApp choice stays at the end of the text, inside the scroll (Daniel, 9 Dec 2026). */}
                        <div className={`border rounded-xl mb-1 bg-white p-3.5 ${err.acceptedTerms ? 'border-red-400' : 'border-slate-200'}`}>
                            <div className="flex items-center justify-between gap-3 mb-2">
                                <h4 className="font-semibold text-slate-800">Your agreement</h4>
                                <a href={TERMS_PDF} target="_blank" rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 text-sm font-medium text-[#0077BB] hover:underline underline-offset-2">
                                    <Download size={16} aria-hidden="true" />Download PDF</a>
                            </div>
                            <div className="max-h-28 overflow-y-auto overscroll-contain p-4 bg-slate-50 border border-slate-200 rounded-lg" tabIndex={0} aria-label="Terms and Conditions">
                                <LoeTermsContent termsOnly />
                                <div className="mt-5 pt-4 border-t border-slate-200 space-y-2.5">
                                    <WhatsAppOptIn className="!p-0 !border-0 !bg-transparent" label="Communications about my tax journey" checked={d.whatsappOptIn} onChange={v => set('whatsappOptIn', v)} />
                                </div>
                            </div>
                            <label htmlFor="terms" className="flex gap-3 items-start text-sm text-slate-700 mt-2.5 cursor-pointer">
                                <input id="terms" type="checkbox" className="w-[18px] h-[18px] mt-0.5 flex-none accent-[#0077BB]" checked={d.acceptedTerms} onChange={e => set('acceptedTerms', e.target.checked)} />
                                <span>I have read and accept the Letter of Engagement and Terms and Conditions. <Req /></span>
                            </label>
                        </div>
                        <Err msg={err.acceptedTerms} />
                        {/* Daniel, 14 Dec 2026: tax updates (T&Cs clause 11.3), ticked to start; saved to the lead's riivo_emailoptin. */}
                        <div className="border border-slate-200 rounded-xl mt-3 bg-white p-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                            <div className="flex-1 min-w-0">
                                <h4 className="font-semibold text-slate-800 flex items-center gap-2"><CalendarClock size={18} className="text-[#0077BB]" aria-hidden="true" />Tax deadlines &amp; tips</h4>
                                <p className="text-sm text-slate-600 mt-0.5">We&rsquo;ll remind you of filing and provisional tax dates so you never pay a penalty.</p>
                            </div>
                            <label htmlFor="taxUpdates" className="flex gap-2.5 items-center text-sm text-slate-700 cursor-pointer sm:flex-none">
                                <input id="taxUpdates" type="checkbox" className="w-[18px] h-[18px] flex-none accent-[#0077BB]" checked={d.marketingOptIn} onChange={e => set('marketingOptIn', e.target.checked)} />
                                <span>Keep me updated (untick to opt out)</span>
                            </label>
                        </div>
                        {failed && <div role="alert" className="mt-4 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">{failed}</div>}
                    </>}
                </div>

                <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
                    {step > 0 || onBack
                        ? <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => (step > 0 ? go(step - 1) : onBack?.())}
                            className="px-4 py-2.5 text-slate-600 font-medium hover:text-slate-900 transition-colors flex items-center gap-2 min-h-[44px]"><ChevronLeft size={18} />Back</button>
                        : <span />}
                    {step < 4
                        ? <button type="button" onMouseDown={e => e.preventDefault()} onClick={next}
                            className="px-6 py-2.5 bg-[#0077BB] hover:bg-[#0066a1] text-white font-semibold rounded-lg shadow-lg shadow-blue-900/20 transition-all flex items-center gap-2 min-h-[44px]">Next<ChevronRight size={18} /></button>
                        : <button type="button" onMouseDown={e => e.preventDefault()} onClick={() => void submit()} disabled={busy}
                            className="px-6 py-2.5 bg-[#E8872E] hover:bg-[#d4771f] disabled:opacity-70 text-white font-semibold rounded-full shadow-lg shadow-orange-900/20 transition-all flex items-center gap-2 min-h-[44px]">
                            <Send size={17} />{busy ? 'Submitting...' : 'Submit enquiry'}</button>}
                </div>
            </div>
        </div>
    );
}

// ---- Pieces ------------------------------------------------------------------------------------------------------------
const cls = (error?: string) => `${field} ${error ? 'border-red-400' : 'border-slate-300'}`;
/** The error state for screen readers and for showFirstProblem. */
const bad = (error?: string) => (error ? { 'aria-invalid': true as const } : {});
const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);
const Req = () => <span className="text-red-500">*</span>;
const Lead = ({ children }: { children: React.ReactNode }) => <p className="text-slate-600 text-[0.92rem] mb-4">{children}</p>;
const Err = ({ msg }: { msg?: string }) => (msg ? <p role="alert" className="text-xs text-red-500 mt-1.5">{msg}</p> : null);
function Title({ icon: Icon, children }: { icon: React.ComponentType<{ size?: number; className?: string }>; children: React.ReactNode }) {
    return <h3 className="text-[1.4rem] font-bold text-slate-800 mt-1.5 mb-1 flex items-center gap-2.5"><Icon size={26} className="text-[#0077BB]" />{children}</h3>;
}
/** `wide`: the full row on a phone, half on a tablet or laptop. Without it the field is half on both. */
function Field({ label, id, icon: Icon, required, optional, error, wide, sm, children }: { label: string; id: string; icon: React.ComponentType<{ size?: number }>; required?: boolean; optional?: string; error?: string; wide?: boolean; sm?: string; children: React.ReactNode }) {
    return (
        <div className={`mb-3.5 min-w-0 ${sm ? `col-span-2 ${sm}` : wide ? 'col-span-2 sm:col-span-1' : ''}`}>
            <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1.5">{label} {required && <Req />}{optional && <span className="text-slate-500 font-normal"> {optional}</span>}</label>
            <div className="relative">
                <div className="absolute top-3 left-3 pointer-events-none text-slate-400"><Icon size={18} /></div>
                {children}
            </div>
            <Err msg={error} />
        </div>
    );
}
// Ticked keeps the same weight (Daniel, 3 Dec 2026): bold made "Tax registration or SARS administration" wrap.
function Choice({ type, name, checked, onChange, children }: { type: 'checkbox' | 'radio'; name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
    return (
        <label className={`flex gap-2.5 sm:gap-3 items-center px-3 sm:px-3.5 py-2.5 sm:py-3 border rounded-xl cursor-pointer text-[0.88rem] sm:text-[0.92rem] leading-snug transition-colors ${checked ? 'border-[#0077BB] bg-blue-50 text-[#0077BB]' : 'border-slate-200 text-slate-700 hover:border-[#0077BB] hover:bg-blue-50'}`}>
            <input type={type} name={name} checked={checked} onChange={onChange} className="w-[18px] h-[18px] accent-[#0077BB] flex-none" />{children}
        </label>
    );
}
function Stepper({ step, onGo }: { step: number; onGo: (n: number) => void }) {
    return (
        // On a phone only the current step is named, so the five dots fit without scrolling sideways.
        <nav aria-label="Steps" className="flex mb-5">
            {STEPS.map((s, i) => {
                const doneStep = i < step, on = i === step;
                return (
                    <button key={s} type="button" onClick={() => onGo(i)} aria-current={on ? 'step' : undefined}
                        aria-label={`Step ${i + 1}: ${s}`}
                        className={`relative flex-1 min-w-0 sm:min-w-[76px] grid justify-items-center gap-1.5 px-1 text-[0.78rem] ${on ? 'text-[#0077BB] font-bold cursor-default' : 'text-slate-600 cursor-pointer hover:text-[#0077BB]'}`}>
                        {i > 0 && <span aria-hidden="true" className={`absolute top-[15px] right-1/2 w-full h-0.5 ${i <= step ? 'bg-[#0077BB]' : 'bg-slate-200'}`} />}
                        <span className={`relative z-10 w-8 h-8 rounded-full grid place-items-center font-bold text-[0.85rem] border-2 ${doneStep ? 'bg-[#0077BB] border-[#0077BB] text-white' : on ? 'bg-white border-[#0077BB] text-[#0077BB] ring-4 ring-blue-100' : 'bg-white border-slate-300 text-slate-500'}`}>
                            {doneStep ? <Check size={16} strokeWidth={3} /> : i + 1}</span>
                        <span className={`${on ? 'block' : 'hidden sm:block'} whitespace-nowrap`}>{s}</span>
                    </button>
                );
            })}
        </nav>
    );
}

function ThankYou({ email, topRef }: { email: string; topRef: React.RefObject<HTMLDivElement | null> }) {
    return (
        <div ref={topRef} className="flex-grow bg-white flex items-center justify-center p-4 py-12 scroll-mt-4">
            <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8 text-center">
                <div className="w-[72px] h-[72px] bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4"><CheckCircle2 size={38} className="text-green-600" /></div>
                <h2 className="text-2xl font-bold text-slate-800 mb-2">Thank you for submitting your application</h2>
                <p className="text-slate-600 text-sm mb-5">We&rsquo;ve emailed a copy of the Terms &amp; Conditions you accepted to <span className="font-medium text-slate-700">{email}</span>.</p>
                <div className="text-left p-4 bg-blue-50 border border-blue-100 rounded-xl text-sm text-slate-700">
                    <b className="text-slate-800">What happens next?</b>
                    <ol className="list-decimal pl-5 mt-2 space-y-1">
                        {TAX_ENQUIRY_NEXT_STEPS.map(s => <li key={s}>{s}</li>)}
                    </ol>
                </div>
                <p className="text-slate-500 text-xs mt-4">Didn&rsquo;t receive an email? Phone us on <a href={`tel:${TAX_BRAND.phone.replace(/\s/g, '')}`} className="font-medium text-slate-700 hover:text-[#0077BB]">{TAX_BRAND.phone}</a> or email <a href={`mailto:${TAX_BRAND.replyEmail}`} className="font-medium text-[#0077BB] hover:underline">{TAX_BRAND.replyEmail}</a></p>
                <a href="https://ttt-tax.co.za" target="_top" className="block w-full mt-6 py-3 px-4 text-slate-600 hover:text-slate-900 font-medium border border-slate-200 rounded-lg hover:bg-slate-50">Go to Homepage</a>
            </div>
        </div>
    );
}

function Duplicate({ kind, email, onBack, topRef }: { kind: DuplicateKind; email: string; onBack: () => void; topRef: React.RefObject<HTMLDivElement | null> }) {
    const own = kind === 'own-code';
    const text = duplicateText(kind, email, 'tax');
    return (
        <div ref={topRef} className="flex-grow bg-white flex items-center justify-center p-4 py-16">
            <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl p-8 text-center">
                <div className={`w-20 h-20 ${own ? 'bg-amber-100' : 'bg-blue-100'} rounded-full flex items-center justify-center mx-auto mb-6`}>
                    {own ? <Share2 size={36} className="text-amber-600" /> : <Info size={36} className="text-[#0077BB]" />}</div>
                <h2 className="text-2xl font-bold text-slate-800 mb-3">{text.title}</h2>
                <p className="text-slate-600 mb-2 leading-relaxed">{text.body}</p>
                <div className="mt-6 mb-8 p-5 bg-slate-50 border border-slate-200 rounded-xl text-left space-y-2">
                    <a href="https://wa.me/27764446801" target="_blank" rel="noreferrer" className="flex items-center gap-3 text-slate-700 hover:text-[#0077BB]"><Phone size={18} className="text-[#25D366]" /><span className="font-medium">WhatsApp +27 76 444 6801</span></a>
                    <a href="mailto:info@ttt-tax.co.za" className="flex items-center gap-3 text-slate-700 hover:text-[#0077BB]"><Mail size={18} className="text-[#0077BB]" /><span className="font-medium">info@ttt-tax.co.za</span></a>
                </div>
                <button onClick={onBack} className="w-full py-3 px-4 text-slate-600 hover:text-slate-900 font-medium border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center justify-center gap-2"><ChevronLeft size={16} />Back to form</button>
            </div>
        </div>
    );
}
