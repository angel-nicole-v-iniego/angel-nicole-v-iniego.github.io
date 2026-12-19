# TODO-CONTENT

Everything here lives in `content/cv.json`. Unfilled items show on screen as dashed `+ …` tags and are **hidden when printed**, so the PDF never shows a placeholder.

## Missing facts `[FILL]`

- [ ] **Roll captions**: place and year for each scan (`content/roll.json`). Camera and film are set: Kodak M38, Kodak Gold.
- [ ] **Complex Systems Team outputs**: posters, talks, write-ups (Frame 5). Delete the line if none yet.
- [ ] **Model-router plug-in**: name and link once it has them (`build-router`). It shows as "AI model-router plug-in · In development" for now.
- [ ] **CV PDF**: leave `contact.cvPdf` empty to use the print-to-PDF button, or add a path to a compiled PDF

## Settled (Dec 2026)

- GitHub: angel-nicole-v-iniego
- Elementary: Cauayan City School of Excellence Inc., 2010–2018; MTAP (2014, 2017) and Press Conference awards confirmed as elementary.
- RSI Policython = **Recursive Self-Improvement** (written out in full so it isn't confused with MIT's Research Science Institute).
- MANU Development Grant: Cauayan City LGU.
- ACET tutoring: 2026. Complex Systems Team: since Aug 2026.
- What's next: "Next: where physics, value, and governance intersect."
- Film: Kodak M38 (bought from Carousell), Kodak Gold 35mm (Frame 10)
- DOST Merit Scholar (Frame 4 and /cv education)
- Hometown and parents: Cauayan City, Isabela; Dad (Chemistry) and Inang (Araling Panlipunan) are educators (Frame 1 and the info bio)
- GWA shows its scale: "GWA 1.83 (1.00 = highest)".
- Filipino-essays study listed as "Paper submitted to NeurIPS 2024", with title and findings.
- Congress: congressional technical working group on the proposed *Artificial Intelligence Development and Regulation Act* (2026).
- EAGxSingapore: 2025 and 2026.
- Added from the Aug 2026 Word résumé: Competitions and Scholarships & Grants sections, Project pUNO, sharper dates.
- Phone number is deliberately **not** on the website.

## Copy to approve (DRAFT, written by me)

- [ ] **Voice lines** for all ten frames (`frames[].voice`)
- [ ] **Info panel** bio (`info.body`) and credits (`info.credits`). The Mixamo credit only holds if we end up using Mixamo.
- [ ] **Profile** paragraph (`profile`), adapted from your AI-safety CV

## Assets still needed

- [x] Film scans for The Roll: 10 received (originals in `content/roll/`, manifest `content/roll.json`; `npm run roll` publishes them). The brief suggests 12–36; 10 works, more welcome.
- [ ] **Captions** for each scan: place · year · stock · camera (`content/roll.json`)
- [ ] **Alt text** (DRAFT, I wrote it without naming anyone): edit to say who/what you'd like
- [ ] **Consent**: 8 of the 10 show people, including two large group shots, a café table and a formal event. Check they're happy to be on a public site; drop any that aren't.
- [x] **roll-05**: licence plate blurred in the published copies (your scan is untouched; delete `redact` in roll.json to undo)
- [ ] Avatar direction (faceless? hair, glasses, camera model)
