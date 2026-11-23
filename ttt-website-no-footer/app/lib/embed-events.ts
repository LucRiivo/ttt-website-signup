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
 * Same idea for the contact form embedded on other WordPress pages
 * (/embed/contact). The host listens for { type: "CONTACT_SUBMITTED" }.
 */
export function notifyContactSubmitted() {
    if (typeof window === "undefined" || window.parent === window) return;
    window.parent.postMessage({ type: "CONTACT_SUBMITTED" }, "*");
}
