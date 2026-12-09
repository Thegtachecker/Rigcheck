# RigCheck — GitHub-ready website package

RigCheck is a lightweight community benchmark tracker for unofficial GTA 6 PC projects. It compares real approved reports, uses median-based consensus, flags statistical outliers for review, and never invents FPS estimates. It does not host or distribute game files and does not request visitor names, email addresses, accounts, or location.

## Package contents

- `index.html` — responsive homepage, project directory, hardware checker, benchmark submission form, ad placements.
- `privacy.html` — starter privacy policy covering submissions, hosting logs, and optional advertising. Review it against the services actually enabled before launch.
- `consensus.js` — median consensus and robust outlier flagging.
- `gpu-match.js` — conservative GPU model matching.
- `hardware-summary.js` — descriptive CPU/RAM group summaries with sample counts.
- `project-info.js` — safe source/update rendering.
- `ads.js` — disabled-by-default Google AdSense slot bootstrap.
- `ads.txt.example` — format reminder only; it is not a live `ads.txt` file.
- `supabase.sql` — database schema, public read/submit policies, and private discovery candidate table.
- `scripts/discover-github-projects.mjs` and `scripts/discovery-classifier.mjs` — daily GitHub repository discovery, review-only type classification, and exact-description duplicate grouping; candidates are queued privately and never auto-published.
- `supabase-discovery-upgrade.sql` — one-time migration adding candidate classification and duplicate-review fields to the existing private queue.
- `.github/workflows/` — automated tests, GitHub Pages deployment, and optional daily discovery.
- `tests/` — Node built-in automated test suite.

## Verification

Requirements: Node.js 20 or later.

```bash
node --test tests/*.test.cjs
node --check consensus.js
node --check gpu-match.js
node --check hardware-summary.js
node --check project-info.js
node --check ads.js
node --check scripts/discover-github-projects.mjs
node --check scripts/discovery-classifier.mjs
```

GitHub Actions runs the tests and syntax checks on pushes and pull requests. The Pages workflow publishes only the static website files (`index.html`, `privacy.html`, and the browser JavaScript helpers). It does not publish the SQL schema or discovery script.

## Publish on GitHub Pages

1. Create a GitHub repository named `rigcheck` (public is simplest for GitHub Pages).
2. Upload the **contents of this `rigcheck` folder** to the repository root. Include the hidden `.github` folder and all files; do not upload the outer ZIP as the repository contents.
3. In repository **Settings → Pages**, set **Build and deployment → Source** to **GitHub Actions**.
4. Push/commit to the `main` branch. The test workflow runs, then the Pages workflow deploys the site.
5. Find the resulting URL in **Settings → Pages** or the deployment workflow summary.

The website can be published as a static informational site before Supabase is connected. Live benchmark lookup and submissions will remain disabled until the database configuration is completed.

## Connect Supabase (needed for live reports)

1. Create a Supabase project.
2. Open **SQL Editor** and run the complete `supabase.sql` file.
3. In Supabase project settings, copy the Project URL and publishable/anon public key.
4. In `index.html`, replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` in the `CONFIG` object.
5. Commit the updated file to GitHub. The public anon key is expected in the browser; never put a `service_role` or secret key in `index.html` or the repository.
6. Use the Supabase dashboard with an authorized administrator to review pending benchmark reports. Only manually approved reports appear in public results.

The SQL applies row-level security. Public visitors can read project data and approved reports, and can insert pending reports only. They cannot approve, edit, or delete reports. Public source reads are restricted to enabled high/medium reliability sources; public updates must be published and marked confirmed/probable. The candidate discovery queue has no anon/authenticated grants.

**Before opening submissions widely:** the starter does not include CAPTCHA or server-side IP/device rate limiting. Do not claim submissions are abuse-proof. Add a server-side anti-abuse layer (for example, a Supabase Edge Function with a privacy-appropriate CAPTCHA/rate-limit design), test RLS in a separate test project, and configure backups before a high-traffic launch. Statistical duplicate/outlier review is not fraud detection.

## Advertising setup (placements are ready; ads are not active yet)

The homepage contains responsive top and lower ad placements. They remain hidden and no advertising script is loaded until valid IDs are supplied.

1. Publish the site and build sufficient original, useful content. Apply to Google AdSense and complete its site review. Approval is controlled by Google and is not guaranteed.
2. After approval, obtain the publisher ID (`ca-pub-` followed by 16 digits) and create responsive display ad units to obtain their numeric slot IDs.
3. In `index.html`, set `window.RIGCHECK_ADS` near the bottom, for example:

```js
window.RIGCHECK_ADS = {
  client: 'ca-pub-1234567890123456',
  slots: { top: '1234567890', bottom: '0987654321' }
};
```

Replace the example IDs with the real values from the AdSense account. Never use the sample values above.

4. Create a root-level `ads.txt` file using the exact seller record supplied by the advertising account. `ads.txt.example` is only a reminder and must not be renamed/published as-is.
5. Review `privacy.html` and update it for the actual advertising provider and other connected services. Configure a Google-certified consent management platform if required for the regions/audience you serve before enabling personalized ads.
6. Commit the changes and verify the ad placements and privacy/consent behavior on the live site.

AdSense approval, ad serving, revenue, and timing cannot be guaranteed. Until the account and real IDs exist, RigCheck is **ad-placement ready, not monetized**.

## Optional daily project discovery

The included scheduled workflow searches public GitHub repository metadata once daily and queues possible candidates in Supabase. It classifies likely runtimes separately from launchers, trackers, archives, documentation, unrelated matches, and unclear candidates. Exact or near-identical normalized descriptions (token Jaccard similarity ≥0.80, with a minimum description length) receive a shared duplicate-review group. These are heuristic review hints, not proof of common ownership or copying. It does not verify authenticity or automatically publish a project. It requires repository Actions secrets:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Before the updated workflow runs, open Supabase **SQL Editor** and run the complete `supabase-discovery-upgrade.sql` file once. This adds review-only fields and does not delete existing candidates. Then add `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` under GitHub **Settings → Secrets and variables → Actions**. The service-role key is used only by the private GitHub Action and must never be placed in public files or committed. Until both secrets exist, the scheduled job exits cleanly without doing discovery. The source is GitHub repository search, not a complete scan of the internet. GitHub search results have endpoint-specific limits and may be incomplete; see the [GitHub search API documentation](https://docs.github.com/en/rest/search/search).

## Data and consensus rules

The checker matches exact project, build, resolution, and preset, then applies conservative GPU model matching. A minimum of five matching approved reports is required for a consensus. The median is used as the representative result. Robust deviation screening flags unusual reports but does not delete them or prove misconduct. CPU and RAM summaries are descriptive groupings; they do not establish that two systems are otherwise comparable. Sparse or inconsistent data is labelled rather than turned into a speculative FPS estimate.

## Launch checklist

- [ ] Upload repository contents and enable GitHub Actions Pages.
- [ ] Confirm CI passes and open the published URL.
- [ ] Create Supabase project and run SQL; test public RLS behavior.
- [ ] Add Supabase URL and public key to the site; test approved report lookup and pending submission.
- [ ] Add server-side anti-abuse protection and backups before promoting submissions.
- [ ] Review project source reliability and keep unverified projects clearly marked.
- [ ] Apply for advertising only after the site has sufficient original content; configure real ad IDs, `ads.txt`, and consent handling only after approval.

**Current status:** source package is prepared for GitHub. It is not yet published, connected to a live Supabase database, approved by an ad network, or earning revenue. Those steps require the owner's accounts, keys, and external approval.
