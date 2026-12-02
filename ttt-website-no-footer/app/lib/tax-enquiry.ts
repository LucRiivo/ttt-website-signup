// The website Tax enquiry (TTTFG-5925, Daniel, 2 Dec 2026): the answers, their checks and how they map to the
// new_lead columns in Dynamics. Shared by the form (client) and the submit action (server), so both check the same way.

/** new_lead.riivo_incometypes (multi-select, local choice). */
export const INCOME_TYPES = [
    { value: 463630000, label: 'Salary / PAYE' },
    { value: 463630001, label: 'Commission' },
    { value: 463630002, label: 'Travel allowance' },
    { value: 463630003, label: 'Business / self-employed income' },
    { value: 463630004, label: 'Rental income' },
    { value: 463630005, label: 'Foreign income' },
    { value: 463630006, label: 'Other' },
    { value: 463630007, label: 'Not sure' },
] as const;
export const INCOME_OTHER = 463630006;
export const INCOME_NOT_SURE = 463630007;

/** new_lead.riivo_helpwith (choice). */
export const HELP_WITH = [
    { value: 463630000, label: 'Submit a return' },
    { value: 463630001, label: 'Resolve a SARS issue' },
    { value: 463630002, label: 'Understand / plan my taxes' },
    { value: 463630003, label: 'Unsure' },
] as const;

/** The industries in Dataverse (riivo_industry, 61 active in Dev on 2 Dec 2026). The form lists Dataverse's own records
 *  when it can read them; this copy is only shown when it can't, and the server matches the picked name back to its
 *  record, so a lead never loses the industry. */
export const COMMON_INDUSTRIES = [
    'Academic Researcher', 'Accounting', 'Admin / Office Support', 'Agriculture / Farming', 'Business Owner', 'Construction',
    'Consulting', 'Content Creator', 'Creative / Designer', 'Dentist', 'Digital Marketer', 'E-commerce', 'Electrician',
    'Engineering', 'Estate Agent', 'Events & Entertainment', 'Financial Advisor', 'Fitness', 'Freelancer',
    'Health & Wellness Practitioner', 'Hospitality & Tourism', 'Human Resources', 'Import & Export', 'Independent Contractor',
    'Insurance', 'IT Sales', 'Lecturer', 'Legal Services', 'Manufacturing', 'Maritime / Seafaring', 'Medical Doctor',
    'Medical Rep', 'Mining', 'Motor Industry', 'Non-Profit / NGO', 'Nurse', 'Occupational Therapist', 'Photographer',
    'Physiotherapist', 'Pilot', 'Plumber', 'Professional Athlete', 'Property Broker', 'Psychologist', 'Real Estate Developer',
    'Recruitment', 'Renewable Energy', 'Restaurant & Catering', 'Retail', 'Security Services', 'SME', 'Software Developer',
    'Sportsman or Sportswoman', 'Teacher', 'Technician', 'Telecoms', 'Transport & Logistics', 'Travel', 'Videographer',
    'Wholesale',
] as const;

/** Saved as text in new_lead.riivo_requestedservice, several joined with "; ". */
export const SERVICES = [
    'Personal income tax return',
    'Provisional tax assistance',
    'SARS audit / objection / dispute',
    'Tax registration or SARS administration',
    'Tax advice or consultation',
    'Other',
] as const;

/** The SARS source codes an income type points to (global choice riivo_sourcecode). The consultant corrects them in
 *  My Day; "Other" and "Not sure" become To be Confirmed. */
const SOURCE_CODE = { tbc: 100000009, c3601: 100000000, c3701: 100000001, c3606: 100000003, c4214: 463630004, c4210: 463630007, c4041: 463630002 };
const CODES_FOR_INCOME: Record<number, number> = {
    463630000: SOURCE_CODE.c3601, // Salary / PAYE: 3601
    463630001: SOURCE_CODE.c3606, // Commission: 3606
    463630002: SOURCE_CODE.c3701, // Travel allowance: 3701
    463630003: SOURCE_CODE.c4214, // Business / self-employed: 4214
    463630004: SOURCE_CODE.c4210, // Rental income: 4210
    463630005: SOURCE_CODE.c4041, // Foreign income: 4041
    463630006: SOURCE_CODE.tbc,   // Other
    463630007: SOURCE_CODE.tbc,   // Not sure
};
export function sourceCodesFor(incomeTypes: number[]): number[] {
    return [...new Set(incomeTypes.map(t => CODES_FOR_INCOME[t]).filter((c): c is number => c != null))].sort((a, b) => a - b);
}

// ---- Checks (the same on screen and on the server) ------------------------------------------------------------------
const L = 'A-Za-zÀ-ÖØ-öø-ÿ';
const NAME_RE = new RegExp(`^[${L}]+(?:[ '’-][${L}]+)*$`);
/** Job title and company name: letters, numbers and punctuation; only < > and control characters are refused. */
const FREE_TEXT_RE = /^[^<>\u0000-\u001f]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** A South African ID number: 13 digits, a real date of birth, citizenship 0 or 1, and the Luhn check digit. */
export function validSaId(v: string): boolean {
    if (!/^\d{13}$/.test(v)) return false;
    let s = 0;
    for (let i = 0; i < 13; i++) { let d = Number(v[12 - i]); if (i % 2) { d *= 2; if (d > 9) d -= 9; } s += d; }
    if (s % 10 !== 0) return false;
    const yy = Number(v.slice(0, 2)), mm = Number(v.slice(2, 4)), dd = Number(v.slice(4, 6));
    const okDate = (y: number) => { const d = new Date(y, mm - 1, dd); return d.getFullYear() === y && d.getMonth() === mm - 1 && d.getDate() === dd; };
    if (!(okDate(1900 + yy) || okDate(2000 + yy))) return false;
    return v[10] === '0' || v[10] === '1';
}

export const check = {
    firstName: (v: string) => (!v.trim() ? 'Enter your first name.' : !NAME_RE.test(v.trim()) ? 'First name can only contain letters.' : v.trim().length < 2 ? 'First name must be at least 2 letters.' : ''),
    surname: (v: string) => (!v.trim() ? 'Enter your surname.' : !NAME_RE.test(v.trim()) ? 'Surname can only contain letters.' : v.trim().length < 2 ? 'Surname must be at least 2 letters.' : ''),
    mobile: (v: string) => (!v ? 'Enter your mobile number.' : !/^\d+$/.test(v) ? 'Mobile number can only contain digits.' : v.length !== 10 ? `Mobile number must be exactly 10 digits (${v.length} entered).` : ''),
    email: (v: string) => (!v.trim() ? 'Enter your email address.' : !v.includes('@') ? 'Email address must include an @.' : !EMAIL_RE.test(v.trim()) ? 'Enter a valid email address, for example name@example.co.za.' : ''),
    idNumber: (v: string) => (!v ? 'Enter your SA ID number.' : !/^\d+$/.test(v) ? 'ID number can only contain digits.' : v.length !== 13 ? `ID number must be exactly 13 digits (${v.length} entered).` : !validSaId(v) ? 'This is not a valid SA ID number. Please check it.' : ''),
    taxNumber: (v: string) => (!v ? '' : !/^\d+$/.test(v) ? 'Tax number can only contain digits.' : v.length !== 10 ? `A SARS tax number is exactly 10 digits (${v.length} entered).` : !/^[01239]/.test(v) ? 'A SARS tax number starts with 0, 1, 2, 3 or 9.' : ''),
    otherText: (v: string, what: string) => (!v.trim() ? `Tell us ${what}.` : !FREE_TEXT_RE.test(v.trim()) ? 'This answer cannot contain < or >.' : ''),
    jobTitle: (v: string) => (!v.trim() ? '' : !FREE_TEXT_RE.test(v.trim()) ? 'Job title cannot contain < or >.' : ''),
    company: (v: string) => (!v.trim() ? '' : !FREE_TEXT_RE.test(v.trim()) ? 'Company name cannot contain < or >.' : ''),
};

/** What the form sends to the submit action. */
export interface TaxEnquiryInput {
    firstName: string;
    surname: string;
    mobile: string;
    email: string;
    idNumber: string;
    taxNumber: string;
    incomeTypes: number[];
    otherIncome: string;
    services: string[];
    helpWith: number[];
    industryId: string;
    otherIndustry: string;
    jobTitle: string;
    company: string;
    notes: string;
    acceptedTerms: boolean;
    marketingOptIn: boolean;
    referralCode: string;
    referralSource: string;
    marketerSlug: string;
    userAgent?: string;
}

/** Every check the form runs, in one place, for the server to run again. Returns the first problem, or ''. */
export function firstProblem(x: TaxEnquiryInput): string {
    const list = [
        check.firstName(x.firstName), check.surname(x.surname), check.mobile(x.mobile), check.email(x.email), check.idNumber(x.idNumber), check.taxNumber(x.taxNumber),
        x.incomeTypes.length ? '' : 'Tick at least one type of income.',
        x.incomeTypes.includes(INCOME_OTHER) ? check.otherText(x.otherIncome, 'what other income you receive') : '',
        x.services.length && x.services.every(v => (SERVICES as readonly string[]).includes(v)) ? '' : 'Choose at least one service.',
        x.helpWith.length && x.helpWith.every(v => HELP_WITH.some(h => h.value === v)) ? '' : 'Choose at least one thing you would like help with.',
        x.industryId === 'other' ? check.otherText(x.otherIndustry, 'your industry') : '',
        check.jobTitle(x.jobTitle), check.company(x.company),
        x.notes.length > 500 ? 'Keep the additional information under 500 characters.' : '',
        x.acceptedTerms ? '' : 'Tick the box to accept the Terms & Conditions.',
    ];
    return list.find(Boolean) ?? '';
}
