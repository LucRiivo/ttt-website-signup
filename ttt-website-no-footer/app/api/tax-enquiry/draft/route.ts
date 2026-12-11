// TTTFG-5925 (Luc and Daniel, 10 Dec 2026): the Tax enquiry's background save. A route, not a server action, so the
// form can send it with fetch(..., { keepalive: true }): the browser then finishes the request even when the visitor
// closes the tab the moment they press Next (a server action is cancelled with the page; proven 10 Dec).
// 11 Dec 2026: every Next sends it (sections 1 to 4), with the section just finished and the answers so far.
import { NextResponse } from "next/server";
import { saveTaxEnquiryDraft } from "@/app/actions";
import type { TaxEnquiryDraftInput } from "@/app/lib/tax-enquiry";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
const nums = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((n): n is number => typeof n === "number").slice(0, max) : []);
const strs = (v: unknown, max: number, len: number) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string").slice(0, max).map(s => s.slice(0, len)) : []);

export async function POST(req: Request) {
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return NextResponse.json({ saved: false }, { status: 400 }); }
    const input: TaxEnquiryDraftInput = {
        firstName: str(body.firstName, 60), surname: str(body.surname, 60), mobile: str(body.mobile, 10), email: str(body.email, 100),
        idNumber: str(body.idNumber, 13), taxNumber: str(body.taxNumber, 10),
        clientType: typeof body.clientType === "number" ? body.clientType : null,
        marketerSlug: /^[a-z0-9-]{1,40}$/.test(str(body.marketerSlug, 40)) ? str(body.marketerSlug, 40) : "",
        draftToken: str(body.draftToken, 200) || undefined,
        lastStep: typeof body.lastStep === "number" ? body.lastStep : 1,
        incomeTypes: nums(body.incomeTypes, 20), otherIncome: str(body.otherIncome, 200),
        services: strs(body.services, 10, 100), helpWith: typeof body.helpWith === "number" ? body.helpWith : null,
        industryId: str(body.industryId, 40), otherIndustry: str(body.otherIndustry, 100),
        jobTitle: str(body.jobTitle, 100), company: str(body.company, 100),
    };
    return NextResponse.json(await saveTaxEnquiryDraft(input));
}
