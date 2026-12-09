// What the signup page says when it stops a duplicate (Daniel, 9 Dec 2026, Luc's demo: say what was matched).
// A signup is a duplicate only for the same service; see findDuplicateLead in app/actions.ts.

export type DuplicateKind = 'own-code' | 'client' | 'lead';

const SERVICE: Record<string, string> = { tax: 'tax', accounting: 'accounting', insurance: 'insurance', advisory: 'financial advisory' };

export function duplicateText(kind: DuplicateKind, email: string, serviceType: string): { title: string; body: string } {
    const service = SERVICE[serviceType.toLowerCase()] ?? serviceType;
    const address = email.trim() || 'This email address';
    if (kind === 'own-code') return {
        title: 'That’s your own referral code',
        body: 'That’s your referral code, and you’re already signed up with us! To earn the cash reward, share your code with friends and family; their signup gets credited to you.',
    };
    const a = /^[aeiou]/i.test(service) ? 'an' : 'a';
    if (kind === 'client') return {
        title: `You’re already ${a} ${service} client`,
        body: `${address} is already registered with us as ${a} ${service} client. If you need to update your details or have a question, please get in touch using one of the options below.`,
    };
    return {
        title: `We already have your ${service} enquiry`,
        body: `${address} already has a ${service} enquiry with us, and a consultant will be in touch. If you have a question in the meantime, please get in touch using one of the options below.`,
    };
}
