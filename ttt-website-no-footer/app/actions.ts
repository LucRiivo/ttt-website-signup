"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { createRecord, updateRecord, getRecords, uploadFileColumn } from "./lib/dynamics";
import {
    sendTeamNotificationEmail,
    sendClientThankYouEmail,
    sendSignedLoeEmails,
    sendContactFormTeamEmail,
} from "./lib/email";
import { notifyBotLoeSigned } from "./lib/loe-activation-webhook";
import { leadIdFromDraftToken, mintDraftToken, mintLoeToken, verifyLoeToken } from "./lib/loe-token";
import {
    buildReferenceId,
    buildSignedLoePdf,
    loadLoeSourceBytes,
    type SignatureMetadata,
} from "./lib/loe-pdf";
import { LOE_DOCUMENT_VERSION } from "./components/LoeTermsContent";
import type { DuplicateKind } from "./lib/duplicate-text";
import { birthDateFromSaId, draftLastStep, draftProblem, firstProblem, type TaxEnquiryDraftInput, HELP_WITH, WEBSITE_LAST_STEP, INCOME_OTHER, INCOME_TYPES, sourceCodesFor, type TaxEnquiryInput } from "./lib/tax-enquiry";

export async function getIndustries() {
    try {
        if (!process.env.DYNAMICS_CLIENT_ID) {
            return [];
        }
        const res = await getRecords('riivo_industries', "?$select=riivo_industry,riivo_industryid&$filter=statecode eq 0");
        if (res.success && res.value) {
            return res.value.map((ind: any) => ({
                id: ind.riivo_industryid,
                name: ind.riivo_industry
            })).sort((a: any, b: any) => a.name.localeCompare(b.name));
        }
        return [];
    } catch (error) {
        console.error("Failed to fetch industries:", error);
        return [];
    }
}

export async function getBrandAssociates(): Promise<{ slug: string; displayName: string }[]> {
    try {
        if (!process.env.DYNAMICS_CLIENT_ID) {
            return [];
        }
        const res = await getRecords(
            'systemusers',
            "?$select=firstname&$filter=contains(jobtitle,'Brand Associate') and isdisabled eq false"
        );
        if (!res.success || !res.value) return [];
        const seen = new Set<string>();
        const list: { slug: string; displayName: string }[] = [];
        for (const u of res.value) {
            const firstName = typeof u.firstname === 'string' ? u.firstname.trim() : '';
            if (!firstName) continue;
            const slug = firstName.toLowerCase();
            if (seen.has(slug)) continue;
            seen.add(slug);
            list.push({ slug, displayName: firstName });
        }
        return list.sort((a, b) => a.displayName.localeCompare(b.displayName));
    } catch (error) {
        console.error("Failed to fetch brand associates:", error);
        return [];
    }
}

const MARKETER_SLUG_RE = /^[a-z0-9-]{1,40}$/;

// riivo_leadsources (global optionset) — the three website routes. Which one a
// lead gets is derived from field presence exactly the way the Lead Source
// dashboard derives it (a referrer wins ties), so the picklist and the derived
// route can never disagree.
const LEAD_SOURCE_WEBSITE = 463630001;          // Website (direct)
const LEAD_SOURCE_REFER_AND_EARN = 463630006;   // Website - Refer & Earn
const LEAD_SOURCE_TAX_CONSULTANT = 463630007;   // Website - Tax Consultant

// riivo_marketerattribution (local optionset on new_lead). The form only ever
// attributes a marketer from a magic link — there is no way to pick one by hand
// on the site — so it never writes Added Manually. That value is reserved for
// staff attaching a marketer in the CRM after the fact.
const MARKETER_ATTRIBUTION_MAGIC_LINK = 463630000;

// Columns and values that only exist once the lead-source schema has been
// imported into the environment. Until then Dataverse 400s on them, so a write
// that trips on one is retried with the pre-instrumentation payload rather than
// failing the visitor's submission.
const ATTRIBUTION_SCHEMA_FIELDS = ['riivo_marketerattribution', 'riivo_marketerseton', 'riivo_leadsource'];

function isAttributionSchemaError(err: unknown): boolean {
    const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
    return ATTRIBUTION_SCHEMA_FIELDS.some(field => msg.includes(field));
}

async function saveLead(leadData: Record<string, unknown>, existingLeadId?: string): Promise<string | null> {
    const write = async () => {
        if (existingLeadId) {
            await updateRecord('new_leads', existingLeadId, leadData);
            return existingLeadId;
        }
        const result = await createRecord('new_leads', leadData);
        return result.id;
    };

    try {
        return await write();
    } catch (err) {
        // The Existing Contact link ships with 2Tables (9 Dec 2026): where it is not there yet the lead is still saved,
        // unlinked, so a consultant links it by hand.
        if ("riivo_ExistingContact@odata.bind" in leadData && /existingcontact/i.test(err instanceof Error ? err.message : String(err))) {
            console.warn("Existing Contact column not present in this environment: lead saved without the link.");
            delete leadData["riivo_ExistingContact@odata.bind"];
            return await saveLead(leadData, existingLeadId);
        }
        if (!isAttributionSchemaError(err)) throw err;
        console.warn("Lead-source schema not present in this environment — retrying without the attribution fields.");
        delete leadData.riivo_marketerattribution;
        delete leadData.riivo_marketerseton;
        leadData.riivo_leadsource = LEAD_SOURCE_WEBSITE;
        return await write();
    }
}


type DuplicateLookupResult =
    | { isDuplicate: false; existingContactId: string | null }
    | { isDuplicate: true; kind: 'client' | 'lead'; referralCodeOnFile: string | null };

/** The contact's Client Type (riivo_clienttypenew) value for each lead type, as the Convert flow maps it. */
const CLIENT_TYPE_FOR_LEAD_TYPE: Record<number, string> = { 100000000: '0', 100000001: '1', 463630001: '2', 463630002: '3' };

/** Daniel, 9 Dec 2026 (TTTFG-5925): a signup is a duplicate only for the SAME service. An existing client signing up for
 *  another service (an accounting client asking for Tax) is let through and linked to their contact, which the Convert
 *  flow then adopts (their values win, blanks filled, differences on the Review contact task). Before, any active contact
 *  or any lead ever made with the email was blocked, whatever the service. */
/** Who is signing up, to tell them apart from someone else on the same email (a couple often share one). */
interface SignupPerson { name?: string; idNumber?: string }

const normName = (s: unknown) => String(s ?? '').toLowerCase().replace(/[^a-zÀ-ɏ]+/g, ' ').trim();
const normId = (s: unknown) => String(s ?? '').replace(/\D/g, '');
/** The same person: the SA ID numbers match when both are known; otherwise the full names match. A record or a signup
 *  with no name at all counts as the same person (nothing tells them apart). */
function samePerson(person: SignupPerson, recordName: unknown, recordId: unknown): boolean {
    const a = normId(person.idNumber), b = normId(recordId);
    if (a && b) return a === b;
    const n = normName(person.name), m = normName(recordName);
    return !n || !m || n === m;
}

/** The same person's active contact on this email: whether they are already a client of this service, their referral
 *  code, and the contact a new lead links to. */
async function findClientContact(escapedEmail: string, leadType: number, person: SignupPerson): Promise<{ sameService: boolean; existingContactId: string | null; referralCodeOnFile: string | null }> {
    const contactRes = await getRecords(
        'contacts',
        `?$select=contactid,fullname,ttt_idnumber,riivo_referralcode,riivo_clienttypenew&$filter=emailaddress1 eq '${escapedEmail}' and statecode eq 0&$orderby=createdon asc&$top=10`
    );
    const contact = contactRes.success && contactRes.value
        ? contactRes.value.find((c: Record<string, unknown>) => samePerson(person, c.fullname, c.ttt_idnumber))
        : undefined;
    if (!contact) return { sameService: false, existingContactId: null, referralCodeOnFile: null };
    const code = typeof contact.riivo_referralcode === 'string' ? contact.riivo_referralcode.trim() : '';
    const types = String(contact.riivo_clienttypenew ?? '').split(',').map(s => s.trim()).filter(Boolean);
    const wanted = CLIENT_TYPE_FOR_LEAD_TYPE[leadType];
    return { sameService: !!wanted && types.includes(wanted), existingContactId: String(contact.contactid), referralCodeOnFile: code || null };
}

/** new_lead.riivo_websiteenquiry (TTTFG-5925, 10 Dec 2026). Empty on every lead the Tax enquiry did not make. */
const WEBSITE_ENQUIRY_NOT_FINISHED = 463630000;
const WEBSITE_ENQUIRY_FINISHED = 463630001;
const TAX_LEAD_TYPE = 100000000;

type EnquiryLeadMatch =
    | { isDuplicate: true; kind: 'client' | 'lead'; referralCodeOnFile: string | null }
    | { isDuplicate: false; existingContactId: string | null; reuseLeadId: string | null };

/** Daniel and Luc, 10 Dec 2026 (TTTFG-5925): the Tax enquiry saves after step 1, so a person can come back (another day,
 *  another device) and must carry on with the lead they have instead of making a second one. For the same person (ID
 *  number when both are known, else full name, on the same ID or email), most recent first:
 *  - already a Tax client (their contact has Tax): a duplicate, as before, and nothing is written;
 *  - an open lead that is not an unfinished enquiry (a consultant's lead, or a submitted enquiry): a duplicate, as before;
 *  - a converted lead: ignored (the contact rule above decides);
 *  - anything else is carried on with: their unfinished enquiry (open or deactivated), a deactivated lead, or one with
 *    status Opted Out. It is reactivated only when they submit (Daniel, 10 Dec 2026), never at step 1.
 *  preferLeadId (the browser's token) wins among the leads that may be carried on with. */
async function findEnquiryLead(rawEmail: string, idNumber: string, person: SignupPerson, preferLeadId: string | null): Promise<EnquiryLeadMatch> {
    const email = rawEmail.trim().toLowerCase();
    const escaped = email.replace(/'/g, "''");
    const id = normId(idNumber);
    const client = await findClientContact(escaped, TAX_LEAD_TYPE, person);
    if (client.sameService) return { isDuplicate: true, kind: 'client', referralCodeOnFile: client.referralCodeOnFile };

    const who = [id ? `ttt_idnumber eq '${id}'` : '', email ? `ttt_email eq '${escaped}'` : ''].filter(Boolean).join(' or ');
    const res = await getRecords(
        'new_leads',
        `?$select=new_leadid,ttt_firstname,ttt_lastname,ttt_idnumber,statecode,statuscode,riivo_websiteenquiry,icon_converttoclient,modifiedon&$filter=riivo_leadtype eq ${TAX_LEAD_TYPE} and (${who})&$orderby=modifiedon desc&$top=25`
    );
    const mine = (res.success && res.value ? res.value : [])
        .filter((l: Record<string, unknown>) => samePerson(person, `${l.ttt_firstname ?? ''} ${l.ttt_lastname ?? ''}`, l.ttt_idnumber))
        .filter((l: Record<string, unknown>) => l.icon_converttoclient !== true);
    const unfinished = (l: Record<string, unknown>) => l.riivo_websiteenquiry === WEBSITE_ENQUIRY_NOT_FINISHED;
    const openLead = mine.find((l: Record<string, unknown>) => l.statecode === 0 && l.statuscode === 1 && !unfinished(l));
    if (openLead) return { isDuplicate: true, kind: 'lead', referralCodeOnFile: client.referralCodeOnFile };
    const pick = mine.find((l: Record<string, unknown>) => String(l.new_leadid).toLowerCase() === preferLeadId)
        ?? mine.find(unfinished) ?? mine[0];
    return { isDuplicate: false, existingContactId: client.existingContactId, reuseLeadId: pick ? String(pick.new_leadid) : null };
}

async function findDuplicateLead(rawEmail: string, leadType: number, person: SignupPerson = {}): Promise<DuplicateLookupResult> {
    const email = rawEmail.trim().toLowerCase();
    if (!email) return { isDuplicate: false, existingContactId: null };
    if (!process.env.DYNAMICS_CLIENT_ID) return { isDuplicate: false, existingContactId: null };
    // Not URL-encoded here: getRecords encodes the query (and its "+"), so encoding twice would search for "%2B".
    const escaped = email.replace(/'/g, "''");

    let referralCodeOnFile: string | null = null;
    let existingContactId: string | null = null;

    try {
        // Daniel, 9 Dec 2026: only a contact that is the same PERSON counts. Someone else on a shared email (a spouse) is
        // a new person: not blocked, not linked, and converting their lead makes their own contact.
        const client = await findClientContact(escaped, leadType, person);
        existingContactId = client.existingContactId;
        referralCodeOnFile = client.referralCodeOnFile;
        if (client.sameService) return { isDuplicate: true, kind: 'client', referralCodeOnFile };
    } catch (err) {
        console.error("Duplicate lookup (contacts) failed:", err);
    }

    try {
        const leadRes = await getRecords(
            'new_leads',
            `?$select=new_leadid,ttt_firstname,ttt_lastname,ttt_idnumber&$filter=ttt_email eq '${escaped}' and riivo_leadtype eq ${leadType} and statecode eq 0&$top=10`
        );
        const open = leadRes.success && leadRes.value
            ? leadRes.value.find((l: Record<string, unknown>) => samePerson(person, `${l.ttt_firstname ?? ''} ${l.ttt_lastname ?? ''}`, l.ttt_idnumber))
            : undefined;
        if (open) return { isDuplicate: true, kind: 'lead', referralCodeOnFile };
    } catch (err) {
        console.error("Duplicate lookup (new_leads) failed:", err);
    }

    return { isDuplicate: false, existingContactId };
}

// TTTFG-5925 (Luc and Daniel, 3 Dec 2026): on the Tax enquiry a tax consultant can share the same ?marketer= link. They
// are found by their security role (the roles My Day treats as tax staff), and their slug is their first name, or
// "firstname-lastname" when two share a first name. Only the Tax card uses this; brand associates match first.
const TAX_CONSULTANT_ROLES = ['TTT - Tax Consultant', 'TTT - Tax Consultant NE', 'TTT - External Tax Consultant', 'TTT - Tax Manager', 'TTT - Tax Executive'];
const slugOf = (s: string) => s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
type TaxConsultantUser = { id: string; email: string | null; firstName: string; lastName: string };
async function getTaxConsultantUsers(): Promise<TaxConsultantUser[]> {
    if (!process.env.DYNAMICS_CLIENT_ID) return [];
    const roles = TAX_CONSULTANT_ROLES.map(r => `r/name eq '${r.replace(/'/g, "''")}'`).join(' or ');
    const res = await getRecords(
        'systemusers',
        `?$select=systemuserid,firstname,lastname,internalemailaddress&$filter=isdisabled eq false and systemuserroles_association/any(r:${roles})`
    );
    if (!res.success || !res.value) return [];
    return res.value.map((u: { systemuserid: string; firstname?: unknown; lastname?: unknown; internalemailaddress?: unknown }) => ({
        id: u.systemuserid,
        email: typeof u.internalemailaddress === 'string' && u.internalemailaddress.trim() ? u.internalemailaddress.trim() : null,
        firstName: typeof u.firstname === 'string' ? u.firstname.trim() : '',
        lastName: typeof u.lastname === 'string' ? u.lastname.trim() : '',
    })).filter((u: TaxConsultantUser) => u.firstName);
}
/** Each tax consultant's link slug: the first name when no other consultant shares it, else "firstname-lastname". */
function taxConsultantSlugs(users: TaxConsultantUser[]): Array<TaxConsultantUser & { slug: string }> {
    const count = new Map<string, number>();
    for (const u of users) count.set(slugOf(u.firstName), (count.get(slugOf(u.firstName)) ?? 0) + 1);
    return users.map(u => ({ ...u, slug: count.get(slugOf(u.firstName))! > 1 ? slugOf(`${u.firstName} ${u.lastName}`) : slugOf(u.firstName) }));
}
/** The people whose ?marketer= link the Tax enquiry accepts: brand associates, then tax consultants. */
export async function getTaxLinkPeople(): Promise<{ slug: string; displayName: string }[]> {
    const list = await getBrandAssociates();
    const seen = new Set(list.map(a => a.slug));
    try {
        for (const u of taxConsultantSlugs(await getTaxConsultantUsers())) {
            if (seen.has(u.slug)) continue;
            seen.add(u.slug);
            list.push({ slug: u.slug, displayName: `${u.firstName} ${u.lastName}`.trim() });
        }
    } catch (error) { console.error("Failed to fetch tax consultants:", error); }
    return list;
}

async function resolveMarketer(rawSlug: string, opts?: { taxConsultants?: boolean }): Promise<{ id: string; email: string | null; taxConsultant?: boolean } | null> {
    const slug = rawSlug.trim().toLowerCase();
    if (!slug || !MARKETER_SLUG_RE.test(slug)) {
        console.warn(`Marketer slug "${rawSlug}" failed validation — skipping attribution.`);
        return null;
    }
    if (!process.env.DYNAMICS_CLIENT_ID) return null;
    const escaped = slug.replace(/'/g, "''");
    const lookup = await getRecords(
        'systemusers',
        `?$select=systemuserid,internalemailaddress&$filter=contains(jobtitle,'Brand Associate') and isdisabled eq false and firstname eq '${escaped}'&$top=2`
    );
    const matches = lookup.success && lookup.value ? lookup.value : [];
    if (matches.length === 1) {
        const email = typeof matches[0].internalemailaddress === 'string' ? matches[0].internalemailaddress.trim() : '';
        return { id: matches[0].systemuserid, email: email || null };
    }
    if (opts?.taxConsultants && matches.length === 0) {
        try {
            const hit = taxConsultantSlugs(await getTaxConsultantUsers()).filter(u => u.slug === slug);
            if (hit.length === 1) return { id: hit[0].id, email: hit[0].email, taxConsultant: true };
            console.warn(`Marketer slug "${slug}" matched ${hit.length} tax consultants, skipping attribution.`);
        } catch (err) { console.error("Tax consultant lookup failed:", err); }
        return null;
    }
    console.warn(`Marketer slug "${slug}" matched ${matches.length} brand associates — skipping attribution.`);
    return null;
}

// Fetch a system user's email by id — used to direct notifications to the
// business associate attributed to a lead. Best-effort: never throws.
async function getSystemUserEmail(systemUserId: string): Promise<string | null> {
    if (!systemUserId || !GUID_RE.test(systemUserId)) return null;
    if (!process.env.DYNAMICS_CLIENT_ID) return null;
    try {
        const res = await getRecords(
            'systemusers',
            `?$select=internalemailaddress&$filter=systemuserid eq ${systemUserId}`
        );
        const row = res.success && res.value && res.value[0];
        const email = row && typeof row.internalemailaddress === 'string' ? row.internalemailaddress.trim() : '';
        return email || null;
    } catch (err) {
        console.error("Failed to fetch system user email:", err);
        return null;
    }
}

export async function submitContactForm(data: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    message: string;
}): Promise<{ success: boolean; error?: string }> {
    const leadData: Record<string, unknown> = {
        ttt_firstname: data.firstName,
        ttt_lastname: data.lastName,
        ttt_email: data.email,
        ttt_mobilephone: data.phone,
        riivo_notes: `Website Contact\n\n${data.message}`,
        riivo_clienttype: 0,
        riivo_leadtype: 100000000,
        riivo_leadsource: LEAD_SOURCE_WEBSITE,
    };

    const taxOwnerId = process.env.DYNAMICS_TAX_OWNER_ID;
    const ownerTeamId = process.env.DYNAMICS_OWNER_TEAM_ID;
    if (taxOwnerId) {
        leadData["ownerid@odata.bind"] = `/systemusers(${taxOwnerId})`;
    } else if (ownerTeamId) {
        leadData["ownerid@odata.bind"] = `/teams(${ownerTeamId})`;
    }

    let dynamicsId: string | null = null;
    try {
        if (process.env.DYNAMICS_CLIENT_ID) {
            const result = await createRecord('new_leads', leadData);
            dynamicsId = result.id ?? null;
        } else {
            await new Promise(resolve => setTimeout(resolve, 800));
            return { success: true };
        }
    } catch (error) {
        console.error("Contact form submission failed:", error);
        return { success: false, error: "Submission failed. Please try again." };
    }

    try {
        await sendContactFormTeamEmail(data, dynamicsId);
    } catch (emailError) {
        console.error("Contact form team email failed (lead was created):", emailError);
    }

    return { success: true };
}

interface FormSubmitData {
    /** Daniel, 9 Dec 2026: the WhatsApp opt-in tick (riivo_whatsappoptin). Left unset by a form's background save. */
    whatsappOptIn?: boolean;
    companyName?: string;
    vatNumber?: string;
    payeNumber?: string;
    taxNumber?: string;
    idNumber?: string;
    industry?: string;
    industryName?: string;
    notes?: string;
    contactPerson?: string;
    email: string;
    phone: string;
    companyEmail?: string;
    companyPhone?: string;
    address?: string;
    message?: string;
    name?: string;
    clientType?: number;
    companyAddress?: string;
    annualTurnover?: string;
    currentSystem?: string;
    hasExistingAccountant?: string;
    referralSource?: string;
    referrerName?: string;
    referralCode?: string;
    marketerSlug?: string;
    services?: {
        // Legacy fields
        bookkeeping?: boolean;
        payroll?: boolean;
        taxReturns?: boolean;
        financialStatements?: boolean;
        secretarial?: boolean;
        advisory?: boolean;
        audit?: boolean;
        vatRegistration?: boolean;
        // New service fields
        companyRegistration?: boolean;
        payeRegistration?: boolean;
        publicOfficesRegistration?: boolean;
        otherRegistration?: boolean;
        otherRegistrationDescription?: string;
        fullAccountingRetainer?: boolean;
        managementAccountsQuarterly?: boolean;
        finalYearEndAccounts?: boolean;
        companyTaxReturn?: boolean;
        companyProvisionalReturn?: boolean;
        personalTaxReturns?: boolean;
        personalProvisionalReturn?: boolean;
        cipcAnnualReturn?: boolean;
    };
    existingRegistrations?: {
        existing_vat?: boolean;
        existing_paye?: boolean;
        existing_incomeTax?: boolean;
        existing_uif?: boolean;
        existing_customs?: boolean;
        existing_coida?: boolean;
    };
    files?: Array<{ name: string; content: string; type: string }>;
}


export async function submitTargetData(data: FormSubmitData, serviceType: string, options?: {
    sendEmails?: boolean;
    existingLeadId?: string;
    /** TTTFG-5925: the Tax enquiry's own columns, written with the lead. Unset for every other form. */
    extraLeadFields?: Record<string, unknown>;
    /** TTTFG-5925: the Tax enquiry's T&Cs tick is the signed LoE, so no separate signing link is made. */
    skipLoeLink?: boolean;
}) {
    console.log(`Submitting data for service: ${serviceType}`);

    let riivo_leadtype = 100000000;

    const st = serviceType.toLowerCase();
    if (st === 'tax') {
        riivo_leadtype = 100000000;
    } else if (st === 'accounting') {
        riivo_leadtype = 100000001;
    } else if (st === 'advisory') {
        riivo_leadtype = 463630001;
    } else if (st === 'insurance') {
        riivo_leadtype = 463630002;
    }

    let existingContactId: string | null = null;
    if (!options?.existingLeadId && data.email) {
        const dup = await findDuplicateLead(data.email, riivo_leadtype, { name: data.name || data.contactPerson, idNumber: data.idNumber });
        if (dup.isDuplicate) {
            const enteredCode = (data.referralCode || '').trim().toLowerCase();
            const ownCode = (dup.referralCodeOnFile || '').trim().toLowerCase();
            const matchesOwnCode = enteredCode.length > 0 && ownCode.length > 0 && enteredCode === ownCode;
            const kind: DuplicateKind = matchesOwnCode ? 'own-code' : dup.kind;
            console.log(`Duplicate signup blocked for ${data.email} (${serviceType}, reason: ${kind}).`);
            return { success: false as const, duplicate: kind };
        }
        existingContactId = dup.existingContactId;
        if (existingContactId) console.log(`Existing client ${existingContactId} signing up for ${serviceType}: lead linked to the contact.`);
    }

    let description = `Service Type: ${serviceType}\n\n`;

    const riivo_clienttype = data.clientType !== undefined ? data.clientType : 0;
    // Provisional — re-stamped below once the referrer and marketer lookups have
    // resolved, since only then is the route known.
    const riivo_leadsource = LEAD_SOURCE_WEBSITE;

    let _riivo_industry_lookup_value = data.industry || null;
    let leadData: Record<string, unknown> = {};
    let inheritedOwnerBinding: string | null = null;

    if (serviceType === 'accounting') {
        const contactName = data.contactPerson || data.name || 'Unknown';
        if (data.companyName) description += `Company: ${data.companyName}\n`;
        description += `Notes: ${data.notes || 'N/A'}\n`;

        // Build services summary for description
        const serviceLabels: Record<string, string> = {
            companyRegistration: 'Company Registration',
            vatRegistration: 'VAT Registration',
            payeRegistration: 'PAYE Registration',
            publicOfficesRegistration: 'Public Offices Registration',
            financialStatements: 'Financial Statements',
            otherRegistration: 'Other Registration',
            fullAccountingRetainer: 'Full Accounting Service / Retainer',
            managementAccountsQuarterly: 'Management Accounts (Quarterly)',
            finalYearEndAccounts: 'Final Year End Accounts',
            companyTaxReturn: 'Company Tax Return',
            companyProvisionalReturn: 'Company Provisional Return',
            personalTaxReturns: 'Personal Tax Returns',
            personalProvisionalReturn: 'Personal Provisional Return',
            cipcAnnualReturn: 'CIPC Annual Return',
            // Legacy
            bookkeeping: 'Monthly Bookkeeping',
            payroll: 'Payroll Services',
            taxReturns: 'Corporate Tax Returns',
            secretarial: 'Company Secretarial',
            advisory: 'Business Advisory',
            audit: 'Independent Review / Audit',
        };
        if (data.services) {
            const selected = Object.entries(data.services)
                .filter(([k, v]) => v === true && k !== 'otherRegistrationDescription')
                .map(([k]) => serviceLabels[k] || k);
            if (selected.length > 0) {
                description += `Services: ${selected.join(', ')}\n`;
            }
            if (data.services.otherRegistration && data.services.otherRegistrationDescription) {
                description += `Other Registration Details: ${data.services.otherRegistrationDescription}\n`;
            }
        }

        const nameParts = contactName.trim().split(' ');
        const firstName = nameParts[0];
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Unknown';

        leadData = {
            ttt_firstname: firstName,
            ttt_lastname: lastName,
            ttt_email: data.email,
            ttt_mobilephone: data.phone,
            riivo_companyname: data.companyName,
            // Legacy service fields (map new fields to existing CRM fields where possible)
            riivo_vatregistrationfiling: data.services?.vatRegistration ?? false,
            riivo_annualfinancialstatements: data.services?.financialStatements ?? false,
            riivo_corporatetaxreturns: data.services?.companyTaxReturn ?? data.services?.taxReturns ?? false,
            riivo_monthlybookkeeping: data.services?.bookkeeping ?? false,
            riivo_payrollservices: data.services?.payroll ?? false,
            riivo_companysecretarial: data.services?.secretarial ?? false,
            riivo_businessadvisory: data.services?.advisory ?? false,
            riivo_independentreviewaudit: data.services?.audit ?? false,
            riivo_notes: description,
            riivo_clienttype,
            riivo_leadtype,
            riivo_leadsource,
            ...(_riivo_industry_lookup_value && { "riivo_Industry_lookup@odata.bind": `/riivo_industries(${_riivo_industry_lookup_value})` })
        };
    } else {
        description += `Message: ${data.message || 'N/A'}`;
        if (data.referralCode) {
            description += `\nReferral Code: ${data.referralCode}`;
        }

        const nameParts = data.name?.trim().split(' ') || ['Unknown'];
        const firstName = nameParts[0];
        const lastName = nameParts.length > 1 ? nameParts.slice(1).join(' ') : 'Unknown';

        leadData = {
            ttt_firstname: firstName,
            ttt_lastname: lastName,
            ttt_email: data.email,
            ttt_mobilephone: data.phone,
            ttt_idnumber: data.idNumber,
            riivo_notes: description,
            riivo_clienttype,
            riivo_leadtype,
            riivo_leadsource,
            ...(_riivo_industry_lookup_value && { "riivo_Industry_lookup@odata.bind": `/riivo_industries(${_riivo_industry_lookup_value})` })
        };

        if (st === 'tax' && data.referralCode) {
            const code = data.referralCode.trim();
            if (code) {
                try {
                    const escaped = code.replace(/'/g, "''");
                    const lookup = await getRecords(
                        'contacts',
                        `?$select=contactid,_owninguser_value,_owningteam_value&$filter=riivo_referralcode eq '${escaped}'&$top=1`
                    );
                    const referrer = lookup.success && lookup.value && lookup.value[0];
                    const referrerId = referrer?.contactid;
                    if (referrerId) {
                        const src = (data.referralSource || '').toLowerCase();
                        let referralSourceValue = 463630002; // Other
                        if (src === 'campaign' || src === 'may2026' || src === 'may-2026') {
                            referralSourceValue = 463630000;
                        } else if (src === 'whatsapp' || src === 'wa') {
                            referralSourceValue = 463630001;
                        }
                        leadData["riivo_Referrer@odata.bind"] = `/contacts(${referrerId})`;
                        leadData["riivo_validreferral"] = true;
                        leadData["riivo_referralcode"] = code;
                        leadData["riivo_referralcodeused"] = code;
                        leadData["riivo_referraldate"] = new Date().toISOString();
                        leadData["riivo_referralsource"] = referralSourceValue;

                        const owningUserId = referrer._owninguser_value;
                        const owningTeamId = referrer._owningteam_value;
                        if (owningUserId) {
                            inheritedOwnerBinding = `/systemusers(${owningUserId})`;
                        } else if (owningTeamId) {
                            inheritedOwnerBinding = `/teams(${owningTeamId})`;
                        } else {
                            console.warn(`Referrer contact ${referrerId} has no resolvable owner; falling back to service-type default.`);
                        }
                    } else {
                        console.log(`Referral code "${code}" did not match any contact.`);
                    }
                } catch (err) {
                    console.error("Referral code lookup failed:", err);
                }
            }
        }
    }

    let marketerEmail: string | null = null;
    let marketerOwnerBinding: string | null = null;
    if (data.marketerSlug) {
        try {
            const marketer = await resolveMarketer(data.marketerSlug, { taxConsultants: serviceType.toLowerCase() === 'tax' });
            if (marketer?.taxConsultant) {
                // TTTFG-5925: a tax consultant's link makes them the lead's tax consultant and owner, not its marketer
                // (riivo_Marketer stays for brand associates).
                leadData["riivo_TaxConsultant@odata.bind"] = `/systemusers(${marketer.id})`;
                marketerOwnerBinding = `/systemusers(${marketer.id})`;
                marketerEmail = marketer.email;
            } else if (marketer) {
                leadData["riivo_Marketer@odata.bind"] = `/systemusers(${marketer.id})`;
                marketerOwnerBinding = `/systemusers(${marketer.id})`;
                marketerEmail = marketer.email;
            }
        } catch (err) {
            console.error("Marketer slug lookup failed:", err);
        }
    }

    // Lead-source attribution. A resolved referrer wins ties, matching the
    // dashboard's precedence; an unmatched referral code leaves the lead direct.
    if (leadData["riivo_Referrer@odata.bind"]) {
        leadData.riivo_leadsource = LEAD_SOURCE_REFER_AND_EARN;
    } else if (leadData["riivo_Marketer@odata.bind"] || leadData["riivo_TaxConsultant@odata.bind"]) {
        leadData.riivo_leadsource = LEAD_SOURCE_TAX_CONSULTANT;
    } else {
        leadData.riivo_leadsource = LEAD_SOURCE_WEBSITE;
    }

    if (leadData["riivo_Marketer@odata.bind"]) {
        leadData.riivo_marketerattribution = MARKETER_ATTRIBUTION_MAGIC_LINK;
        // "When the marketer lookup was FIRST populated" — creation only, so the
        // two-step accounting flow's update pass cannot overwrite it.
        if (!options?.existingLeadId) {
            leadData.riivo_marketerseton = new Date().toISOString();
        }
    }

    if (options?.extraLeadFields) Object.assign(leadData, options.extraLeadFields);
    if (data.whatsappOptIn !== undefined) leadData.riivo_whatsappoptin = data.whatsappOptIn;
    // The client this lead already belongs to: converting it adds the service to that contact (TTTFG-5925, 9 Dec 2026).
    if (existingContactId) leadData["riivo_ExistingContact@odata.bind"] = `/contacts(${existingContactId})`;

    try {
        if (!process.env.DYNAMICS_CLIENT_ID) {
            console.warn("Dynamics credentials not found. simulating success.");
            return { success: true, simulated: true };
        }

        // TTTFG-5925 (Daniel, 7 Dec 2026): a Tax lead with no tax consultant from the link gets TTT Tax Crew
        // (DYNAMICS_TAX_OWNER_ID) as its tax consultant. Set after the lead-source check above, so a direct
        // website lead keeps lead source Website.
        const taxCrewId = process.env.DYNAMICS_TAX_OWNER_ID;
        if (serviceType.toLowerCase() === 'tax' && taxCrewId && !leadData["riivo_TaxConsultant@odata.bind"]) {
            leadData["riivo_TaxConsultant@odata.bind"] = `/systemusers(${taxCrewId})`;
        }

        if (marketerOwnerBinding) {
            // The attributed business associate owns the lead; the referrer's
            // inherited owner and the service-type default act as fallbacks.
            leadData["ownerid@odata.bind"] = marketerOwnerBinding;
        } else if (inheritedOwnerBinding) {
            leadData["ownerid@odata.bind"] = inheritedOwnerBinding;
        } else {
            // Assign lead owner based on service type
            const serviceOwnerEnv: Record<string, string | undefined> = {
                tax: process.env.DYNAMICS_TAX_OWNER_ID,
                insurance: process.env.DYNAMICS_INSURANCE_OWNER_ID,
                advisory: process.env.DYNAMICS_ADVISORY_OWNER_ID,
            };
            const serviceOwnerId = serviceOwnerEnv[serviceType];
            if (serviceOwnerId) {
                leadData["ownerid@odata.bind"] = `/systemusers(${serviceOwnerId})`;
            } else {
                const teamId = process.env.DYNAMICS_OWNER_TEAM_ID;
                if (teamId) {
                    leadData["ownerid@odata.bind"] = `/teams(${teamId})`;
                }
            }
        }

        let dynamicsId: string | null = null;

        if (options?.existingLeadId) {
            console.log("Updating existing Lead in Dynamics:", options.existingLeadId);
            dynamicsId = await saveLead(leadData, options.existingLeadId);
            console.log("Lead updated with ID:", dynamicsId);
        } else {
            console.log("Creating Lead in Dynamics...");
            dynamicsId = await saveLead(leadData);
            console.log("Lead created with ID:", dynamicsId);
        }

        if (!dynamicsId) {
            console.warn("No lead ID returned — skipping document upload.");
        } else if (data.files && data.files.length > 0) {
            console.log(`Uploading ${data.files.length} documents for lead ${dynamicsId}...`);
            for (const file of data.files) {
                const annotationData = {
                    subject: `Document: ${file.name}`,
                    filename: file.name,
                    documentbody: file.content,
                    mimetype: file.type,
                    isdocument: true,
                    "objectid_new_lead@odata.bind": `/new_leads(${dynamicsId})`
                };
                console.log(`Uploading annotation for file: ${file.name}`);
                await createRecord('annotations', annotationData);
            }
            console.log("All documents uploaded successfully.");
        }

        let loeToken: string | null = null;
        if (dynamicsId && st === 'tax' && !options?.skipLoeLink && process.env.LOE_SIGNING_SECRET) {
            try {
                loeToken = mintLoeToken(dynamicsId);
            } catch (tokenError) {
                console.error("Failed to mint LoE signing token:", tokenError);
            }
        }

        let loeSignUrl: string | undefined;
        if (dynamicsId && loeToken) {
            try {
                const h = await headers();
                const host = h.get("x-forwarded-host") || h.get("host");
                const proto = h.get("x-forwarded-proto") || "https";
                if (host) {
                    loeSignUrl = `${proto}://${host}/onboarding/loe/${dynamicsId}?token=${encodeURIComponent(loeToken)}`;
                }
            } catch (urlError) {
                console.error("Failed to build LoE signing URL:", urlError);
            }
        }

        // Send emails after successful lead creation
        if (options?.sendEmails !== false) {
            try {
                await Promise.all([
                    sendTeamNotificationEmail(data, serviceType, dynamicsId, marketerEmail),
                    sendClientThankYouEmail(data, serviceType, null, loeSignUrl),
                ]);
                console.log("Emails sent successfully.");
            } catch (emailError) {
                console.error("Email sending failed:", emailError);
            }
        }

        return { success: true, dynamicsId: dynamicsId, loeToken };

    } catch (error: any) {
        console.error("Failed to submit to Dynamics:", error);
        throw new Error(`Failed to submit to Dynamics CRM: ${error.message}`);
    }
}

interface SignLoeInput {
    leadId: string;
    token: string;
    fullName: string;
    idNumber: string;
    taxNumber: string;
    bankName: string;
    accountName: string;
    accountType: string;
    accountNumber: string;
    branchCode: string;
    signaturePng: string;
    optOutMarketing: boolean;
    userAgent?: string;
}

interface SignLoeResult {
    success: boolean;
    error?: string;
    reference?: string;
}

const GUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function signLoE(input: SignLoeInput): Promise<SignLoeResult> {
    if (!input.leadId || !GUID_RE.test(input.leadId)) {
        return { success: false, error: "Invalid signing request." };
    }
    if (!input.fullName || input.fullName.trim().length < 2) {
        return { success: false, error: "Please provide your full legal name." };
    }
    const requiredDetails: Array<[string, string]> = [
        ["ID number", input.idNumber],
        ["Income tax number", input.taxNumber],
    ];
    for (const [label, value] of requiredDetails) {
        if (!value || !value.trim()) {
            return { success: false, error: `Please provide your ${label}.` };
        }
    }
    if (!input.signaturePng || !input.signaturePng.startsWith("data:image/png;base64,")) {
        return { success: false, error: "Please draw your signature before submitting." };
    }

    if (!process.env.LOE_SIGNING_SECRET) {
        console.error("LOE_SIGNING_SECRET is not configured.");
        return { success: false, error: "Signing is not currently configured. Please contact us." };
    }

    const tokenCheck = verifyLoeToken(input.leadId, input.token);
    if (!tokenCheck.valid) {
        return { success: false, error: tokenCheck.reason };
    }

    if (!process.env.DYNAMICS_CLIENT_ID) {
        console.warn("Dynamics not configured — LoE signing will not persist.");
        return { success: false, error: "Signing service is unavailable. Please try again shortly." };
    }

    let leadEmail = "";
    let leadPhone = "";
    let leadAddress = "";
    let leadIndustry = "";
    let marketerId = "";
    let crmName = input.fullName.trim();
    try {
        const selectFields = [
            "ttt_firstname",
            "ttt_lastname",
            "ttt_email",
            "ttt_mobilephone",
            "riivo_loesigned",
            "riivo_otherindustry",
            "riivo_address1street1",
            "riivo_address1street2",
            "riivo_address1street3",
            "riivo_city",
            "riivo_province",
            "riivo_zippostalcode",
            "_riivo_marketer_value",
        ].join(",");
        const res = await getRecords(
            "new_leads",
            `?$select=${selectFields}&$expand=riivo_Industry_lookup($select=riivo_industry)&$filter=new_leadid eq ${input.leadId}`
        );
        const row = res.success && res.value && res.value[0];
        if (!row) {
            return { success: false, error: "We could not locate your lead record. Please contact us." };
        }
        if (row.riivo_loesigned === true) {
            return { success: false, error: "This Letter of Engagement has already been signed. A copy was emailed to you." };
        }
        leadEmail = row.ttt_email || "";
        leadPhone = row.ttt_mobilephone || "";
        leadAddress = [row.riivo_address1street1, row.riivo_address1street2, row.riivo_address1street3, row.riivo_city, row.riivo_province, row.riivo_zippostalcode]
            .filter(Boolean)
            .join(", ");
        leadIndustry = row.riivo_Industry_lookup?.riivo_industry || row.riivo_otherindustry || "";
        marketerId = typeof row._riivo_marketer_value === 'string' ? row._riivo_marketer_value : "";
        const dynamicsName = [row.ttt_firstname, row.ttt_lastname].filter(Boolean).join(" ").trim();
        if (dynamicsName) crmName = dynamicsName;
    } catch (err) {
        console.error("Failed to fetch lead before signing:", err);
        return { success: false, error: "We could not verify your record. Please try again." };
    }

    const signedAt = new Date();
    const signedAtIso = signedAt.toISOString();
    const signedAtDisplay = signedAt.toLocaleString("en-ZA", {
        timeZone: "Africa/Johannesburg",
        dateStyle: "long",
        timeStyle: "short",
    });
    const referenceId = buildReferenceId(input.leadId, signedAt);

    let ipAddress = "";
    try {
        const h = await headers();
        ipAddress = (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
    } catch {
        ipAddress = "";
    }

    const metadata: SignatureMetadata = {
        fullName: input.fullName.trim(),
        leadId: input.leadId,
        referenceId,
        signedAtIso,
        signedAtDisplay,
        ipAddress,
        userAgent: input.userAgent || "",
        documentVersion: LOE_DOCUMENT_VERSION,
        optOutMarketing: input.optOutMarketing,
        idNumber: input.idNumber.trim(),
        taxNumber: input.taxNumber.trim(),
        bankName: input.bankName.trim(),
        accountName: input.accountName.trim(),
        accountType: input.accountType.trim(),
        accountNumber: input.accountNumber.trim(),
        branchCode: input.branchCode.trim(),
        email: leadEmail,
        phone: leadPhone,
        physicalAddress: leadAddress,
        industry: leadIndustry,
    };

    let signedPdfBase64 = "";
    try {
        const sourceBytes = await loadLoeSourceBytes();
        const signedBytes = await buildSignedLoePdf(sourceBytes, input.signaturePng, metadata);
        signedPdfBase64 = Buffer.from(signedBytes).toString("base64");
    } catch (err) {
        console.error("Failed to build signed LoE PDF:", err);
        return { success: false, error: "We could not generate your signed document. Please try again." };
    }

    const signedFilename = `TTT-LoE-Signed-${signedAt.toISOString().slice(0, 10)}-${input.leadId.slice(0, 8)}.pdf`;

    try {
        await createRecord("annotations", {
            subject: "Signed Letter of Engagement",
            filename: signedFilename,
            documentbody: signedPdfBase64,
            mimetype: "application/pdf",
            isdocument: true,
            notetext: `Reference: ${referenceId}\nSigned by: ${metadata.fullName}\nSigned at: ${signedAtIso}\nDocument version: ${LOE_DOCUMENT_VERSION}\nIP: ${ipAddress || "n/a"}\nMarketing opt-out: ${input.optOutMarketing ? "yes" : "no"}`,
            "objectid_new_lead@odata.bind": `/new_leads(${input.leadId})`,
        });
    } catch (err) {
        console.error("Failed to upload signed LoE annotation:", err);
        return { success: false, error: "We could not save your signed document. Please contact us." };
    }

    try {
        await updateRecord("new_leads", input.leadId, {
            riivo_loesigned: true,
            riivo_loesignedat: signedAtIso,
            riivo_loesubmitted: true,
            riivo_loesubmissiondate: signedAtIso,
            riivo_loereceived: true,
            riivo_loe_signedname: metadata.fullName,
            riivo_loereference: referenceId,
            riivo_loemarketingouput: input.optOutMarketing,
            ttt_idnumber: input.idNumber.trim(),
            riivo_incometaxnumber: input.taxNumber.trim(),
            riivo_bankname: input.bankName.trim(),
            riivo_accountname: input.accountName.trim(),
            riivo_accounttype: input.accountType.trim(),
            riivo_accountnumber: input.accountNumber.trim(),
            riivo_branchnamecode: input.branchCode.trim(),
        });
    } catch (err) {
        console.warn("Failed to update lead audit fields (annotation already saved):", err);
    }

    try {
        const signatureBase64 = input.signaturePng.split(",")[1] || "";
        if (signatureBase64) {
            const signatureBytes = new Uint8Array(Buffer.from(signatureBase64, "base64"));
            await uploadFileColumn(
                "new_leads",
                input.leadId,
                "riivo_signatureclient",
                signatureBytes,
                `signature-${referenceId}.png`
            );
        }
    } catch (err) {
        console.warn("Failed to upload signature to riivo_signatureclient (annotation already saved):", err);
    }

    try {
        const signedPdfBytes = new Uint8Array(Buffer.from(signedPdfBase64, "base64"));
        await uploadFileColumn(
            "new_leads",
            input.leadId,
            "riivo_signedletterofengagement",
            signedPdfBytes,
            signedFilename
        );
    } catch (err) {
        console.warn("Failed to upload signed LoE to riivo_signedletterofengagement (annotation already saved):", err);
    }

    after(() => notifyBotLoeSigned(input.leadId));

    try {
        const crmBaseUrl = process.env.DYNAMICS_RESOURCE_URL?.replace(/\/$/, "") || "";
        const crmLink = crmBaseUrl
            ? `${crmBaseUrl}/main.aspx?pagetype=entityrecord&etn=new_lead&id=${input.leadId}`
            : "";
        const marketerEmail = marketerId ? await getSystemUserEmail(marketerId) : null;
        await sendSignedLoeEmails({
            clientEmail: leadEmail,
            clientName: crmName,
            referenceId,
            signedAtDisplay,
            signedPdfBase64,
            signedPdfFilename: signedFilename,
            crmLink,
            teamRecipientOverride: marketerEmail,
        });
    } catch (err) {
        console.error("Failed to send signed LoE emails:", err);
    }

    return { success: true, reference: referenceId };
}

// ---- The website Tax enquiry (TTTFG-5925, Daniel, 2 Dec 2026) ---------------------------------------------------------
// Five steps; ticking "I agree to TTT Financial Group's Terms & Conditions" is the signed Letter of Engagement, recorded
// on the lead the way signLoE records a drawn signature (the same columns, the PDF in riivo_signedletterofengagement and
// as a note, the bot told, the client sent a copy), without a drawn signature and without bank details. The lead itself
// is made by submitTargetData, so the duplicate check, referral codes, the business associate's magic link and the owner
// all work as on the old Tax form.
type TaxEnquiryResult = { success: true; simulated?: boolean } | { success: false; duplicate?: DuplicateKind; error?: string };

/** Step 1's answers as lead columns. A saved but unfinished enquiry is "Not finished" and WhatsApp opt-out (the
 *  default until they tick the box on step 5, Daniel 10 Dec 2026); the Terms, the LoE and the intro mail are untouched. */
function draftLeadFields(x: TaxEnquiryDraftInput): Record<string, unknown> {
    return {
        ttt_firstname: x.firstName.trim(),
        ttt_lastname: x.surname.trim(),
        ttt_email: x.email.trim(),
        ttt_mobilephone: x.mobile,
        ttt_idnumber: x.idNumber,
        riivo_incometaxnumber: x.taxNumber,
        ttt_birthdate: birthDateFromSaId(x.idNumber) || null,
        riivo_clienttype: x.clientType,
        riivo_websiteenquiry: WEBSITE_ENQUIRY_NOT_FINISHED,
        riivo_whatsappoptin: false,
    };
}

/** The notes the draft writes start with this; only notes that still start with it are rewritten by a later save, so a
 *  consultant's own notes on a lead carried on with are never overwritten (TTTFG-5925, 11 Dec 2026). */
const DRAFT_NOTES_PREFIX = 'Service Type: tax\n\nMessage: Website enquiry not finished';

/** Sections 2 to 4 of a draft as lead columns (the same columns submit writes), and the lines for the lead's notes in
 *  submit's format, so My Day and the team read a drop-off's answers the same way (TTTFG-5925, Daniel, 11 Dec 2026). */
async function draftSections(x: TaxEnquiryDraftInput): Promise<{ fields: Record<string, unknown>; message: string }> {
    const last = draftLastStep(x);
    const fields: Record<string, unknown> = {};
    const lines = [`Website enquiry not finished: ${last === 1 ? 'only section 1 (Your details)' : `sections 1 to ${last} of 5`} filled in. No Terms accepted yet.`];
    if (last >= 2) {
        const income = x.incomeTypes ?? [];
        const codes = sourceCodesFor(income);
        fields.riivo_incometypes = income.join(',');
        fields.riivo_sourcecode = codes.length ? codes.join(',') : null;
        lines.push(`Income: ${INCOME_TYPES.filter(t => income.includes(t.value)).map(t => (t.value === INCOME_OTHER && x.otherIncome?.trim() ? `Other: ${x.otherIncome.trim()}` : t.label)).join(', ')}`);
    }
    if (last >= 3) {
        fields.riivo_requestedservice = (x.services ?? []).join('; ');
        fields.riivo_helpwith = x.helpWith;
        lines.push(`Service: ${(x.services ?? []).join(', ')}`, `Help with: ${HELP_WITH.find(h => h.value === x.helpWith)?.label ?? ''}`);
    }
    if (x.taxNumber) lines.push(`Tax number: ${x.taxNumber}`);
    if (last >= 4) {
        let industryId = x.industryId && GUID_RE.test(x.industryId) ? x.industryId : '';
        let typed = x.industryId === 'other' ? (x.otherIndustry ?? '').trim() : '';
        if (!industryId && typed) {
            try {
                const hit = (await getIndustries()).find((i: { id: string; name: string }) => i.name.toLowerCase() === typed.toLowerCase());
                if (hit) { industryId = hit.id; typed = ''; }
            } catch { /* kept as text */ }
        }
        if (industryId) fields["riivo_Industry_lookup@odata.bind"] = `/riivo_industries(${industryId})`;
        fields.riivo_otherindustry = typed || null;
        fields.riivo_jobtitle = x.jobTitle?.trim() || null;
        fields.riivo_company = x.company?.trim() || null;
        if (x.jobTitle?.trim()) lines.push(`Job title: ${x.jobTitle.trim()}`);
        if (x.company?.trim()) lines.push(`Company: ${x.company.trim()}`);
        if (typed) lines.push(`Industry: ${typed}`);
    }
    return { fields, message: lines.join('\n') };
}

/** The section stamp for a save onto an existing lead: last saved is now; the last section finished only ever goes up
 *  (Back then Next writes the lower section's answers but keeps the higher number). When the lead cannot be read the
 *  number is left alone rather than risk lowering it. The notes are rewritten only when they are still the draft's own
 *  and this save is not behind the lead's section. */
async function draftStamp(leadId: string, last: number, message: string): Promise<Record<string, unknown>> {
    const out: Record<string, unknown> = { riivo_websitelastsaved: new Date().toISOString() };
    try {
        const r = await getRecords('new_leads', `?$select=riivo_websitelaststep,riivo_notes&$filter=new_leadid eq ${leadId}`);
        const l = r.success && r.value ? r.value[0] : undefined;
        if (!l) return out;
        const current = WEBSITE_LAST_STEP.indexOf(l.riivo_websitelaststep) + 1; // 0 when empty
        if (last > current) out.riivo_websitelaststep = WEBSITE_LAST_STEP[last - 1];
        if (last >= current && typeof l.riivo_notes === 'string' && l.riivo_notes.startsWith(DRAFT_NOTES_PREFIX)) out.riivo_notes = `Service Type: tax\n\nMessage: ${message}`;
    } catch (err) { console.error('[Tax enquiry] Could not read the lead before stamping the section:', err); }
    return out;
}

/** The browser's own unfinished enquiry may be carried on with when it is still unfinished, not converted, and the
 *  answers are still this person: the same ID number OR the same full name, so correcting a typo in one of them keeps the
 *  lead, while someone else on the same computer (another ID and another name) gets their own. */
async function ownDraftLead(leadId: string | null, person: { name: string; idNumber: string }): Promise<boolean> {
    if (!leadId) return false;
    try {
        const r = await getRecords('new_leads', `?$select=ttt_firstname,ttt_lastname,ttt_idnumber,riivo_websiteenquiry,icon_converttoclient&$filter=new_leadid eq ${leadId}`);
        const l = r.success && r.value ? r.value[0] : undefined;
        if (!l || l.riivo_websiteenquiry !== WEBSITE_ENQUIRY_NOT_FINISHED || l.icon_converttoclient === true) return false;
        return normId(l.ttt_idnumber) === normId(person.idNumber) || normName(`${l.ttt_firstname ?? ''} ${l.ttt_lastname ?? ''}`) === normName(person.name);
    } catch (err) {
        console.error('[Tax enquiry] Could not read the saved enquiry:', err);
        return false;
    }
}

/** TTTFG-5925 (Luc and Daniel, 10 Dec 2026): step 1 ("Your details") is saved in the background when the visitor moves
 *  on, so people who stop before submitting still reach Leads, marked Website Enquiry "Not finished": no Terms accepted,
 *  LoE not signed, no emails. Never blocks or shows anything to the visitor: a duplicate (already a Tax client, or an
 *  open lead) saves nothing here and is told at submit, as before. Returns the token for the browser to keep. */
export async function saveTaxEnquiryDraft(input: TaxEnquiryDraftInput): Promise<{ saved: boolean; token?: string }> {
    // 11 Dec 2026: every Next sends this with the section just finished (1 to 4) and the answers so far; each finished
    // section is checked again here, and nothing is saved when one fails.
    if (draftProblem(input)) return { saved: false };
    if (!process.env.DYNAMICS_CLIENT_ID) return { saved: false };
    const person = { name: `${input.firstName.trim()} ${input.surname.trim()}`, idNumber: input.idNumber };
    const last = draftLastStep(input);
    try {
        const sections = await draftSections(input);
        // Their own unfinished enquiry on this browser: the new answers go onto it.
        const tokenLeadId = leadIdFromDraftToken(input.draftToken);
        if (await ownDraftLead(tokenLeadId, person)) {
            await saveLead({ ...draftLeadFields(input), ...sections.fields, ...(await draftStamp(tokenLeadId!, last, sections.message)) }, tokenLeadId!);
            return { saved: true, token: mintDraftToken(tokenLeadId!) };
        }
        const match = await findEnquiryLead(input.email, input.idNumber, person, null);
        if (match.isDuplicate) return { saved: false };
        if (match.reuseLeadId) {
            // Their earlier unfinished enquiry, a deactivated lead or an Opted Out one: the answers so far only. Its owner,
            // lead source and status stay until they submit (a consultant who closed it is not overruled by a visit).
            // Its notes are rewritten only when they are still the draft's own (draftStamp).
            const fields = { ...draftLeadFields(input), ...sections.fields, ...(await draftStamp(match.reuseLeadId, last, sections.message)) };
            if (match.existingContactId) fields["riivo_ExistingContact@odata.bind"] = `/contacts(${match.existingContactId})`;
            // Daniel, 10 Dec 2026: a drop-off has the same owner and tax consultant as a submitted enquiry. When they came
            // through a consultant's or associate's link, that person takes the lead now, as on a new lead.
            if (input.marketerSlug.trim()) {
                try {
                    const m = await resolveMarketer(input.marketerSlug, { taxConsultants: true });
                    if (m) {
                        fields["ownerid@odata.bind"] = `/systemusers(${m.id})`;
                        fields[m.taxConsultant ? "riivo_TaxConsultant@odata.bind" : "riivo_Marketer@odata.bind"] = `/systemusers(${m.id})`;
                        fields.riivo_leadsource = LEAD_SOURCE_TAX_CONSULTANT;
                        if (!m.taxConsultant) fields.riivo_marketerattribution = MARKETER_ATTRIBUTION_MAGIC_LINK;
                    }
                } catch (err) { console.error('[Tax enquiry] Marketer lookup failed for the saved enquiry:', err); }
            }
            await saveLead(fields, match.reuseLeadId);
            return { saved: true, token: mintDraftToken(match.reuseLeadId) };
        }
        // A new lead, owned and routed as a submitted enquiry would be (the link's tax consultant or associate, else
        // TTT Tax Crew). The flows that act on a new lead wait for "Finished".
        const created = await submitTargetData({
            clientType: input.clientType ?? 0,
            name: person.name,
            email: input.email.trim(),
            phone: input.mobile,
            idNumber: input.idNumber,
            message: sections.message,
            marketerSlug: input.marketerSlug.trim() || undefined,
            whatsappOptIn: false,
        // Introductory Mail Sent is set now, while the lead is CREATED (which starts no email flow), and never later: the
        // CRM's intro flow fires when it changes on an existing lead, and would email the intro and LoE pack at submit.
        }, 'tax', {
            sendEmails: false, skipLoeLink: true,
            extraLeadFields: {
                ...draftLeadFields(input), ...sections.fields, riivo_introductorymailsent: true,
                riivo_websitelaststep: WEBSITE_LAST_STEP[last - 1], riivo_websitelastsaved: new Date().toISOString(),
            },
        });
        const leadId = 'dynamicsId' in created ? created.dynamicsId : null;
        return leadId ? { saved: true, token: mintDraftToken(leadId) } : { saved: false };
    } catch (err) {
        console.error('[Tax enquiry] Background save of a section failed (submit saves everything anyway):', err);
        return { saved: false };
    }
}

export async function submitTaxEnquiry(input: TaxEnquiryInput): Promise<TaxEnquiryResult> {
    const problem = firstProblem(input);
    if (problem) return { success: false, error: problem };

    const firstName = input.firstName.trim(), surname = input.surname.trim(), fullName = `${firstName} ${surname}`;
    const incomeLabels = INCOME_TYPES.filter(t => input.incomeTypes.includes(t.value)).map(t => (t.value === INCOME_OTHER && input.otherIncome.trim() ? `Other: ${input.otherIncome.trim()}` : t.label));
    const helpLabel = HELP_WITH.find(h => h.value === input.helpWith)?.label ?? '';
    let industryId = GUID_RE.test(input.industryId) ? input.industryId : '';
    // A name typed under "Other", or picked from the form's own copy of the list, becomes the industry record when one
    // has that name; otherwise it is kept as text in riivo_otherindustry.
    let typedIndustry = input.industryId === 'other' ? input.otherIndustry.trim() : '';
    if (!industryId && typedIndustry) {
        try {
            const hit = (await getIndustries()).find((i: { id: string; name: string }) => i.name.toLowerCase() === typedIndustry.toLowerCase());
            if (hit) { industryId = hit.id; typedIndustry = ''; }
        } catch { /* kept as text */ }
    }
    // The team email and My Day read the lead's notes ("Message: ..."), so the answers are written there too.
    const message = [
        input.notes.trim(),
        `Income: ${incomeLabels.join(', ')}`,
        `Service: ${input.services.join(', ')}`,
        `Help with: ${helpLabel}`,
        input.taxNumber ? `Tax number: ${input.taxNumber}` : '',
        input.jobTitle.trim() ? `Job title: ${input.jobTitle.trim()}` : '',
        input.company.trim() ? `Company: ${input.company.trim()}` : '',
        typedIndustry ? `Industry: ${typedIndustry}` : '',
    ].filter(Boolean).join('\n');
    const codes = sourceCodesFor(input.incomeTypes);

    // TTTFG-5925 (10 Dec 2026): carry on with the lead step 1 saved (this browser's token), or with the person's own
    // unfinished enquiry, deactivated or Opted Out lead from before (matched by ID number). Already a Tax client, or an
    // open lead: the duplicate screen, as before. When the lookup itself fails the enquiry is still saved, as a new lead.
    const person = { name: fullName, idNumber: input.idNumber };
    const tokenLeadId = leadIdFromDraftToken(input.draftToken);
    let reuseLeadId: string | null = null;
    let existingContactId: string | null = null;
    if (process.env.DYNAMICS_CLIENT_ID) {
        try {
            const match = await findEnquiryLead(input.email, input.idNumber, person, tokenLeadId);
            if (match.isDuplicate) {
                const entered = input.referralCode.trim().toLowerCase(), own = (match.referralCodeOnFile || '').trim().toLowerCase();
                return { success: false, duplicate: entered && own && entered === own ? 'own-code' : match.kind };
            }
            existingContactId = match.existingContactId;
            reuseLeadId = (await ownDraftLead(tokenLeadId, person)) ? tokenLeadId : match.reuseLeadId;
        } catch (err) {
            console.error('[Tax enquiry] Lead lookup failed; saving as a new lead:', err);
            reuseLeadId = (await ownDraftLead(tokenLeadId, person)) ? tokenLeadId : null;
        }
    }
    // Submitted: "Finished" (the flows that waited start now), and a lead carried on with is active again (also out
    // of Opted Out), with this enquiry's routing, answers and WhatsApp choice (the latest answer wins).
    const carryOn: Record<string, unknown> = { riivo_websiteenquiry: WEBSITE_ENQUIRY_FINISHED };
    if (reuseLeadId) {
        carryOn.statecode = 0;
        carryOn.statuscode = 1;
        if (existingContactId) carryOn["riivo_ExistingContact@odata.bind"] = `/contacts(${existingContactId})`;
    }

    const save = (existingLeadId?: string) => submitTargetData({
        clientType: input.clientType ?? 0,
        name: fullName,
        email: input.email.trim(),
        phone: input.mobile,
        idNumber: input.idNumber,
        industry: industryId || undefined,
        message,
        referralCode: input.referralCode.trim() || undefined,
        referralSource: input.referralSource.trim() || undefined,
        marketerSlug: input.marketerSlug.trim() || undefined,
        whatsappOptIn: input.whatsappOptIn === true,
    }, 'tax', {
        sendEmails: false,
        skipLoeLink: true,
        existingLeadId,
        extraLeadFields: {
            ...(existingLeadId ? carryOn : { riivo_websiteenquiry: WEBSITE_ENQUIRY_FINISHED }),
            // Daniel, 9 Dec 2026: the enquiry sends its own welcome email and the T&Cs tick is the LoE, so the CRM's first
            // Lead Conversion Process stage (Introductory Mail Sent, locked on the form) is done. Set ON CREATE only: the
            // flows that email the intro and LoE pack fire when this column is CHANGED on an existing lead, not on a new one
            // (proven in Dev 9 Dec: a lead created with it set started neither).
            // 10 Dec 2026: so it is never set on an UPDATE. The lead step 1 made already has it (set when created); a
            // deactivated or Opted Out lead carried on with keeps what it had, because setting it would email the client
            // the CRM's intro and LoE pack. (Prod's intro flow has its own unmanaged copy, so no flow filter reaches it.)
            ...(existingLeadId ? {} : { riivo_introductorymailsent: true }),
            // 11 Dec 2026: submitted is section 5 (Confirm), the highest, so it never lowers the number.
            riivo_websitelaststep: WEBSITE_LAST_STEP[4],
            riivo_websitelastsaved: new Date().toISOString(),
            riivo_introductorymailsenddate: new Date().toISOString(),
            ttt_firstname: firstName,
            ttt_lastname: surname,
            // Daniel, 3 Dec 2026: the birth date is the ID number's first 6 digits (left empty when they are not a date).
            ttt_birthdate: birthDateFromSaId(input.idNumber) || null,
            riivo_incometaxnumber: input.taxNumber || null,
            riivo_incometypes: input.incomeTypes.join(','),
            riivo_sourcecode: codes.length ? codes.join(',') : null,
            riivo_requestedservice: input.services.join('; '),
            riivo_helpwith: input.helpWith,
            riivo_jobtitle: input.jobTitle.trim() || null,
            // An individual's employer: the CRM form keeps it beside Job Title (riivo_companyname is a business client's own name).
            riivo_company: input.company.trim() || null,
            riivo_otherindustry: typedIndustry || null,
            riivo_emailoptin: input.marketingOptIn,
            // Daniel, 3 Dec 2026: no LoE signing page follows, so the bank details come from the enquiry (all or none).
            ...(input.accountNumber ? {
                riivo_bankname: input.bankName.trim(),
                riivo_accountname: input.accountName.trim(),
                riivo_accounttype: input.accountType,
                riivo_accountnumber: input.accountNumber,
                riivo_branchnamecode: input.branchCode,
            } : {}),
        },
    });
    let result: Awaited<ReturnType<typeof save>>;
    try {
        result = await save(reuseLeadId ?? undefined);
    } catch (err) {
        // The lead carried on with is gone or cannot take the update (a consultant deleted it meanwhile): a new lead,
        // with the usual duplicate check.
        if (!reuseLeadId || !/not found|does not exist/i.test(err instanceof Error ? err.message : String(err))) throw err;
        console.warn('[Tax enquiry] Could not update the earlier lead; saving a new one:', err);
        result = await save();
    }
    if ('duplicate' in result && result.duplicate) return { success: false, duplicate: result.duplicate };
    if ('simulated' in result && result.simulated) {
        console.warn('[Tax enquiry] Dynamics not configured: nothing saved, no emails sent.', { name: fullName, incomeTypes: input.incomeTypes, sourceCodes: codes, services: input.services });
        return { success: true, simulated: true };
    }
    const leadId = 'dynamicsId' in result ? result.dynamicsId : null;
    if (!leadId) return { success: false, error: 'Your enquiry was not saved. Please try again.' };

    // The Terms & Conditions acceptance: the signed LoE.
    const signedAt = new Date();
    const signedAtIso = signedAt.toISOString();
    const signedAtDisplay = signedAt.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'long', timeStyle: 'short' });
    const referenceId = buildReferenceId(leadId, signedAt);
    let ipAddress = '';
    try { const h = await headers(); ipAddress = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || ''; } catch { ipAddress = ''; }
    // TTTFG-5925 (Daniel, 3 Dec 2026): the visitor sees the thank-you as soon as the lead exists. The signed PDF, the
    // note, the LoE columns, the file and the emails (about 10 seconds) run straight after the response, in this order.
    after(async () => {
        let industryName = typedIndustry;
        if (industryId) { try { industryName = (await getIndustries()).find((i: { id: string; name: string }) => i.id === industryId)?.name || ''; } catch { /* the PDF shows no industry */ } }

        const metadata: SignatureMetadata = {
            fullName, leadId, referenceId, signedAtIso, signedAtDisplay, ipAddress, userAgent: input.userAgent || '',
            documentVersion: LOE_DOCUMENT_VERSION, optOutMarketing: !input.marketingOptIn,
            idNumber: input.idNumber, taxNumber: input.taxNumber, bankName: input.bankName.trim(), accountName: input.accountName.trim(),
            accountType: input.accountType, accountNumber: input.accountNumber, branchCode: input.branchCode,
            email: input.email.trim(), phone: input.mobile, physicalAddress: '', industry: industryName,
            acceptanceMethod: 'Ticked "I have read and accept the Letter of Engagement and Terms and Conditions" on the website Tax enquiry',
        };
        const signedFilename = `TTT-LoE-Accepted-${signedAtIso.slice(0, 10)}-${leadId.slice(0, 8)}.pdf`;
        let signedPdfBase64 = '';
        try {
            signedPdfBase64 = Buffer.from(await buildSignedLoePdf(await loadLoeSourceBytes(), '', metadata)).toString('base64');
        } catch (err) {
            // The lead is in; without the PDF the LoE columns still record the acceptance and a consultant can follow up.
            console.error('[Tax enquiry] Failed to build the accepted LoE PDF:', err);
        }
        if (signedPdfBase64) {
            try {
                await createRecord('annotations', {
                    subject: 'Signed Letter of Engagement (Terms & Conditions accepted)',
                    filename: signedFilename,
                    documentbody: signedPdfBase64,
                    mimetype: 'application/pdf',
                    isdocument: true,
                    notetext: `Reference: ${referenceId}\nAccepted by: ${fullName}\nAccepted at: ${signedAtIso}\nHow: ticked "I have read and accept the Letter of Engagement and Terms and Conditions" on the website Tax enquiry\nDocument version: ${LOE_DOCUMENT_VERSION}\nIP: ${ipAddress || 'n/a'}\nTax updates (clause 11.3): ${input.marketingOptIn ? 'yes' : 'opted out'}`,
                    'objectid_new_lead@odata.bind': `/new_leads(${leadId})`,
                });
            } catch (err) { console.error('[Tax enquiry] Failed to save the accepted LoE note:', err); }
        }
        try {
            await updateRecord('new_leads', leadId, {
                riivo_loesigned: true,
                riivo_loesignedat: signedAtIso,
                riivo_loesubmitted: true,
                riivo_loesubmissiondate: signedAtIso,
                riivo_loereceived: true,
                riivo_loe_signedname: fullName,
                // My Day reads "T&Cs <version> / <reference>" as a website T&Cs acceptance (LeadRules.tcVersion).
                riivo_loereference: `T&Cs ${LOE_DOCUMENT_VERSION} / ${referenceId}`,
                riivo_loemarketingouput: !input.marketingOptIn,
            });
        } catch (err) { console.error('[Tax enquiry] Failed to record the T&Cs acceptance on the lead:', err); }
        if (signedPdfBase64) {
            try { await uploadFileColumn('new_leads', leadId, 'riivo_signedletterofengagement', new Uint8Array(Buffer.from(signedPdfBase64, 'base64')), signedFilename); }
            catch (err) { console.warn('[Tax enquiry] Failed to upload the accepted LoE to riivo_signedletterofengagement (the note has it):', err); }
        }
        try { await notifyBotLoeSigned(leadId); } catch (err) { console.error('[Tax enquiry] LoE signed notification failed:', err); }

        // Emails: the team's new-lead email with every answer, then the client's copy of what they accepted (the same email
        // a drawn signature sends, which also tells the team the LoE is in). No separate thank-you or signing link.
        const crmBaseUrl = process.env.DYNAMICS_RESOURCE_URL?.replace(/\/$/, '') || '';
        const crmLink = crmBaseUrl ? `${crmBaseUrl}/main.aspx?pagetype=entityrecord&etn=new_lead&id=${leadId}` : '';
        let marketerEmail: string | null = null;
        if (input.marketerSlug.trim()) { try { marketerEmail = (await resolveMarketer(input.marketerSlug, { taxConsultants: true }))?.email ?? null; } catch { marketerEmail = null; } }
        try {
            await sendTeamNotificationEmail({ name: fullName, email: input.email.trim(), phone: input.mobile, clientType: 0, industryName: industryName || undefined, message }, 'tax', leadId, marketerEmail);
        } catch (err) { console.error('[Tax enquiry] Team email failed:', err); }
        if (signedPdfBase64) {
            try {
                await sendSignedLoeEmails({ clientEmail: input.email.trim(), clientName: fullName, referenceId, signedAtDisplay, signedPdfBase64, signedPdfFilename: signedFilename, crmLink, teamRecipientOverride: marketerEmail, variant: 'taxEnquiry' });
            } catch (err) { console.error('[Tax enquiry] Accepted LoE emails failed:', err); }
        }
    });
    return { success: true };
}
