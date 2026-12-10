// TTTFG-5925 (Luc and Daniel, 10 Dec 2026): the Tax enquiry's background save of step 1. A route, not a server action,
// so the form can send it with fetch(..., { keepalive: true }): the browser then finishes the request even when the
// visitor closes the tab the moment they press Next (a server action is cancelled with the page; proven 10 Dec).
import { NextResponse } from "next/server";
import { saveTaxEnquiryDraft } from "@/app/actions";
import type { TaxEnquiryDraftInput } from "@/app/lib/tax-enquiry";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

export async function POST(req: Request) {
    let body: Record<string, unknown>;
    try { body = await req.json(); } catch { return NextResponse.json({ saved: false }, { status: 400 }); }
    const input: TaxEnquiryDraftInput = {
        firstName: str(body.firstName, 60), surname: str(body.surname, 60), mobile: str(body.mobile, 10), email: str(body.email, 100),
        idNumber: str(body.idNumber, 13), taxNumber: str(body.taxNumber, 10),
        clientType: typeof body.clientType === "number" ? body.clientType : null,
        marketerSlug: /^[a-z0-9-]{1,40}$/.test(str(body.marketerSlug, 40)) ? str(body.marketerSlug, 40) : "",
        draftToken: str(body.draftToken, 200) || undefined,
    };
    return NextResponse.json(await saveTaxEnquiryDraft(input));
}
