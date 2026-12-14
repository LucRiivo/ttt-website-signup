import React from 'react';

// Daniel, 14 Dec 2026: the Standard Terms and Conditions are the Dec 2026 text (public/terms/TTT-Tax-Services-Terms-and-
// Conditions-Dec-2026.pdf), with the PDF's numbering. The Letter of Engagement part stays. No address footer or branding.
// My Day reads riivo_loereference "T&Cs <version> / <reference>", so a new text needs a new version here.
export const LOE_DOCUMENT_VERSION = "2026-12-tax-tcs-v2";

/** [number, text, level]: level 1 is a sub-clause (1.1.1), indented. A lead-in ends with "." and is bolded by `lead`. */
type Clause = [string, string, 0 | 1, string?];
type Section = { title: string; clauses: Clause[] };

const TERMS_INTRO = 'These Terms and Conditions of Service should be read together with the engagement letter for tax services and may be adapted to suit the requirements of TTT Tax Services. The Engagement Letter and these Terms and Conditions of Service together constitute the entire Agreement between TTT Tax Services and the Client regarding the Services as outlined in the Scope of Work.';

const SECTIONS: Section[] = [
    { title: 'DEFINITIONS', clauses: [
        ['1.1.', 'Unless the context indicates otherwise, the following terms shall have the meanings set out below:', 0],
        ['1.1.1.', '"Agreement" means the Letter of Engagement, these Terms and Conditions of Service, and any annexures or schedules attached hereto.', 1],
        ['1.1.2.', '"Business Day" means any day of the week other than a Saturday, Sunday, or public holiday designated in terms of the Public Holidays Act, No 36 of 1994.', 1],
        ['1.1.3.', '"Client" means the individual or entity (be it a natural or juristic person) that enters into an agreement with TTT Tax Services for professional tax and accounting services.', 1],
        ['1.1.4.', '"Engagement" means the Agreement.', 1],
        ['1.1.5.', '"Letter of Engagement" means the document signed by both parties outlining the engagement scope and incorporating these Terms and Conditions of Service.', 1],
        ['1.1.6.', '"POPIA" means the Protection of Personal Information Act 4 of 2013.', 1],
        ['1.1.7.', '"SARS" means the South African Revenue Service.', 1],
        ['1.1.8.', '"Services" means the professional tax and accounting services provided by TTT Tax Services as described in the Agreement.', 1],
        ['1.1.9.', '"TTT Tax Services" means TTT Tax Services including its partners, directors, employees, agents, and contractors.', 1],
        ['1.1.10.', '"TTT Financial Group" means TTT Tax Services together with its related entities and subsidiaries, including its financial advisory and insurance businesses.', 1],
        ['1.1.11.', '"VAT" means Value Added Tax payable at the prevailing rate in terms of the Value Added Tax Act, No 89 of 1991 or any subsequent legislation pertaining to VAT in the Republic of South Africa.', 1],
    ] },
    { title: 'GENERAL PRINCIPLES', clauses: [
        ['2.1.', 'In providing the Services, TTT Tax Services shall under no circumstances:', 0],
        ['2.1.1.', 'assume any management responsibilities for the Client;', 1],
        ['2.1.2.', 'act as a legal representative for the Client;', 1],
        ['2.1.3.', "make decisions regarding the Client's business affairs.", 1],
        ['2.2.', 'The Client shall be solely responsible for:', 0],
        ['2.2.1.', 'making all management decisions related to the engagement and its business affairs;', 1],
        ['2.2.2.', 'designating a qualified representative to oversee the Services;', 1],
        ['2.2.3.', 'providing and ensuring the accuracy of financial records and source documents;', 1],
        ['2.2.4.', 'establishing and maintaining effective internal controls;', 1],
        ['2.2.5.', 'monitoring ongoing business activities.', 1],
        ['2.3.', 'The Agreement shall be governed by the laws of South Africa, and any disputes will be subject to South African jurisdiction and shall constitute the sole agreement between the parties and no other conditions, stipulations, warranties or representations not included in this agreement may be relied upon.', 0],
        ['2.4.', 'No amendment or waiver of any of the terms of this Agreement shall be valid unless in writing and signed by both parties and this agreement shall novate and supersede any prior agreements entered into by and between the parties or representations made.', 0],
        ['2.5.', 'Any relaxation, indulgence or delay by either party in exercising, or any failure by either party to exercise, any right under this Agreement shall not be construed as a waiver of that right and shall not affect the ability of that party subsequently to exercise that right or to pursue any remedy, nor shall any indulgence constitute a waiver of any other right (whether against that party or any other person).', 0],
        ['2.6.', 'If any provision is deemed invalid or unenforceable, the remainder of the Agreement shall remain in force. No provision herein shall be construed against or interpreted to the disadvantage of a party by reason of such party having or being deemed to have structured, drafted and/or introduced such provision.', 0],
        ['2.7.', 'TTT Tax Services may at its sole discretion and election subcontract certain services in terms of the Agreement but remains responsible for its obligations. The Client may not subcontract any of its obligations in terms of the Agreement.', 0],
        ['2.8.', 'TTT Tax Services and the Client are independent persons and shall not act as agents of each other.', 0],
        ['2.9.', 'This Agreement may be executed (electronically or otherwise) in any number of identical counterparts, all of which when taken together shall constitute one agreement. Any single counterpart or a set of counterparts taken together which, in either case, are executed by the parties shall constitute a full original of this Agreement for all purposes.', 0],
    ] },
    { title: 'SERVICE DELIVERY', clauses: [
        ['3.1.', 'The Client appoints TTT Tax Services to provide it with the necessary accounting and taxation services as from the signature date of this Agreement. Such services shall include but not be limited to:', 0],
        ['3.1.1.', 'Income tax compliance and advice;', 1],
        ['3.1.2.', 'VAT, PAYE, and other indirect tax matters;', 1],
        ['3.1.3.', 'SARS dispute resolution (objections, appeals, ADR);', 1],
        ['3.1.4.', 'Corporate structuring and tax planning;', 1],
        ['3.1.5.', 'Representation in SARS audits and investigations;', 1],
        ['3.1.6.', 'Tax due diligence and transactional reviews.', 1],
        ['3.2.', 'The Services to be rendered shall not include legal representation in tax court proceedings or statutory audits.', 0],
        ['3.3.', 'TTT Tax Services will provide the Services with the necessary skill, expertise and professional competence.', 0],
        ['3.4.', 'The Client will provide timely co-operation in providing all necessary documentation for TTT Tax Services to deliver the Services effectively as and when called upon to do so. The Client shall furnish TTT Tax Services with all required financial information within a reasonable time and per the time periods as set by TTT Tax Services to ensure timely preparation of financial records, income statements, management accounts and similar documentation. Delays in providing information will impact service delivery. Should the Client fail to provide necessary documentation timeously TTT Tax Services shall under no circumstances be liable for any sanctions taken by any body or governmental entity against it or the Client, including but not limited to SARS and TTT Tax Services may at its sole election elect to cancel this Agreement should the Client fail to provide the necessary documentation timeously or to co-operate with TTT Tax Services in preparing the necessary documents for submission to SARS.', 0],
        ['3.5.', "All documentation including, but not limited to any vouchers, invoices, source documents, certificates and/or information provided by the Client to TTT Tax Services are accepted at face value and no audits or enquiries are performed into the accuracy thereof by TTT Tax Services and as such TTT Tax Services cannot verify the accuracy thereof nor make any representations in respect thereof. The Client guarantees and warrants that all information and documentation provided is complete, current, lawful and accurate and that same constitutes a true and accurate reflection of the Client's business affairs.", 0],
        ['3.6.', 'Should there be any material change in documentation provided by the Client to TTT Tax Services it shall inform TTT Tax Services of such changes immediately.', 0],
        ['3.7.', 'The Client undertakes to:', 0],
        ['3.7.1.', 'ensure the accuracy and completeness of all financial and tax records;', 1],
        ['3.7.2.', 'review and approve all tax submissions before filing;', 1],
        ['3.7.3.', 'provide TTT Tax Services with any communications or notices as received from SARS or any other regulatory authority within 48 hours of receiving same;', 1],
        ['3.7.4.', 'ensure that all payments to SARS are made timeously and upon request.', 1],
        ['3.8.', 'TTT Tax Services may, in its own discretion, assign appropriately qualified personnel to deliver the Services.', 0],
        ['3.9.', "TTT Tax Services does not accept responsibility for any penalties or interest resulting from late submission of VAT, payroll and income tax returns due to the Client's failure to provide information in time.", 0],
        ['3.10.', 'In so far as it may be required the Client herewith provides TTT Tax Services with the necessary consent and authority to communicate with SARS in relation to any taxation services on its behalf and / or to communicate with representatives of the Client or the Client to obtain any information and / or documentation.', 0],
    ] },
    { title: 'PAYMENT', clauses: [
        ['4.1.', 'Payment for all Services shall be made by the Client upon presentation of an invoice by TTT Tax Services to it.', 0],
        ['4.2.', 'TTT Tax Services shall levy a fee as per its hourly tariff and the Client shall be liable to make payment for all fees for Services rendered as well any disbursements and/or fines / penalties imposed.', 0],
        ['4.3.', 'Work remains the intellectual property of TTT Tax Services until paid for.', 0],
        ['4.4.', 'No returns or calculations will be released unless fees are settled.', 0],
        ['4.5.', 'If the Client terminates the Services before approval, work completed to date is billable.', 0],
    ] },
    { title: 'INTELLECTUAL PROPERTY', clauses: [
        ['5.1.', 'TTT Tax Services retains sole and exclusive ownership of all methodologies, software, and intellectual property developed in providing the Services.', 0],
        ['5.2.', 'Client-provided materials remain the property of the Client.', 0],
        ['5.3.', 'Nothing in this Agreement shall be construed as the requisite authority or consent for the Client to utilise the trade names, branding or intellectual property of TTT Tax Services.', 0],
        ['5.4.', 'Upon termination, each party shall cease using the intellectual property of the other party.', 0],
    ] },
    { title: 'CONFIDENTIALITY', clauses: [
        ['6.1.', 'TTT Tax Services undertakes to maintain strict confidentiality of all Client information, records and financial documentation, except where:', 0],
        ['6.1.1.', 'the Client provides written consent for disclosure;', 1],
        ['6.1.2.', 'disclosure is required by law or a regulatory authority;', 1],
        ['6.1.3.', 'disclosure is necessary for legal proceedings or compliance with professional standards.', 1],
        ['6.2.', 'The Client agrees to maintain the confidentiality of any proprietary tools or methodologies used by TTT Tax Services.', 0],
        ['6.3.', 'It is recorded that TTT Tax Services is obligated to report any suspected fraudulent activities or suspicious transactions to relevant regulatory authorities.', 0],
    ] },
    { title: 'RECORDS', clauses: [
        ['7.1.', 'TTT Tax Services shall maintain all Client records in safe custody for a minimum period of five years or such longer period as required by law or a regulatory authority after which Client records shall be destroyed.', 0],
        ['7.2.', 'In the event that TTT Tax Services is requested to retrieve Client records once its mandate and performance of its obligations in the Agreement has been completed it shall be entitled to levy a reasonable fee for the retrieval of such records.', 0],
    ] },
    { title: 'LIMITATION OF LIABILITY', clauses: [
        ['8.1.', 'The Client holds harmless TTT Tax Services as well as its related entities, subsidiaries, directors, shareholders, representatives and agents from and against any and all claims resulting from a negligent omission or commission in the performance of the Services, a breach of a warranty in terms of this Agreement and/or any third party claims.', 0],
        ['8.2.', "TTT Tax Services' liability for any claim related to the Services is limited to double the professional fees charged for the specific service, excluding VAT.", 0],
        ['8.3.', 'TTT Tax Services shall not be liable for any indirect, consequential, or incidental damages resulting from this Agreement or the provision of the services.', 0],
        ['8.4.', 'TTT Tax Services shall not be responsible for any penalties, interest, or other charges imposed by tax authorities due to errors or omissions in information provided by the Client or due to a failure by the Client to make payment to SARS or any other authority when requested to do so.', 0],
        ['8.5.', 'TTT Tax Services shall not be liable for any loss, damages, costs or expenses howsoever incurred as a result of misrepresentations, incorrect information/documentation, negligent or dishonest acts by the Client.', 0],
        ['8.6.', 'In determining any liability of TTT Tax Services or its representatives or directors a court or arbitrator shall limit such liability by having regard to the contribution to the loss or damage in question by all parties concerned based upon the relative degrees of fault; it being agreed that the provisions of Section 1 of the Apportionment of Damages Act No 34 of 1956 will apply to all claims made against TTT Tax Services, and that reference in this document to the terms "dishonest" and "negligence" on the one hand and "damages" or "losses" on the other shall fall within the meaning of "fault" and "damage" respectively as contained in section 1 of the said Act.', 0],
    ] },
    { title: 'SURETY', clauses: [
        ['9.1.', 'Should the Client be a juristic person TTT Tax Services may request the directors, members or representatives thereof to bind themselves as Surety to the Client for the due and proper performance of the obligations of the Client.', 0],
    ] },
    { title: 'BREACH AND TERMINATION', clauses: [
        ['10.1.', 'This Agreement shall endure indefinitely until such time as it is cancelled.', 0],
        ['10.2.', 'In the event of a breach of this Agreement, the aggrieved party shall provide the offending party with 5 days written notice to remedy its breach of this Agreement (a 20 day time period shall apply should the Consumer Protection Act 68 of 2008 find application in the event that the Client is a natural person). Should the offending party fail to remedy its breach of the Agreement the aggrieved party may:', 0],
        ['10.2.1.', 'cancel the Agreement and claim such amounts, if any, due and owing to it;', 1],
        ['10.2.2.', 'claim specific performance; and / or', 1],
        ['10.2.3.', 'institute a claim for damages.', 1],
        ['10.3.', 'Either party may terminate this Agreement for any reason whatsoever by providing 20 Business Days written notice.', 0],
        ['10.4.', 'Termination does not relieve the Client from payment obligations for Services rendered prior to termination.', 0],
        ['10.5.', 'TTT Tax Services may terminate this Agreement immediately by giving the Client notice of such termination if:', 0],
        ['10.5.1.', 'the Client provides false, fraudulent or misleading information;', 1],
        ['10.5.2.', 'the Client breaches any legal, statutory or regulatory obligations;', 1],
        ['10.5.3.', 'any subsequent changes in law or professional regulations require termination.', 1],
        ['10.6.', 'In the event of non-payment, TTT Tax Services reserves the right to suspend Services until all amounts due and owing have been settled in full.', 0],
        ['10.7.', 'In the event of TTT Tax Services enforcing its rights in terms of this Agreement the Client shall be liable for its legal costs on the scale as between attorney and own client at a rate of R2,000 per hour plus VAT, including collection commission, tracing fees and costs of counsel.', 0],
    ] },
    { title: 'PROTECTION OF PERSONAL INFORMATION', clauses: [
        ['11.1.', "TTT Tax Services will process the Client's personal information, as defined in POPIA, to the extent necessary to conclude and perform this Agreement, render the Services and comply with its legal obligations, including those under the Tax Administration Act 28 of 2011 and the Financial Intelligence Centre Act 38 of 2001.", 0],
        ['11.2.', "For these purposes TTT Tax Services may share the Client's personal information with SARS and other regulatory authorities, its subcontractors, and service providers that host or process information on its behalf (including cloud, software and document-processing providers), some of whom may store or process information outside the Republic of South Africa. TTT Tax Services shall only use providers bound by appropriate confidentiality and security obligations, and the Client consents to such cross-border transfer to the extent required.", 0],
        ['11.3.', 'As a client, the Client may receive communications from TTT Tax Services about its own tax services similar to the Services, such as filing deadlines, provisional tax and tax planning. The Client may opt out when accepting this Agreement, through the unsubscribe option in any communication, or by emailing info@ttt-tax.co.za.', 0, 'Tax updates.'],
        ['11.4.', "TTT Tax Services shall only share the Client's contact details with other companies in the TTT Financial Group, and those companies shall only contact the Client, where the Client has consented when accepting this Agreement or later in writing (including by email). The Client may withdraw this consent at any time, after which no further contact shall be made for this purpose.", 0, 'Introductions within TTT Financial Group.'],
        ['11.5.', 'The Client may request access to or correction of its personal information, object to its processing, or lodge a complaint with the Information Regulator. Requests may be directed to the Information Officer of TTT Tax Services at info@ttt-tax.co.za.', 0],
        ['11.6.', "If the Client makes no selection, the Client will receive tax updates under clause 11.3 until it opts out, and will not be introduced to other TTT Financial Group companies under clause 11.4 unless it later consents in writing (including by email). Where this Agreement is accepted online, the Client's choices are recorded on the sign-up screen; otherwise the Client may mark them below:", 0],
    ] },
    { title: 'ANTI-MONEY LAUNDERING', clauses: [
        ['12.1.', 'The Client herewith agrees to provide all information and documentation as may be necessary in order to allow TTT Tax Services to comply with the requirements of the Financial Intelligence Centre Act 38 of 2001. A failure to provide such information / documentation upon request shall entitle TTT Tax Services to summarily cancel the Agreement.', 0],
    ] },
    { title: 'LEGAL ADDRESSES & NOTICES', clauses: [
        ['13.1.', 'The parties select their respective addresses as listed in the Engagement Letter as their respective domicilium citandi et executandi as being the addresses where they shall accept all notices and pleadings relating to this Agreement. Service of any notice or legal process actually received at an address other than the designated address shall be regarded as effective.', 0],
        ['13.2.', 'Written notice delivered by hand or email to the designated addresses shall be deemed received on the date of delivery.', 0],
        ['13.3.', "Either party may amend its legal address by giving five Business Days' written notice to the other party.", 0],
    ] },
];

/** Daniel, 14 Dec 2026: clause 11.6's choices as plain lines, no tick boxes (the sign-up screen records the choices). */
const CHOICES_11_6 = [
    'Yes, introduce me to a TTT Financial Group adviser for a free, no-obligation chat (clause 11.4).',
    'No thanks. I may ask my tax consultant for an introduction at any time.',
    'Opt out of tax updates from TTT Tax Services (clause 11.3).',
];

/** Bolds "TTT Tax Services" and "Client" wherever they appear, and a definition's quoted term (Daniel, 14 Dec 2026). */
function Rich({ text }: { text: string }) {
    const parts = text.split(/("[^"]+" means|TTT Tax Services|\bClient\b)/);
    return <>{parts.map((p, i) => (i % 2 ? <strong key={i} className="font-semibold text-slate-900">{p}</strong> : p))}</>;
}

/** `termsOnly`: start at "Standard Terms and Conditions", as the PDF does (the website Tax enquiry, Daniel 14 Dec 2026).
 *  The LoE signing page shows the Letter of Engagement first. */
export default function LoeTermsContent({ termsOnly = false }: { termsOnly?: boolean }) {
    return (
        <div className="text-slate-800 text-sm leading-relaxed space-y-6">
            {!termsOnly && <>
            <header className="border-b border-slate-200 pb-4">
                <h2 className="text-xl font-bold text-slate-900">Letter of Engagement for Tax Services</h2>
            </header>

            <p>
                Thank you for selecting <strong>TTT Tax Services</strong> as your tax service provider. We look forward to developing and continuing our relationship with you.
            </p>

            <p>
                This letter sets out the terms of our engagement (&quot;Engagement&quot;) and is to be read together with our standard terms and conditions set out below, as well as the scope of the services to be performed by us, which together shall constitute the terms of our Engagement. By signing this letter, you acknowledge that you have read, understood, and agreed to the contents of this letter and the associated standard terms and conditions and that you enter into this agreement under your own free will.
            </p>

            <p>
                If you have any questions or require further clarification, please do not hesitate to contact us on <strong>010 442 9222</strong> or <strong>info@ttt-tax.co.za</strong>.
            </p>

            <section>
                <h3 className="text-base font-bold text-slate-900 mt-6 mb-2">1. Engagement</h3>
                <p>
                    TTT Tax Services&apos;s scope of work will be to advise the Client on tax and ancillary matters in accordance with this engagement. If additional out-of-scope services are required, these may be agreed upon separately.
                </p>
                <p className="mt-2">
                    This engagement does not create any legal relationship between TTT Tax Services and any parent, subsidiary, affiliate, officer, director, or employee of the Client beyond the terms set out in this letter and our standard terms and conditions.
                </p>
            </section>

            <section>
                <h3 className="text-base font-bold text-slate-900 mt-6 mb-2">2. Instructions / Scope of Work</h3>
                <p>We have been requested to perform the following tax services from information supplied by the Client:</p>
                <ul className="list-disc pl-6 mt-2 space-y-1">
                    <li>Preparation and submission of Income Tax Returns (ITR14, ITR12).</li>
                    <li>Provisional Tax Returns (IRP6).</li>
                    <li>Application for Fixed Rate Tax Directives.</li>
                    <li>Tax compliance audits and SARS queries assistance.</li>
                    <li>Tax objections and appeals (ADR1 process).</li>
                    <li>Individual tax planning and SARS dispute resolution.</li>
                </ul>
                <p className="mt-2">
                    Further instructions may be provided to us in writing or orally. Any changes to your instructions should be communicated immediately, as they may materially affect the services provided.
                </p>
            </section>

            <section>
                <h3 className="text-base font-bold text-slate-900 mt-6 mb-2">3. Fees and Expenses</h3>
                <ul className="list-disc pl-6 space-y-1">
                    <li>Our fees are calculated separately for each of the main services listed above. Charges are based on the time dedicated to your affairs, as well as any expenses incurred in the course of providing our services. A schedule of fees is available upon request.</li>
                    <li>Payment is due immediately upon receipt of each invoice.</li>
                    <li>If payment is not made on time, we reserve the right to suspend our services until all outstanding amounts have been settled in full.</li>
                    <li>Please note that all work carried out in the rendering of services is subject to the following limitation: we accept all documents at face value and do not conduct an audit. We are not liable for any losses, penalties, interest, or additional tax resulting from incorrect, incomplete, or late information provided by you or your failure to follow our advice or respond promptly to our or SARS&apos;s communications.</li>
                </ul>
            </section>

            <section>
                <h3 className="text-base font-bold text-slate-900 mt-6 mb-2">4. Acceptance of Engagement</h3>
                <p>
                    We appreciate the opportunity to be of service to you. Please confirm your acceptance of the terms outlined in this letter by signing below.
                </p>
            </section>

            <hr className="my-6 border-slate-200" />
            </>}

            <header>
                <h2 className="text-xl font-bold text-slate-900">Standard Terms and Conditions</h2>
                <p className="mt-2"><Rich text={TERMS_INTRO} /></p>
            </header>

            {SECTIONS.map((s, i) => (
                <section key={s.title}>
                    <h3 className="text-base font-bold text-slate-900 mt-4 mb-2">{i + 1}. {s.title}</h3>
                    <div className="space-y-2">
                        {s.clauses.map(([num, text, level, lead]) => (
                            <p key={num} className={`flex gap-2 ${level ? 'pl-8' : ''}`}>
                                <span className="flex-none tabular-nums text-slate-600 min-w-[2.6rem]">{num}</span>
                                <span>{lead && <strong className="font-semibold text-slate-900">{lead} </strong>}<Rich text={text} /></span>
                            </p>
                        ))}
                        {s.title.startsWith('PROTECTION') && CHOICES_11_6.map(c => <p key={c} className="pl-8"><Rich text={c} /></p>)}
                    </div>
                </section>
            ))}
        </div>
    );
}
