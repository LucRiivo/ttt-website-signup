// TTTFG-5925: builds the signed LoE a website Tax enquiry produces, with made-up details, to see what the client and
// the consultant get. Run: npx tsx scripts/sample-tax-loe.ts <out.pdf>. Writes nothing to Dataverse.
import { writeFileSync } from 'node:fs';
import { buildReferenceId, buildSignedLoePdf, loadLoeSourceBytes, type SignatureMetadata } from '../app/lib/loe-pdf';
import { LOE_DOCUMENT_VERSION } from '../app/components/LoeTermsContent';

(async () => {
    const signedAt = new Date();
    const leadId = '00000000-5925-4000-8000-000000000000';
    const metadata: SignatureMetadata = {
        fullName: 'Thabo Mokoena', leadId, referenceId: buildReferenceId(leadId, signedAt),
        signedAtIso: signedAt.toISOString(),
        signedAtDisplay: signedAt.toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', dateStyle: 'long', timeStyle: 'short' }),
        ipAddress: '196.25.1.1', userAgent: 'Sample', documentVersion: LOE_DOCUMENT_VERSION, optOutMarketing: false,
        idNumber: '8001015009087', taxNumber: '0123456789', bankName: '', accountName: '', accountType: '', accountNumber: '', branchCode: '',
        email: 'thabo.m@example.co.za', phone: '0825550142', physicalAddress: '', industry: 'Medical Doctor',
        acceptanceMethod: 'Ticked "I agree to TTT Financial Group\'s Terms & Conditions" on the website Tax enquiry',
    };
    writeFileSync(process.argv[2] || 'sample-tax-loe.pdf', await buildSignedLoePdf(await loadLoeSourceBytes(), '', metadata));
    console.log('written');
})();
