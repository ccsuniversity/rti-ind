<p align="center"><img src="assets/img/ccsu-seal-192.png" width="110" alt="CCSU seal"></p>
<h1 align="center">Online RTI & Document Verification Portal · Chaudhary Charan Singh University, Meerut</h1>
<p align="center"><b>चौधरी चरण सिंह विश्वविद्यालय, मेरठ — ऑनलाइन आरटीआई एवं दस्तावेज़ सत्यापन पोर्टल</b><br><i>यत्र सत्यस्य परमं निधानम्</i></p>
<p align="center"><a href="https://ccsuniversity.github.io/rti-ind/"><b>▶ Live site: https://ccsuniversity.github.io/rti-ind/</b></a> · <a href="https://www.ccsuniversity.ind.in">ccsuniversity.ind.in</a> · <a href="https://verification.ccsuniversity.ind.in">verification.ccsuniversity.ind.in</a> · <a href="https://ccsuniversityweb.com">Result Portal</a></p>

> **Live site (ind.in version):** https://ccsuniversity.github.io/rti-ind/

A fully static, bilingual (English / हिन्दी) portal for filing **Right to Information (RTI) applications** and **First Appeals** to Chaudhary Charan Singh University (CCSU), Meerut, under the RTI Act, 2005, plus a **Document Verification** section for marksheets, degrees, transcripts and WES. It runs on **GitHub Pages** with no backend, database or sign-up. One-click online submission is relayed to the University's e-mail by [FormSubmit](https://formsubmit.co) (no account or keys).

## Pages

| Page | Purpose |
|---|---|
| `index.html` | Instructions: who can apply, fee, word limit, timelines, how to send |
| `apply.html` | 3-step **Online RTI Form**: Personal Details → RTI Details → Payment & Submit |
| `track.html` | **Track Application** by reference number (30-day countdown) and **My Applications** (view / PDF / appeal / delete) |
| `appeal.html` | **First Appeal** (Sec 19(1)). Prefills from a saved application, works out the 30-day appeal deadline and asks for a delay reason if late |
| `verify.html` | **Document Verification**: the official instructions from verification.ccsuniversity.ind.in (Rs 390/- fee, university bank account, WES), plus a request form that produces a PDF summary and an e-mail draft |
| `faq.html`, `privacy.html`, `staff.html`, `404.html` | FAQ, privacy note, staff information (no login), not-found page |

**Reactive form features:** live validation with inline errors and green checks; Next/Submit stay disabled until the step is valid; an animated stepper; conditional fields (organisation name, permanent address, UP district dropdown, "Other" department); instant PDF type and size checks (supporting doc ≤ 2 MB); Aadhaar optional, with a Verhoeff checksum when filled; a live 3000-character counter with a soft 500-word tip; a fee box (Rs 390/-) and live summary; a full review with **Edit** links; an autosaved draft with a **Resume draft** banner; and an English/Hindi toggle that is remembered across pages.

**On submit** the browser generates a reference number (`CCSU/RTI/YYYY/MMDD####`, appeals `CCSU/RTI/FA/…`, verification `CCSU/VER/…`) and a PDF (an acknowledgement slip plus the full application, titled "Application under the RTI Act, 2005") using a locally vendored [jsPDF 4.2.1](assets/js/vendor/) (MIT). It then offers **Download PDF** and a prefilled **mailto:** draft. A copy is kept in `localStorage`. Verification e-mails go to registrar@ccsuniversity.ind.in for general requests, and to vigilance@ccsuniversity.ind.in for WES.

## One-click online submission (FormSubmit)

The buttons **Submit RTI online**, **Submit First Appeal online** and **Submit verification request online** send the submission straight to the University:

- The browser builds a `multipart/form-data` POST to `https://formsubmit.co/registrar@ccsuniversity.ac` containing the form fields (readable labels), `_subject` (e.g. `Online RTI Application – CCSU/RTI/2026/XXXXXXXX`), `_template=table`, `_captcha=false`, `_replyto=<applicant e-mail>`, an empty honeypot `_honey`, `_url`, and the generated PDF as `attachment`. On the RTI form the uploaded supporting PDF (max 2 MB) is attached too. First Appeals and verification requests (general and WES) also go to registrar@ccsuniversity.ac, with no CC. The Document Verification form has upload fields: **Marksheet (compulsory)**, Degree (optional), Other letters / documents (optional, multiple files) and **Payment receipt for Rs 390/- (compulsory)**. Files must be PDF, JPG or PNG, at most 2 MB each and 8 MB for all uploads together; they are kept on the device across refreshes (IndexedDB), combined with the summary PDF into one bundled PDF that is attached to the e-mail, and their filenames are listed in both the e-mail ("Attached Files") and the summary PDF.
- The random reference number, the automatic PDF download and the acknowledgement page are unchanged. The acknowledgement shows a spinner while sending, then either “Your RTI has been emailed to the University (registrar@, with vigilance@ in CC)” or an error with **Retry online submission**. The pre-filled **Email** (mailto) button stays as a fallback.
- **My Applications** (and the verification list) shows **Submitted online**, **Online submission failed** or **Draft email only** for each item.
- Why the standard endpoint and not `/ajax/`: FormSubmit's AJAX endpoint is reported not to deliver file attachments, while the standard endpoint does and returns a readable response cross-origin.
- **Attachment limit:** FormSubmit allows several files per submission, but all attachments together must not exceed **10 MB** ([FormSubmit documentation](https://formsubmit.co/documentation)). The generated PDF is about 0.3 MB and supporting uploads are limited to 2 MB by the form, so normal submissions stay far below this. If attachments would exceed the limit, the extra uploaded files are left out and the e-mail says so.
- **One bundled PDF attachment:** FormSubmit delivers only one file per `attachment` field, so the browser merges the generated summary PDF and every uploaded document into a single PDF, `<reference>-bundle.pdf` (for example `CCSU-VER-2026-XXXXXXXX-bundle.pdf`), using the locally vendored [pdf-lib](assets/js/vendor/) (MIT), which is loaded only when there are uploads. The summary pages come first, then the pages of each uploaded PDF; JPG/PNG images are placed on labelled A4 pages. An upload that cannot be read (for example a password-protected PDF) is replaced by a note page naming the file, and the e-mail lists it under "Uploaded files not included in the attachment". If the bundle is over 5 MB, images are recompressed; if it is still over 5 MB, the e-mail carries an "Attachment size note". When there are no uploads, the summary PDF itself is attached. The applicant's own PDF download and the compulsory "email your documents" step are unchanged.
- FormSubmit does not accept submissions from pages opened as local `file://` files; serve the site over http(s).

### One-time activation

The first time anyone submits through FormSubmit to registrar@ccsuniversity.ind.in, FormSubmit sends an **activation e-mail** to **registrar@ccsuniversity.ind.in** with an “Activate Form” link. Someone with access to that mailbox must click it **once**. Until then, submissions are held by FormSubmit and are not delivered (FormSubmit keeps held submissions for 30 days, but **uploaded files are not kept**, so attachments from submissions made before activation can be lost). After activation, submissions and their attachments are delivered normally. Check the spam folder if the activation e-mail does not appear. Changing the recipient address in `config.js` requires activating the new address again.

Set `onlineSubmit: false` in `assets/js/config.js` to switch online submission off and go back to PDF + mailto only.

## Configure: `assets/js/config.js`
Edit only this file. Keep the quotes, and leave a value `""` until it is notified.

| Key | Current value | Fill with |
|---|---|---|
| `rtiEmail` | `registrar@ccsuniversity.ind.in` (confirmed) | RTI cell e-mail (used by all RTI mailto buttons) |
| `pio.name`, `pio.designation`, `pio.email`, `pio.phone` | empty → shows "Public Information Officer (PIO), CCS University" | Officer details as notified by the University |
| `faa.name`, `faa.designation`, `faa.email`, `faa.phone` | empty → shows "First Appellate Authority, CCS University" | First Appellate Authority details |
| `pio.address`, `faa.address` | Registrar office, Ramgarhi, Meerut 250004 | Exact postal address of each officer |
| `fee.amount`, `fee.label` | `390`, `Rs 390/-` | Fee shown on the RTI form, as published on verification.ccsuniversity.ind.in |
| `staffContact` | RTI Cell, registrar@ccsuniversity.ind.in | Staff page contact |
| `onlineSubmit` | `true` | `false` turns off online submission (PDF + mailto only) |
| `formSubmit.endpoint` | `https://formsubmit.co/` | FormSubmit endpoint |
| `formSubmit.to` | registrar@ccsuniversity.ac | Recipient of online submissions |
| `formSubmit.cc` | empty (no CC) | CC list for online submissions |
| `formSubmit.captcha` | `false` | `true` adds FormSubmit's reCAPTCHA page |
| `formSubmit.bundleMaxMB` | `5` (default when not set) | Size above which images in the bundled PDF are recompressed |

## Deploy
GitHub Pages serves this repo from the `main` branch, root folder (`.nojekyll` included). There is no build step, so a push to `main` goes live within about a minute. To preview locally, run `python3 -m http.server` in the parent folder and open `http://localhost:8000/rti-ind/`. PDF generation needs http(s), not `file://`.

## Privacy
Drafts and saved copies stay in the applicant's browser (`localStorage`). This ind.in version uses its own browser storage (keys starting `ccsu_rtiind_` and the IndexedDB database `ccsu_rtiind_files_v1`), separate from the original portal at https://ccsuniversityrti.com/. When the applicant clicks **Submit online**, the submission and its PDF (plus the RTI supporting document, if uploaded) are relayed through FormSubmit (formsubmit.co) to the University's e-mail. The `mailto:` fallback and printed copies by post remain available.

## Sources
| Fact used in the portal | Source |
|---|---|
| Any citizen may seek information (Sec 3); no reasons required (Sec 6(2)) | [RTI Act, 2005](https://rti.gov.in/rti-act.pdf) |
| Reply within 30 days, or 48 hours for life or liberty (Sec 7(1)); deemed refusal (Sec 7(2)) | RTI Act, 2005 |
| First Appeal within 30 days; late appeal admissible for sufficient cause (Sec 19(1)) | RTI Act, 2005 |
| Second Appeal within 90 days to the State Information Commission (Sec 19(3)) | RTI Act, 2005 |
| Fee Rs 390/- for RTI applications and document verification; university account (CCS University, Meerut; Main, SB A/C 20195822291; IFSC IDIB000M690; Indian Bank, Meerut University branch); WES and contact e-mails | [verification.ccsuniversity.ind.in](https://verification.ccsuniversity.ind.in) |

This portal helps applicants prepare their requests. It does not replace the statutory process, and officer details must come from the University's notified list.


## Contact e-mails
The portal shows only the University's two e-mail IDs, as a labelled list in the footer, on the Staff page and on the Document Verification page:

- **Registrar:** registrar@ccsuniversity.ind.in (RTI applications, appeals and general verification)
- **Vigilance:** vigilance@ccsuniversity.ind.in (WES verification)

The header seal and university name, the **Main Website / मुख्य वेबसाइट** links in the top bar and nav, and the footer link all go to the main website, https://www.ccsuniversity.ind.in. External links open in a new tab.

---
© 2026 Chaudhary Charan Singh University, Meerut · Ramgarhi, Meerut, Uttar Pradesh 250004 · [registrar@ccsuniversity.ind.in](mailto:registrar@ccsuniversity.ind.in)

---

Developed and maintained by: The Department of Computer Science & Engineering (CSE) at [Sir Chhotu Ram Institute of Engineering & Technology (SCRIET)](https://ccsuscriet.com/), a constituent engineering institute of Chaudhary Charan Singh University (CCSU), Meerut.
