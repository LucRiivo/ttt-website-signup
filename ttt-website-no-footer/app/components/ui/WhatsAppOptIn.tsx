"use client";

// Daniel, 9 Dec 2026: the WhatsApp opt-in tick on every signup form. Saved on the lead as riivo_whatsappoptin and
// copied to the contact (riivo_whatsappoptinout) on conversion: the CRM's WhatsApp messages (the welcome when the
// lead becomes a client) and Tina both read it. Unticked by default: WhatsApp needs the person's own consent.
/** `label`: the Tax enquiry calls it "Communications about my tax journey" (Daniel, 9 Dec 2026); the other forms keep the default. */
export default function WhatsAppOptIn({ checked, onChange, className = '', label = 'Send me updates about my application on WhatsApp.' }: { checked: boolean; onChange: (v: boolean) => void; className?: string; label?: string }) {
    return (
        <label htmlFor="whatsappOptIn" className={`flex gap-3 items-start text-sm text-slate-700 p-3.5 border border-slate-200 rounded-xl cursor-pointer bg-white ${className}`}>
            <input id="whatsappOptIn" type="checkbox" className="w-[18px] h-[18px] mt-0.5 flex-none accent-[#0077BB]" checked={checked} onChange={e => onChange(e.target.checked)} />
            <span>{label} <span className="text-slate-500">(Optional. You can opt out anytime.)</span></span>
        </label>
    );
}
