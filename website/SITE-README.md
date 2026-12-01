# Acxelin Quantum — Confidential Gemma website

Static site. No build step, no dependencies, no framework. Push it to GitHub and
turn on Pages.

## How the site works

Each page is a **horizontal deck of slides**, not a long scrolling page. Move
through a page with:

- the round arrow buttons on the left and right
- the left and right arrow keys, plus Home and End
- the progress bars in the bottom rail, which jump straight to a section
- a swipe, on touch screens

The page itself never scrolls vertically. On a small screen a dense slide can be
taller than the viewport; when that happens a **"more on this slide"** hint
appears at the bottom and that one slide scrolls on its own.

You can link straight to a section with a number, for example
`product.html#4` opens the fourth slide of the Product page.

## Publish on GitHub Pages

1. Create a repository under the `AcxelinQuantum` organisation, for example
   `confidential-computing`.
2. Push every file in this folder to the `main` branch, keeping the folder
   structure exactly as it is.
3. In the repository go to **Settings → Pages**.
4. Under **Source** choose **Deploy from a branch**, pick `main` and the `/ (root)`
   folder, then save.
5. Wait about a minute. The site is then live at:

   ```
   https://acxelinquantum.github.io/confidential-computing/
   ```

If you would rather have it at the bare `https://acxelinquantum.github.io/` with
no path after it, name the repository exactly `acxelinquantum.github.io`.
Everything else is the same. A custom domain can be attached later, free, from
the same Pages settings.

### From the command line

```bash
cd acxelin-site
git init
git add .
git commit -m "Confidential Gemma site"
git branch -M main
git remote add origin https://github.com/AcxelinQuantum/confidential-computing.git
git push -u origin main
```

Then turn on Pages as in step 3 above.

## The product screenshots

Six real screens from the running system are already in place, on the Product
page (slide 4) and on the Architecture page (slide 5). Each one opens full size
when clicked.

| File | What it shows |
|---|---|
| `assets/img/gemma-chat.png` | Gemma answering, with the Live Attestation panel beside it |
| `assets/img/trust-center.png` | Trust Center: PCR 23, VCEK chain, launch measurement, TCB, chip ID |
| `assets/img/verify-report.png` | Inference trust chain, raw report download, how it is verified |
| `assets/img/enclave-entry.png` | The entry screen, marked enclave verified |
| `assets/img/user-login.png` | The six-digit second factor |
| `assets/img/admin-console.png` | Apps, accounts and per-account Gemma access |

To swap any of them, save a new file over the same name. They are padded to
16:10 on a matching dark background, so nothing is cropped; keep that ratio and
at least 1200px wide for the sharpest result.

Three of these were cut from the screen recording. **The browser chrome was
cropped off deliberately** — the address bar showed the VM's public IP address
and the tab bar showed personal accounts. Keep that in mind if you replace them
with fresh captures.

## Things to change before you share it

- **Email addresses.** `hello@acxelinquantum.com` and
  `security@acxelinquantum.com` appear in `contact.html`, including the form's
  `data-mailto` attribute. Search and replace.
- **Contact form.** With no server, the form opens the visitor's mail client
  with the message prepared. To receive submissions in an inbox instead, create
  a free Formspree form and replace the submit handler in `assets/js/site.js`
  with a `fetch()` POST to your endpoint.
- **Logo.** `assets/img/logo.png` is the AiQ wordmark and
  `assets/img/favicon.png` is the Q badge used as the browser icon. Replace
  either with a higher-resolution original if you have one; the header sizes the
  wordmark by height, so any aspect ratio works.

## Files

```
index.html            Home: hero, the claim, where to start, status, contact
about.html            Why it exists: problem, alternatives, solution, audience
architecture.html     Diagram, memory encryption, sealing, attestation, egress
features.html         Sign-in, the two consoles, the six layers, honest limits
product.html          Confidential Gemma, session flow, attestation, screenshots
contact.html          Contact form and direct addresses
assets/css/site.css   All styling. Design tokens are at the top under :root
assets/js/site.js     Deck navigation, hero canvas, nav, form
assets/img/           Logo, favicon, and your product screenshots
.nojekyll             Stops GitHub Pages running Jekyll over the files
```

## Design notes

The palette is taken from the AiQ mark: amber `#FFBE00` and blue `#2F5BFF`, set
on a deep navy substrate rather than black. Amber is reserved for verified,
sealed and live states; blue carries structure and depth. Keeping amber out of
ordinary decoration is what makes it read as meaningful where it does appear.

All colour, type and spacing values are custom properties under `:root` in
`site.css`. Changing the palette means editing those; nothing downstream
hardcodes a colour except the architecture diagram's inline SVG in
`architecture.html`.

Every text colour in the palette meets WCAG AA contrast against the surfaces it
is used on.
