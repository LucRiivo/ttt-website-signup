import crypto from "crypto";

const TOKEN_TTL_SECONDS = 60 * 60 * 72;

function getSecret(): string {
    const secret = process.env.LOE_SIGNING_SECRET;
    if (!secret || secret.length < 16) {
        throw new Error("LOE_SIGNING_SECRET environment variable must be set (32+ random bytes recommended).");
    }
    return secret;
}

function base64url(buf: Buffer): string {
    return buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function sign(leadId: string, issuedAt: number): string {
    const payload = `${leadId}:${issuedAt}`;
    const mac = crypto.createHmac("sha256", getSecret()).update(payload).digest();
    return base64url(mac);
}

export function mintLoeToken(leadId: string): string {
    const issuedAt = Math.floor(Date.now() / 1000);
    const mac = sign(leadId, issuedAt);
    return `${issuedAt}.${mac}`;
}

export function verifyLoeToken(leadId: string, token: string): { valid: true } | { valid: false; reason: string } {
    if (!token || typeof token !== "string") {
        return { valid: false, reason: "Missing token." };
    }
    const dot = token.indexOf(".");
    if (dot < 1) {
        return { valid: false, reason: "Malformed token." };
    }
    const issuedAtStr = token.slice(0, dot);
    const presentedMac = token.slice(dot + 1);
    const issuedAt = Number(issuedAtStr);
    if (!Number.isFinite(issuedAt) || issuedAt <= 0) {
        return { valid: false, reason: "Malformed token." };
    }

    const ageSeconds = Math.floor(Date.now() / 1000) - issuedAt;
    if (ageSeconds > TOKEN_TTL_SECONDS) {
        return { valid: false, reason: "This signing link has expired. Please contact us for a new one." };
    }
    if (ageSeconds < -300) {
        return { valid: false, reason: "Malformed token." };
    }

    const expected = sign(leadId, issuedAt);
    const expectedBuf = Buffer.from(expected);
    const presentedBuf = Buffer.from(presentedMac);
    if (expectedBuf.length !== presentedBuf.length) {
        return { valid: false, reason: "Invalid signing link." };
    }
    if (!crypto.timingSafeEqual(expectedBuf, presentedBuf)) {
        return { valid: false, reason: "Invalid signing link." };
    }

    return { valid: true };
}

// TTTFG-5925 (Daniel and Luc, 10 Dec 2026): the Tax enquiry saves the lead after step 1 and keeps a token for it in the
// visitor's browser, so the rest of the form (and a later visit on that browser) adds to the same lead. Signed like the
// LoE link but for another purpose, so neither token can stand in for the other. A visitor who loses it (another device,
// cleared storage, more than 30 days) is matched by ID number on the server instead.
const DRAFT_TTL_SECONDS = 60 * 60 * 24 * 30;

/** Signed with the LoE secret when the site has one, else with the Dynamics client secret (always set on the server,
 *  never sent to the browser), so the background save works without a new setting. */
function draftSign(leadId: string, issuedAt: number): string {
    const secret = process.env.LOE_SIGNING_SECRET || process.env.DYNAMICS_CLIENT_SECRET;
    if (!secret || secret.length < 16) throw new Error('No secret to sign the enquiry token with.');
    return base64url(crypto.createHmac('sha256', secret).update(`tax-draft:${leadId.toLowerCase()}:${issuedAt}`).digest());
}

export function mintDraftToken(leadId: string): string {
    const issuedAt = Math.floor(Date.now() / 1000);
    return `${issuedAt}.${draftSign(leadId, issuedAt)}.${leadId}`;
}

/** The lead id the token was made for, or null when it is missing, forged, malformed or older than 30 days. */
export function leadIdFromDraftToken(token: unknown): string | null {
    if (typeof token !== "string") return null;
    const m = /^(\d{9,11})\.([A-Za-z0-9_-]{20,})\.([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.exec(token);
    if (!m) return null;
    const issuedAt = Number(m[1]);
    const age = Math.floor(Date.now() / 1000) - issuedAt;
    if (age > DRAFT_TTL_SECONDS || age < -300) return null;
    let expected: string;
    try { expected = draftSign(m[3], issuedAt); } catch { return null; }
    const a = Buffer.from(expected), b = Buffer.from(m[2]);
    return a.length === b.length && crypto.timingSafeEqual(a, b) ? m[3].toLowerCase() : null;
}
