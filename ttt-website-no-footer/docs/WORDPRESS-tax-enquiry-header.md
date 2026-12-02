# WordPress: hide the welcome block while the Tax enquiry is open (TTTFG-5925)

On https://ttt-tax.co.za/client-onboarding/ the service cards sit under the page's own welcome block: the blue line,
the TTT Financial Group logo, "Welcome To TTT Financial Group" and "Please select the service...". Once a visitor
picks **Tax**, the five-step Tax enquiry has its own step bar, so the welcome block is only in the way. Insurance,
Accounting and Financial Advisory are not affected.

The form (inside the iframe) sends `{ type: "TTT_TAX_FORM", open: true }` when the Tax enquiry opens and
`open: false` when the visitor goes back to the cards. The page hides or shows four Elementor widgets on that message.

## The one change in WordPress

Edit the page in Elementor, open the **HTML** widget that holds the iframe (`data-id="d321b17"`, the same widget that
already holds the `FORM_HEIGHT` resize script), and paste this **below** what is there. Nothing else on the page
changes.

```html
<script>
(function () {
  // Elementor widgets of the welcome block: divider, logo, heading, subtitle (the hero banner above stays).
  var IDS = ['1949f19', '3a30766', '561f1da', 'd069053'];
  var frame = function () { return document.querySelector('iframe.ttt-embed'); };
  window.addEventListener('message', function (e) {
    var f = frame();
    if (!f || !e.data || e.data.type !== 'TTT_TAX_FORM' || f.contentWindow !== e.source) return;
    IDS.forEach(function (id) {
      var el = document.querySelector('[data-id="' + id + '"]');
      if (el) el.style.display = e.data.open ? 'none' : '';
    });
    if (e.data.open) f.scrollIntoView({ block: 'start', behavior: 'smooth' });
  });
  // This script can start after the form (LiteSpeed delays scripts until the first scroll), so ask once.
  var ask = function () { var f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'TTT_TAX_FORM_QUERY' }, '*'); };
  ask(); setTimeout(ask, 1500);
})();
</script>
```

## Undo

Delete the pasted `<script>` block. The form keeps sending the message, and the page simply ignores it.

## If the widgets are rebuilt

The ids are Elementor's `data-id` attributes. If someone recreates those widgets, read the new ids in the browser
(right-click the logo > Inspect > the nearest `elementor-element` with `data-id`) and update `IDS`.
