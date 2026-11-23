# Tracking onboarding form submissions as a conversion

The onboarding form on `ttt-tax.co.za/client-onboarding/` runs inside an iframe. Its "Thank you"
screen also shows inside the iframe, so the Google tag on the WordPress page can't see it. Counting
visits to `/client-onboarding/` counts everyone who opens the page, not just the people who submit.

From now on, the form sends a message to the WordPress page each time someone submits it
successfully. To count it as a conversion, add the script below to the page.

## 1. Add this script to the `/client-onboarding/` page

Put it on the same page as the iframe, for example in a Custom HTML block below the form or in
the page's header scripts. Replace `AW-XXXXXXX/XXXXXXXX` with your Google Ads conversion ID and
label.

```html
<script>
  window.addEventListener("message", function (e) {
    if (e.origin !== "https://ttt-financial-forms.vercel.app") return;
    if (!e.data || e.data.type !== "ONBOARDING_SUBMITTED") return;

    // Google Ads conversion (gtag.js):
    if (typeof gtag === "function") {
      gtag("event", "conversion", { send_to: "AW-XXXXXXX/XXXXXXXX" });
    }

    // If you use Google Tag Manager instead, use this line and build a trigger on the
    // custom event "onboarding_submitted":
    // window.dataLayer = window.dataLayer || [];
    // window.dataLayer.push({ event: "onboarding_submitted", service: e.data.service });
  });
</script>
```

`e.data.service` says which form was submitted: `tax`, `accounting`, `insurance` or `advisory`.
To track each service as its own conversion, check this value before firing the conversion.

## 2. In Google Ads

- Turn off, or stop using, the conversion that counts page views of `/client-onboarding/`.
- Set the new conversion's **Count** to **One** per click.

## When the message fires

- Only after the form has been submitted and the lead created successfully.
- It doesn't fire when someone just opens the page or steps through the form, or when a
  submission is blocked as a duplicate or fails.

## How to test

1. Open `/client-onboarding/` with Google Tag Assistant running (or the GTM preview).
2. Submit a test enquiry.
3. Check that the conversion (or the `onboarding_submitted` event) shows up once.
