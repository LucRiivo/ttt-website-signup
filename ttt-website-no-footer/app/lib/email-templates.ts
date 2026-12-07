export interface EmailData {
    name?: string;
    contactPerson?: string;
    email: string;
    phone: string;
    companyName?: string;
    message?: string;
    notes?: string;
    clientType?: number;
    services?: Record<string, boolean | string | undefined>;
    industryName?: string;
}

export interface ConsultationData {
    date: string;
    time: string;
    accountant: string;
}

export interface ServiceBranding {
    brandName: string;
    serviceLabel: string;
    replyEmail: string;
    phone: string;
    roleTerm: string;
}

const SERVICE_BRANDING: Record<string, ServiceBranding> = {
    tax: {
        brandName: "TTT Tax Services",
        serviceLabel: "tax services",
        replyEmail: "admin@ttt-tax.co.za",
        phone: "010 442 9222",
        roleTerm: "Designated Accountant",
    },
    insurance: {
        brandName: "TTT Financial Group",
        serviceLabel: "insurance services",
        replyEmail: "admin@ttt-insurance.co.za",
        phone: "010 442 9222",
        roleTerm: "Insurance Advisor",
    },
    advisory: {
        brandName: "TTT Financial Group",
        serviceLabel: "financial advisory services",
        replyEmail: "admin@ttt-finance.co.za",
        phone: "010 442 9222",
        roleTerm: "Financial Advisor",
    },
    accounting: {
        brandName: "TTT Adaptive Accounting",
        serviceLabel: "accounting services",
        replyEmail: "registrations@ttt-tax.co.za",
        phone: "010 442 9222",
        roleTerm: "Designated Accountant",
    },
};

export function getServiceBranding(serviceType: string): ServiceBranding {
    return SERVICE_BRANDING[serviceType.toLowerCase()] || SERVICE_BRANDING.accounting;
}

const CLIENT_TYPE_LABELS: Record<number, string> = {
    0: "Individual",
    1: "Business",
    2: "Private Company",
    3: "Closed Corporation",
    4: "Business Trust",
    5: "Sole Proprietorship",
};

const SERVICE_LABELS: Record<string, string> = {
    companyRegistration: "Company Registration",
    vatRegistration: "VAT Registration",
    payeRegistration: "PAYE Registration",
    publicOfficesRegistration: "Public Offices Registration",
    financialStatements: "Financial Statements",
    otherRegistration: "Other Registration",
    fullAccountingRetainer: "Full Accounting Service / Retainer",
    managementAccountsQuarterly: "Management Accounts (Quarterly)",
    finalYearEndAccounts: "Final Year End Accounts",
    companyTaxReturn: "Company Tax Return",
    companyProvisionalReturn: "Company Provisional Return",
    personalTaxReturns: "Personal Tax Returns",
    personalProvisionalReturn: "Personal Provisional Return",
    cipcAnnualReturn: "CIPC Annual Return",
    bookkeeping: "Monthly Bookkeeping",
    payroll: "Payroll Services",
    taxReturns: "Corporate Tax Returns",
    secretarial: "Company Secretarial",
    advisory: "Business Advisory",
    audit: "Independent Review / Audit",
};

function getClientName(data: EmailData): string {
    return data.contactPerson || data.name || "Unknown";
}

function getSelectedServices(services?: Record<string, boolean | string | undefined>): string[] {
    if (!services) return [];
    return Object.entries(services)
        .filter(([k, v]) => v === true && k !== "otherRegistrationDescription")
        .map(([k]) => SERVICE_LABELS[k] || k);
}

export function buildTeamNotificationHtml(data: EmailData, serviceType: string, dynamicsId?: string | null): string {
    const clientName = getClientName(data);
    const clientTypeLabel = CLIENT_TYPE_LABELS[data.clientType ?? 0] || "Unknown";
    const selectedServices = getSelectedServices(data.services);
    const now = new Date().toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" });
    const crmBaseUrl = process.env.DYNAMICS_RESOURCE_URL?.replace(/\/$/, "") || "";
    const crmLink = dynamicsId && crmBaseUrl
        ? `${crmBaseUrl}/main.aspx?pagetype=entityrecord&etn=new_lead&id=${dynamicsId}`
        : "";

    let servicesHtml = "";
    if (selectedServices.length > 0) {
        servicesHtml = `
            <tr>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Services</td>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${selectedServices.join(", ")}</td>
            </tr>`;
    }

    let companyHtml = "";
    if (data.companyName) {
        companyHtml = `
            <tr>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Company</td>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${data.companyName}</td>
            </tr>`;
    }

    const industryHtml = data.industryName
        ? `<tr>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Industry</td>
                <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${data.industryName}</td>
            </tr>`
        : "";

    const notesContent = data.notes || data.message || "N/A";

    return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f4f4f4;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden;">
                    <tr>
                        <td style="background-color: #0077BB; padding: 24px 32px;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 20px;">New Lead Submission</h1>
                            <p style="margin: 4px 0 0; color: #cce5ff; font-size: 14px;">${serviceType.charAt(0).toUpperCase() + serviceType.slice(1)} Services</p>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px 32px;">
                            <p style="margin: 0 0 16px; color: #333; font-size: 14px;">A new lead has been submitted via the website form.</p>
                            <table width="100%" cellpadding="0" cellspacing="0" style="font-size: 14px; color: #333;">
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600; width: 140px;">Name</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${clientName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Email</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;"><a href="mailto:${data.email}" style="color: #0077BB;">${data.email}</a></td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Phone</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${data.phone}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Client Type</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${clientTypeLabel}</td>
                                </tr>${companyHtml}${industryHtml}${servicesHtml}
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Notes</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${notesContent}</td>
                                </tr>
                            </table>
                            ${crmLink ? `<a href="${crmLink}" style="display: inline-block; margin-top: 16px; padding: 10px 20px; background-color: #0077BB; color: #ffffff; text-decoration: none; border-radius: 4px; font-size: 14px;">View in CRM</a>` : ""}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 16px 32px; background-color: #f9f9f9; font-size: 12px; color: #999;">
                            Submitted on ${now}
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

export interface ContactFormData {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    message: string;
}

function escapeHtml(value: string): string {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

export function buildContactFormTeamHtml(data: ContactFormData, dynamicsId?: string | null): string {
    const now = new Date().toLocaleString("en-ZA", { timeZone: "Africa/Johannesburg" });
    const crmBaseUrl = process.env.DYNAMICS_RESOURCE_URL?.replace(/\/$/, "") || "";
    const crmLink = dynamicsId && crmBaseUrl
        ? `${crmBaseUrl}/main.aspx?pagetype=entityrecord&etn=new_lead&id=${dynamicsId}`
        : "";

    const fullName = `${data.firstName} ${data.lastName}`.trim();
    const safeName = escapeHtml(fullName);
    const safeEmail = escapeHtml(data.email);
    const safePhone = escapeHtml(data.phone);
    const safeMessage = escapeHtml(data.message);

    return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f4f4f4;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden;">
                    <tr>
                        <td style="background-color: #0077BB; padding: 24px 32px;">
                            <h1 style="margin: 0; color: #ffffff; font-size: 20px;">New Website Contact</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 24px 32px;">
                            <p style="margin: 0 0 16px; color: #333; font-size: 14px;">A new message has been submitted via the website contact form.</p>
                            <table width="100%" cellpadding="0" cellspacing="0" style="font-size: 14px; color: #333;">
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600; width: 140px;">Name</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${safeName}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Email</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;"><a href="mailto:${safeEmail}" style="color: #0077BB;">${safeEmail}</a></td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600;">Phone</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee;">${safePhone}</td>
                                </tr>
                                <tr>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; color: #555; font-weight: 600; vertical-align: top;">Message</td>
                                    <td style="padding: 8px 12px; border-bottom: 1px solid #eee; white-space: pre-wrap;">${safeMessage}</td>
                                </tr>
                            </table>
                            ${crmLink ? `<a href="${crmLink}" style="display: inline-block; margin-top: 16px; padding: 10px 20px; background-color: #0077BB; color: #ffffff; text-decoration: none; border-radius: 4px; font-size: 14px;">View in CRM</a>` : ""}
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 16px 32px; background-color: #f9f9f9; font-size: 12px; color: #999;">
                            Submitted on ${now}
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

export function buildClientThankYouHtml(
    data: EmailData,
    serviceType: string,
    consultation?: ConsultationData | null,
    footerImageUrl?: string,
    loeSignUrl?: string
): string {
    const clientName = getClientName(data);
    const firstName = clientName.split(" ")[0];
    footerImageUrl = footerImageUrl || process.env.EMAIL_FOOTER_IMAGE_URL || "";
    const logoUrl = process.env.EMAIL_LOGO_URL || "";
    const branding = getServiceBranding(serviceType);

    const loeSection = loeSignUrl ? `
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 6px; margin: 0 0 20px;">
                <tr><td style="padding: 16px 20px; font-size: 14px; color: #333;">
                    <p style="margin: 0 0 8px; font-weight: 600; color: #0077BB;">One last step: Letter of Engagement</p>
                    <p style="margin: 0 0 12px;">Before we can begin work on your matter we need a signed Letter of Engagement. It takes under two minutes to complete.</p>
                    <p style="margin: 0;"><a href="${loeSignUrl}" style="display: inline-block; padding: 10px 18px; background-color: #0077BB; color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600;">Sign Letter of Engagement</a></p>
                    <p style="margin: 12px 0 0; font-size: 12px; color: #666;">This personal link is valid for 72 hours. If it has expired, please reply to this email and we will send a new one.</p>
                </td></tr>
            </table>` : "";

    let consultationSection: string;
    if (consultation) {
        consultationSection = `
            <p style="margin: 0 0 12px; font-style: italic; color: #555;">If a consultation has been booked:</p>
            <p style="margin: 0 0 16px;">Please see below for your 15 min consultation details:</p>
            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #FFFDE7; border: 1px solid #FFF9C4; border-radius: 6px; margin: 0 0 20px;">
                <tr><td style="padding: 16px 20px; font-size: 14px; color: #333;">
                    <strong>Date:</strong> ${consultation.date}<br>
                    <strong>Time:</strong> ${consultation.time}<br>
                    <strong>${branding.roleTerm}:</strong> ${consultation.accountant}
                </td></tr>
            </table>
            <p style="margin: 0 0 16px;">We are looking forward to meeting you.</p>`;
    } else {
        consultationSection = `
            <p style="margin: 0 0 16px;">Please note that we will be in contact with you as soon as possible to continue this process.</p>`;
    }

    return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"></head>
<body style="margin: 0; padding: 0; font-family: Arial, Helvetica, sans-serif; background-color: #f4f4f4;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f4f4f4; padding: 20px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 8px; overflow: hidden;">
                    <tr>
                        <td style="background-color: #0077BB; padding: 24px 32px;">
                            ${logoUrl ? `<img src="${logoUrl}" alt="TTT Logo" height="40" style="display: block; height: 40px; width: auto; margin-bottom: 12px;" />` : ""}
                            <h1 style="margin: 0; color: #ffffff; font-size: 20px;">${branding.brandName}</h1>
                        </td>
                    </tr>
                    <tr>
                        <td style="padding: 32px;">
                            <p style="margin: 0 0 16px; font-size: 14px; color: #333;">Dear ${firstName},</p>
                            <p style="margin: 0 0 16px; font-size: 14px; color: #333;">Thank you for your interest in our ${branding.serviceLabel}. We have received your introduction form and we are currently busy processing your information. We strive to provide accurate and timely information and services.</p>
                            <div style="font-size: 14px; color: #333;">
                                ${consultationSection}
                                ${loeSection}
                            </div>
                            <p style="margin: 24px 0 4px; font-size: 14px; color: #333;">Kind Regards,</p>
                            <p style="margin: 0 0 4px; font-size: 14px; color: #333; font-weight: 600;">${branding.brandName}</p>
                            <p style="margin: 0; font-size: 13px; color: #555;">Tel: ${branding.phone} | Email: <a href="mailto:${branding.replyEmail}" style="color: #0077BB;">${branding.replyEmail}</a></p>
                        </td>
                    </tr>
                    ${footerImageUrl ? `<tr>
                        <td style="padding: 24px 32px 0;">
                            <img src="${footerImageUrl}" alt="TTT Accounting" width="536" style="display: block; width: 100%; height: auto;" />
                        </td>
                    </tr>` : ""}
                    <tr>
                        <td style="padding: 16px 32px; background-color: #f9f9f9; font-size: 10px; color: #999; line-height: 1.4;">
                            This e-mail and any files transmitted with it may contain information that is confidential, privileged or otherwise protected from disclosure. If you are not an intended recipient of this e-mail, do not duplicate or redistribute it by any means. Please delete it and any attachments and notify the sender that you have received it in error. Unless specifically indicated, this e-mail is not an offer to buy or sell or a solicitation to buy or sell any securities, investment products or other financial product or service. Any views or opinions presented are solely those of the author and do not necessarily represent those of TTT Tax Services.
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>`;
}

// ---- Tax enquiry (TTTFG-5925) --------------------------------------------------------------------------------------------
// Daniel and Luc, 3 Dec 2026: the client's email after a Tax enquiry says thank you, keeps the accepted T&Cs attached and
// gives the same next steps as the thank-you screen, plus how to reach us. The screen and the email both read these, so
// they never say different things. No long dashes.

/** The next steps after a Tax enquiry, shown on the thank-you screen and in the client's email. */
export const TAX_ENQUIRY_NEXT_STEPS = [
    "A consultant will be in touch with you in order to request an OTP.",
    "We confirm your tax needs and fees.",
    "Once onboarded, we will be in touch to begin your tax journey with TTT.",
] as const;

const esc = (v: string) => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The client's email after a Tax enquiry. The accepted Terms & Conditions PDF goes with it as the attachment. */
/** TTT's branded email images and wording, the same ones the CRM's "Build Branded HTML Email" flow uses (Dataverse env
 *  vars riivo_EmailHeaderImageUrl, riivo_EmailFooterImageUrl, riivo_EmailDisclaimerHtml). Each can be set per Vercel
 *  environment; the defaults are TTT's live images. */
const EMAIL_HEADER_IMAGE = () => process.env.EMAIL_HEADER_IMAGE_URL || "https://tttassets.blob.core.windows.net/assets/header_1.png";
const EMAIL_BRAND_FOOTER_IMAGE = () => process.env.EMAIL_BRAND_FOOTER_IMAGE_URL || "https://tttassets.blob.core.windows.net/assets/Footer_1.png";
const EMAIL_DISCLAIMER = "This e-mail and any files transmitted with it may contain information that is confidential, privileged or otherwise protected from disclosure. If you are not an intended recipient of this e-mail, do not duplicate or redistribute it by any means. Please delete it and any attachments and notify the sender that you have received it in error. Unless specifically indicated, this e-mail is not an offer to buy or sell or a solicitation to buy or sell any securities, investment products or other financial product or service. Any views or opinions presented are solely those of the author and do not necessarily represent those of TTT Tax Services.";

/** The client's welcome email after the Tax enquiry (TTTFG-5925). Luc, 7 Dec 2026: TTT's new header and footer, as on the
 *  CRM's client emails (header image, white body, footer image, disclaimer). The Tina button shows by default (Daniel,
 *  7 Dec 2026), linking to the CRM's riivo_AssistantWhatsAppUrl; EMAIL_ASSISTANT_URL overrides it, "off" hides it,
 *  EMAIL_ASSISTANT_LABEL changes the label. */
const EMAIL_ASSISTANT_DEFAULT_URL = "https://wa.me/27764446801?text=Hi%20Tina";
/** Content id of the inline WhatsApp logo that email.ts attaches to the Tax enquiry email. */
export const ASSISTANT_ICON_CID = "tina-whatsapp-icon";
/** The Tina button's link, or "" when EMAIL_ASSISTANT_URL is "off". */
export function taxEnquiryAssistantUrl(): string {
    const assistantEnv = (process.env.EMAIL_ASSISTANT_URL || "").trim();
    return assistantEnv.toLowerCase() === "off" ? "" : (assistantEnv || EMAIL_ASSISTANT_DEFAULT_URL);
}
export function buildTaxEnquiryClientHtml(p: { firstName: string; referenceId: string; acceptedAtDisplay: string; assistantIconSrc?: string }): string {
    const b = getServiceBranding("tax");
    const header = EMAIL_HEADER_IMAGE(), footer = EMAIL_BRAND_FOOTER_IMAGE();
    const assistantUrl = taxEnquiryAssistantUrl();
    const iconSrc = p.assistantIconSrc || `cid:${ASSISTANT_ICON_CID}`;
    const assistantLabel = process.env.EMAIL_ASSISTANT_LABEL || "Questions? Ask Tina";
    const font = "font-family:'Roboto',Arial,Helvetica,sans-serif;";
    const text = `margin:0 0 16px;${font}font-size:15px;color:#1f2933;line-height:1.6;`;
    const steps = TAX_ENQUIRY_NEXT_STEPS.map(s => `<li style="margin:0 0 6px;">${esc(s)}</li>`).join("");
    const assistant = assistantUrl ? `
                <tr><td align="center" style="padding:20px 32px;border-top:1px solid #e5e7eb;">
                    <a href="${esc(assistantUrl)}" style="display:inline-block;padding:12px 28px;background-color:#0b7a1e;color:#ffffff;${font}font-size:15px;font-weight:700;text-decoration:none;border-radius:6px;"><img src="${esc(iconSrc)}" width="20" height="20" alt="WhatsApp" style="display:inline-block;width:20px;height:20px;border:0;vertical-align:middle;margin:-3px 8px 0 0;">${esc(assistantLabel)}</a>
                </td></tr>` : "";
    return `
<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background-color:#f4f5f7;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4f5f7;padding:20px 0;">
        <tr><td align="center">
            <table width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;background-color:#ffffff;border-radius:10px;overflow:hidden;">
                <tr><td style="padding:0;line-height:0;border-bottom:3px solid #F07D00;">
                    <img src="${esc(header)}" alt="${esc(b.brandName)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
                </td></tr>
                <tr><td style="padding:32px 32px 12px;">
                    <p style="${text}">Hi ${esc(p.firstName)},</p>
                    <p style="${text}">Welcome to <strong>${esc(b.brandName)}</strong>, and thank you for signing up and agreeing to our Terms and Conditions. A copy of what you accepted is attached for your records.</p>
                    <p style="${text}">Here is what happens next:</p>
                    <ol style="margin:0 0 16px;padding-left:22px;${font}font-size:15px;color:#1f2933;line-height:1.6;">${steps}</ol>
                    <p style="${text}">We look forward to working with you.</p>
                    <p style="margin:24px 0 2px;${font}font-size:15px;color:#1f2933;font-weight:700;">Team TTT</p>
                    <p style="margin:0 0 20px;${font}font-size:14px;color:#6b7280;">TTT Financial Group</p>
                </td></tr>${assistant}
                <tr><td style="padding:0;line-height:0;border-top:3px solid #F07D00;">
                    <img src="${esc(footer)}" alt="TTT Financial Group: ${esc(b.phone)}, ${esc(b.replyEmail)}" width="600" style="display:block;width:100%;max-width:600px;height:auto;border:0;" />
                </td></tr>
            </table>
            <table width="600" cellpadding="0" cellspacing="0" style="width:600px;max-width:100%;">
                <tr><td style="padding:16px 24px;${font}font-size:11px;color:#8a94a3;line-height:1.5;text-align:center;">${EMAIL_DISCLAIMER}</td></tr>
            </table>
        </td></tr>
    </table>
</body></html>`;
}
