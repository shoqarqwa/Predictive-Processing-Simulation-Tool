# Link and Markdown verification

**Gate date:** 2026-08-02

## Internal links

All 22 Markdown internal file links resolved within the corrected candidate root: 22/22 PASS. No link escaped the candidate root.

## GitHub-Flavored Markdown render

All 28 Markdown files present at the corrected RC1 check parsed to non-empty HTML using `cmarkgfm` 2025.10.22: 28/28 PASS. Link syntax passed the structural scan.

## External links

All 15 unique external URLs in the public Markdown and frozen HTML were rechecked by redirected GET. Fourteen returned HTTP 200, including the official Apache license text. The Friston DOI resolved through `doi.org` to the Royal Society publisher, whose automated endpoint returned HTTP 403; the DOI registry record itself returned HTTP 200 from Crossref. It is therefore recorded as a valid registered DOI with publisher bot protection, not as an unverified or missing identifier.

| Link | Gate result |
|---|---|
| `https://doi.org/10.1016/j.jmp.2015.11.003` | 200 after redirect |
| `https://doi.org/10.1038/415429a` | 200 after redirect |
| `https://doi.org/10.1038/4580` | 200 after redirect |
| `https://doi.org/10.1098/rstb.2005.1622` | DOI registry 200; publisher endpoint 403 bot challenge |
| `https://doi.org/10.1214/aoms/1177706645` | 200 after redirect |
| `https://doi.org/10.6028/NIST.SP.800-22r1a` | 200 by GET after redirect |
| `https://doi.org/10.6028/NIST.TN.1900` | 200 by GET after redirect |
| `https://github.com/imneme/pcg-c-basic` | 200 |
| `https://web.stanford.edu/~boyd/cvxbook/` | 200 |
| `https://www.apache.org/licenses/LICENSE-2.0.txt` | 200; bytes match root `LICENSE` |
| `https://www.cs.ubc.ca/~murphyk/Papers/bayesGauss.pdf` | 200 |
| `https://www.nist.gov/pml/nist-technical-note-1297` | 200 |
| `https://www.pcg-random.org/download.html` | 200 |
| `https://www.pcg-random.org/pdf/hmc-cs-2014-0905.pdf` | 200 |
| `https://www.w3.org/TR/WCAG22/` | 200 |

No repository, DOI, ORCID, affiliation, maintainer-email, or hosted-demo link was invented. The restricted first attempt could not resolve external hosts; the required scan was rerun with approved network access and produced the results above.
