# WordPress: size the form's frame and hide the welcome block on Tax (TTTFG-5925)

On https://ttt-tax.co.za/client-onboarding/ the service cards sit under the page's own welcome block: the blue line,
the TTT Financial Group logo, "Welcome To TTT Financial Group" and "Please select the service...". Once a visitor
picks **Tax**, the five-step Tax enquiry has its own step bar, so the welcome block is only in the way. Insurance,
Accounting and Financial Advisory are not affected.

The form (inside the iframe) sends `{ type: "TTT_TAX_FORM", open: true }` when the Tax enquiry opens and
`open: false` when the visitor goes back to the cards. The page hides or shows four Elementor widgets on that message.

## Why the frame has its own scrollbar today

The widget's existing resize script is held back by LiteSpeed until the visitor's first scroll, click or key press **on
the page**. A visitor whose mouse is over the form scrolls inside the frame, the page never sees it, and the frame keeps
its 400px starting height with a scrollbar (this happens on the live site today, on every card). The script below is
marked `data-no-optimize="1"`, which LiteSpeed leaves alone (the page already uses it for LiteSpeed's own scripts), so
the frame takes the form's height as soon as the form loads. The form also repeats its height once a second.

## The one change in WordPress

Edit the page in Elementor, open the **HTML** widget that holds the iframe (`data-id="d321b17"`, the same widget that
already holds the `FORM_HEIGHT` resize script), and paste this **below** what is there. Nothing else on the page
changes.

```html
<script data-no-optimize="1">
(function () {
  // TTTFG-5925. data-no-optimize keeps LiteSpeed from holding this script back until the visitor's first scroll on
  // the page: a visitor whose mouse is over the form scrolls inside the frame, the page never sees it, and the
  // frame kept its small starting height with its own scrollbar.
  var IDS = ['1949f19', '3a30766', '561f1da', 'd069053']; // welcome block: divider, logo, heading, subtitle
  var frame = function () { return document.querySelector('iframe.ttt-embed'); };
  window.addEventListener('message', function (e) {
    var f = frame(), d = e.data;
    if (!f || !d || f.contentWindow !== e.source) return;
    // The frame takes the form's height (the form sends it on every change and once a second).
    if (d.type === 'FORM_HEIGHT' || d.type === 'ttt-embed-resize') {
      var h = Number(d.height);
      if (isFinite(h) && h > 0) f.style.height = Math.min(Math.ceil(h), 4000) + 'px';
      return;
    }
    // While the Tax enquiry is open, the welcome block above it is hidden.
    if (d.type === 'TTT_TAX_FORM') {
      IDS.forEach(function (id) {
        var el = document.querySelector('[data-id="' + id + '"]');
        if (el) el.style.display = d.open ? 'none' : '';
      });
      if (d.open) f.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  });
  // In case the form opened before this script ran, ask it once.
  var ask = function () { var f = frame(); if (f && f.contentWindow) f.contentWindow.postMessage({ type: 'TTT_TAX_FORM_QUERY' }, '*'); };
  ask(); setTimeout(ask, 1500);
})();
</script>
```

## Undo

Delete the pasted `<script>` block. The existing resize script still works as before (after the first interaction),
and the page ignores the Tax message.

## If the widgets are rebuilt

The ids are Elementor's `data-id` attributes. If someone recreates those widgets, read the new ids in the browser
(right-click the logo > Inspect > the nearest `elementor-element` with `data-id`) and update `IDS`.
