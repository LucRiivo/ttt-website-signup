/**
 * Tells the host page (WordPress) that the onboarding form was submitted, so
 * it can fire a Google Ads / GA4 conversion. Without this, the thank-you step
 * happens inside the iframe and the host page's Google tag never sees it.
 *
 * The host listens for { type: "ONBOARDING_SUBMITTED", service } from
 * https://ttt-financial-forms.vercel.app. See docs/WORDPRESS-onboarding-conversion.md.
 *
 * Does nothing when the form isn't embedded (window.parent === window).
 */
export function notifyOnboardingSubmitted(service: string) {
    if (typeof window === "undefined" || window.parent === window) return;
    // "*" is fine: the payload holds no personal data, only the service name.
    window.parent.postMessage({ type: "ONBOARDING_SUBMITTED", service }, "*");
}

/**
 * TTTFG-5925: tells the host page whether the Tax enquiry is open, so it can hide its own "Welcome To TTT Financial
 * Group" block (line, logo, heading, subtitle) above the iframe while the five steps show. The host listens for
 * { type: "TTT_TAX_FORM", open } and may ask with { type: "TTT_TAX_FORM_QUERY" } (its script can start late), which
 * the form answers. See docs/WORDPRESS-tax-enquiry-header.md. Does nothing when not embedded.
 */
export function notifyTaxFormOpen(open: boolean) {
    if (typeof window === "undefined" || window.parent === window) return;
    window.parent.postMessage({ type: "TTT_TAX_FORM", open }, "*");
}

/**
 * Same idea for the contact form embedded on other WordPress pages
 * (/embed/contact). The host listens for { type: "CONTACT_SUBMITTED" }.
 */
export function notifyContactSubmitted() {
    if (typeof window === "undefined" || window.parent === window) return;
    window.parent.postMessage({ type: "CONTACT_SUBMITTED" }, "*");
}
