# Contributing

Suggest a hosting, domain, DNS, email or storage offer, correct an allowance or flag a discontinued plan. Use the issue form for suggestions, or edit `resources.tsv` in a pull request. Search the directory and open issues first. Send one unrelated product per submission.

## Evidence and disclosure

- Link directly to an official HTTPS pricing page, documentation or source repository. Use the canonical URL without query parameters, shorteners, affiliate links, referral codes or invite rewards.
- Describe what someone can do at no cost. Include exact limits, reset period, payment method requirements, trial expiry, renewal charges, restrictions and the date checked. Do not claim unlimited access just because the provider omits a limit.
- Disclose ownership, employment, sponsorship, resale or any other financial interest. Self-submissions are welcome with disclosure. Paid placement and incentives for positive reviews are not accepted.
- Use factual wording. A paid service with only a signup bonus is not a recurring free resource. Never post credentials or unredacted private account details.

## Editing the catalog

Keep the header and use one tab-separated line per listing. Use the nearest existing category. Fill every field. Use `Ongoing`, `Conditional`, `Student`, `Promotion`, `Trial` or `Bundle` for `access`. Distinguish paid bundles from registrations, shared hostnames and DNS hosting. Use `No`, `Required` or `Unknown` for `card`. For `custom`, use `Yes`, `No` or `Unknown` for hosting and `N/A` otherwise. Use a lowercase icon slug with letters, digits or hyphens, even if no SVG exists. The interface falls back to initials. Enter six hexadecimal digits without `#` and a review date in `YYYY-MM-DD` format. Distinct products may share one pricing page if they have different allowances or services.

Submit only source edits. The publication workflow regenerates README and website data. Locally, use Python 3.11+:

```sh
python check_catalog.py
python -m unittest -v
python build.py
```

Pull requests run these checks without fetching the submitted links. Maintainers review the evidence and fit before merging. Passing checks do not guarantee acceptance. A source-page response is not a product endorsement.
