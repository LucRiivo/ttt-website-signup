// The website Tax enquiry (TTTFG-5925, Daniel, 2 Dec 2026): the answers, their checks and how they map to the
// new_lead columns in Dynamics. Shared by the form (client) and the submit action (server), so both check the same way.

/** new_lead.riivo_incometypes (multi-select, local choice). Daniel, 9 Dec 2026 (demo feedback): Unemployed added
 *  (463630008, 2Tables) and the list in alphabetical order, with Other and Not sure kept last. */
export const INCOME_TYPES = [
    { value: 463630003, label: 'Business / self-employed income' },
    { value: 463630001, label: 'Commission' },
    { value: 463630005, label: 'Foreign income' },
    { value: 463630004, label: 'Rental income' },
    { value: 463630000, label: 'Salary / PAYE' },
    { value: 463630002, label: 'Travel allowance' },
    { value: 463630008, label: 'Unemployed' },
    { value: 463630006, label: 'Other' },
    { value: 463630007, label: 'Not sure' },
] as const;
export const INCOME_OTHER = 463630006;
export const INCOME_NOT_SURE = 463630007;

/** new_lead.riivo_helpwith (choice). Alphabetical, Unsure last (Daniel, 9 Dec 2026). */
export const HELP_WITH = [
    { value: 463630001, label: 'Resolve a SARS issue' },
    { value: 463630000, label: 'Submit a return' },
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

/** Saved as text in new_lead.riivo_requestedservice, several joined with "; ". Alphabetical, Other last (Daniel, 9 Dec 2026). */
export const SERVICES = [
    'Personal income tax return',
    'Provisional tax assistance',
    'SARS audit / objection / dispute',
    'Tax advice or consultation',
    'Tax registration or SARS administration',
    'Other',
] as const;

/** new_lead.riivo_clienttype (choice), the same options as the old Tax form. Daniel, 3 Dec 2026. */
export const CLIENT_TYPES = [
    { value: 0, label: 'Individual' },
    { value: 1, label: 'Business' },
    { value: 2, label: 'Private Company' },
    { value: 3, label: 'Closed Corporation' },
    { value: 4, label: 'Business Trust' },
    { value: 5, label: 'Sole Proprietorship' },
] as const;

/** new_lead.riivo_accounttype is text; the same values as the LoE signing page writes. */
export const ACCOUNT_TYPES = [
    { value: 'Cheque', label: 'Cheque / Current' },
    { value: 'Savings', label: 'Savings' },
    { value: 'Transmission', label: 'Transmission' },
    { value: 'Business', label: 'Business' },
    { value: 'Other', label: 'Other' },
] as const;

/** South African banks for the bank name search (Daniel, 3 Dec 2026). `code` is the bank's universal branch code, filled
 *  in when the bank is picked and still editable; it is given only where public lists agree (checked 3 Dec 2026). */
export const SA_BANKS: readonly { name: string; code?: string }[] = [
    { name: 'Absa Bank', code: '632005' },
    { name: 'Access Bank' },
    { name: 'African Bank', code: '430000' },
    { name: 'Albaraka Bank' },
    { name: 'Bank Zero' },
    { name: 'Bidvest Bank' },
    { name: 'Capitec Bank', code: '470010' },
    { name: 'Capitec Business' },
    { name: 'Discovery Bank', code: '679000' },
    { name: 'First National Bank (FNB)', code: '250655' },
    { name: 'Grindrod Bank' },
    { name: 'HBZ Bank' },
    { name: 'Investec Bank Limited', code: '580105' },
    { name: 'Nedbank', code: '198765' },
    { name: 'Old Mutual Bank' },
    { name: 'Postbank' },
    { name: 'Sasfin Bank' },
    { name: 'Standard Bank', code: '051001' },
    { name: 'TymeBank', code: '678910' },
    { name: 'Ubank' },
];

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
const ACCOUNT_NAME_RE = new RegExp(`^[${L}][${L} .&'’-]*$`);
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

/** The birth date in a South African ID number (YYMMDD, the first 6 digits) as YYYY-MM-DD, or '' when those digits are
 *  not a real date. The 2000s unless that is after today, then the 1900s (Daniel, 3 Dec 2026: a two-digit year above
 *  this year's is the 1900s; a date later this year counts as the 1900s too, never a birth date in the future). */
export function birthDateFromSaId(id: string, today: Date = new Date()): string {
    const m = /^(\d{2})(\d{2})(\d{2})/.exec(id.trim());
    if (!m) return '';
    const yy = Number(m[1]), mm = Number(m[2]), dd = Number(m[3]);
    const todayKey = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    const y = ((2000 + yy) * 10000 + mm * 100 + dd > todayKey ? 1900 : 2000) + yy;
    const d = new Date(Date.UTC(y, mm - 1, dd));
    if (d.getUTCFullYear() !== y || d.getUTCMonth() !== mm - 1 || d.getUTCDate() !== dd) return '';
    return `${y}-${m[2]}-${m[3]}`;
}

export const check = {
    firstName: (v: string) => (!v.trim() ? 'Enter your first name.' : !NAME_RE.test(v.trim()) ? 'First name can only contain letters.' : v.trim().length < 2 ? 'First name must be at least 2 letters.' : ''),
    surname: (v: string) => (!v.trim() ? 'Enter your surname.' : !NAME_RE.test(v.trim()) ? 'Surname can only contain letters.' : v.trim().length < 2 ? 'Surname must be at least 2 letters.' : ''),
    mobile: (v: string) => (!v ? 'Enter your mobile number.' : !/^\d+$/.test(v) ? 'Mobile number can only contain digits.' : v.length !== 10 ? `Mobile number must be exactly 10 digits (${v.length} entered).` : ''),
    email: (v: string) => (!v.trim() ? 'Enter your email address.' : !v.includes('@') ? 'Email address must include an @.' : !EMAIL_RE.test(v.trim()) ? 'Enter a valid email address, for example name@example.co.za.' : ''),
    idNumber: (v: string) => (!v ? 'Enter your SA ID number.' : !/^\d+$/.test(v) ? 'ID number can only contain digits.' : v.length !== 13 ? `ID number must be exactly 13 digits (${v.length} entered).` : ''), // 13 digits is enough; no SA ID checksum (Daniel, 2 Dec 2026)
    taxNumber: (v: string) => (!v ? 'Enter your SARS tax number. Use "I can’t find my tax number?" below if you don’t have it.' : !/^\d+$/.test(v) ? 'Tax number can only contain digits.' : v.length !== 10 ? `A SARS tax number is exactly 10 digits (${v.length} entered).` : !/^[01239]/.test(v) ? 'A SARS tax number starts with 0, 1, 2, 3 or 9.' : ''),
    otherText: (v: string, what: string) => (!v.trim() ? `Tell us ${what}.` : !FREE_TEXT_RE.test(v.trim()) ? 'This answer cannot contain < or >.' : ''),
    jobTitle: (v: string) => (!v.trim() ? '' : !FREE_TEXT_RE.test(v.trim()) ? 'Job title cannot contain < or >.' : ''),
    company: (v: string) => (!v.trim() ? '' : !FREE_TEXT_RE.test(v.trim()) ? 'Company name cannot contain < or >.' : ''),
    clientType: (v: number | null) => (CLIENT_TYPES.some(c => c.value === v) ? '' : 'Choose your client type.'),
    // Bank details are optional, but once one is filled in the rest are needed for a SARS refund (Daniel, 3 Dec 2026).
    bankName: (v: string, any: boolean) => (!v.trim() ? (any ? 'Choose your bank.' : '') : !FREE_TEXT_RE.test(v.trim()) ? 'Bank name cannot contain < or >.' : v.trim().length > 60 ? 'Bank name is too long.' : ''),
    accountName: (v: string, any: boolean) => (!v.trim() ? (any ? 'Enter the name on the account.' : '') : !ACCOUNT_NAME_RE.test(v.trim()) ? "Account name can only contain letters, spaces and . & ' -" : v.trim().length < 2 ? 'Account name must be at least 2 letters.' : ''),
    accountType: (v: string, any: boolean) => (!v ? (any ? 'Choose the account type.' : '') : ACCOUNT_TYPES.some(a => a.value === v) ? '' : 'Choose the account type.'),
    accountNumber: (v: string, any: boolean) => (!v ? (any ? 'Enter the account number.' : '') : !/^\d+$/.test(v) ? 'Account number can only contain digits.' : v.length < 7 || v.length > 11 ? `An account number is 7 to 11 digits (${v.length} entered).` : ''),
    branchCode: (v: string, any: boolean) => (!v ? (any ? 'Enter the branch code.' : '') : !/^\d+$/.test(v) ? 'Branch code can only contain digits.' : v.length !== 6 ? `A branch code is 6 digits (${v.length} entered).` : ''),
};
/** True when any bank answer is filled in: then all five are checked as required. */
export const anyBank = (x: Pick<TaxEnquiryInput, 'bankName' | 'accountName' | 'accountType' | 'accountNumber' | 'branchCode'>) =>
    [x.bankName.trim(), x.accountName.trim(), x.accountType, x.accountNumber, x.branchCode].some(Boolean);

/** What the form sends to the submit action. */
export interface TaxEnquiryInput {
    firstName: string;
    surname: string;
    mobile: string;
    email: string;
    idNumber: string;
    taxNumber: string;
    clientType: number | null;
    incomeTypes: number[];
    otherIncome: string;
    services: string[];
    helpWith: number | null;
    industryId: string;
    otherIndustry: string;
    jobTitle: string;
    company: string;
    bankName: string;
    accountName: string;
    accountType: string;
    accountNumber: string;
    branchCode: string;
    notes: string;
    acceptedTerms: boolean;
    marketingOptIn: boolean;
    /** Daniel, 9 Dec 2026: WhatsApp updates (riivo_whatsappoptin on the lead). */
    whatsappOptIn: boolean;
    referralCode: string;
    referralSource: string;
    marketerSlug: string;
    userAgent?: string;
    /** TTTFG-5925 (10 Dec 2026): the token of the lead step 1 saved in the background, if that save worked. */
    draftToken?: string;
}

/** new_lead.riivo_websitelaststep (TTTFG-5925, Daniel, 11 Dec 2026): the last section of the enquiry the person finished.
 *  Index 0 is section 1 "Your details" ... index 4 is section 5 "Confirm" (set when they submit). */
export const WEBSITE_LAST_STEP = [463630001, 463630002, 463630003, 463630004, 463630005] as const;

/** A background save of the sections finished so far (TTTFG-5925). Step 1 ("Your details") since 10 Dec 2026; since
 *  11 Dec 2026 every Next saves its section too, so the lead shows which section they stopped at. */
export type TaxEnquiryDraftInput = Pick<TaxEnquiryInput, 'firstName' | 'surname' | 'mobile' | 'email' | 'idNumber' | 'taxNumber' | 'clientType' | 'marketerSlug'> & {
    /** The token the last save gave this browser, if any. */
    draftToken?: string;
    /** The section just finished, 1 to 4 (1 when left out). The answers of sections 2 to lastStep come with it. */
    lastStep?: number;
} & Partial<Pick<TaxEnquiryInput, 'incomeTypes' | 'otherIncome' | 'services' | 'helpWith' | 'industryId' | 'otherIndustry' | 'jobTitle' | 'company'>>;

/** The section a draft says it finished: a whole number from 1 to 4, else 1. */
export const draftLastStep = (x: Pick<TaxEnquiryDraftInput, 'lastStep'>): number =>
    typeof x.lastStep === 'number' && Number.isInteger(x.lastStep) && x.lastStep >= 1 && x.lastStep <= 4 ? x.lastStep : 1;

/** Step 1's checks: the same as the form's, for the server to run again before it saves anything. */
export function firstStepProblem(x: TaxEnquiryDraftInput): string {
    return [check.firstName(x.firstName), check.surname(x.surname), check.mobile(x.mobile), check.email(x.email), check.idNumber(x.idNumber),
        check.taxNumber(x.taxNumber), check.clientType(x.clientType)].find(Boolean) ?? '';
}

const GUID_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The checks of every section a draft says it finished (the form's own Next checks), for the server to run again. */
export function draftProblem(x: TaxEnquiryDraftInput): string {
    const last = draftLastStep(x);
    const income = x.incomeTypes ?? [], services = x.services ?? [];
    const list = [
        firstStepProblem(x),
        last >= 2 && !(income.length && income.every(v => INCOME_TYPES.some(t => t.value === v))) ? 'Tick at least one type of income.' : '',
        last >= 2 && income.includes(INCOME_OTHER) ? check.otherText(x.otherIncome ?? '', 'what other income you receive') : '',
        last >= 3 && !(services.length && services.every(v => (SERVICES as readonly string[]).includes(v))) ? 'Choose at least one service.' : '',
        last >= 3 && !HELP_WITH.some(h => h.value === x.helpWith) ? 'Choose what you would like help with.' : '',
        last >= 4 && !!x.industryId && x.industryId !== 'other' && !GUID_ID.test(x.industryId) ? 'Choose your industry.' : '',
        last >= 4 && x.industryId === 'other' ? check.otherText(x.otherIndustry ?? '', 'your industry') : '',
        last >= 4 ? check.jobTitle(x.jobTitle ?? '') : '',
        last >= 4 ? check.company(x.company ?? '') : '',
    ];
    return list.find(Boolean) ?? '';
}

/** Every check the form runs, in one place, for the server to run again. Returns the first problem, or ''. */
export function firstProblem(x: TaxEnquiryInput): string {
    const list = [
        check.firstName(x.firstName), check.surname(x.surname), check.mobile(x.mobile), check.email(x.email), check.idNumber(x.idNumber), check.taxNumber(x.taxNumber),
        x.incomeTypes.length ? '' : 'Tick at least one type of income.',
        x.incomeTypes.includes(INCOME_OTHER) ? check.otherText(x.otherIncome, 'what other income you receive') : '',
        x.services.length && x.services.every(v => (SERVICES as readonly string[]).includes(v)) ? '' : 'Choose at least one service.',
        HELP_WITH.some(h => h.value === x.helpWith) ? '' : 'Choose what you would like help with.',
        x.industryId === 'other' ? check.otherText(x.otherIndustry, 'your industry') : '',
        check.clientType(x.clientType),
        check.jobTitle(x.jobTitle), check.company(x.company),
        check.bankName(x.bankName, anyBank(x)), check.accountName(x.accountName, anyBank(x)), check.accountType(x.accountType, anyBank(x)),
        check.accountNumber(x.accountNumber, anyBank(x)), check.branchCode(x.branchCode, anyBank(x)),
        x.notes.length > 500 ? 'Keep the additional information under 500 characters.' : '',
        x.acceptedTerms ? '' : 'Tick the box to accept the Terms & Conditions.',
    ];
    return list.find(Boolean) ?? '';
}
