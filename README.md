# Aml Hassan Esmail Portfolio

This repository powers the GitHub Pages site:

- **Production URL:** https://aml-hassan-abd-el-hamid.github.io/Aml.github.io/

## Deployment

GitHub Pages serves the `master` branch directly (built-in *pages build and deployment*); there is no build step and
`.nojekyll` disables Jekyll processing. The site uses its default GitHub Pages address, so keep the repository free of
a `CNAME` file unless configuring a domain you own.

`.github/workflows/check-seo.yml` runs `node scripts/build-seo.mjs --check` on every push and pull request and fails if
the generated files are stale.

## Main files to maintain

The portfolio is now data-driven for easy updates:

- `assets/js/portfolio-data.js` -> **single source of truth** for:
  - profile/contact info
  - availability status
  - skills
  - experience
  - featured projects
  - publications
  - education
  - certificates
  - articles
- `index.html` -> homepage layout
- `projects.html` -> project listings page
- `blogs.html` -> article listings page
- `assets/css/palette.css` -> shared cream, ink, and green colors for the whole site
- `assets/css/portfolio-modern.css` -> main portfolio layouts and calm theme
- `assets/css/article-editorial.css` -> reading-focused layout for the OWASP checklist article
- `assets/js/portfolio-site.js` -> UI rendering + navigation behavior
- `scripts/build-seo.mjs` -> generates static HTML, SEO tags, sitemap, feed, and `llms.txt` from the data file
- `assets/img/articles/` -> self-hosted article images

## How to update content quickly

After **any** change to `assets/js/portfolio-data.js`, run `node scripts/build-seo.mjs` before committing so the static
HTML that search engines read stays in sync with what the browser renders.

### Add a new article
1. Open `assets/js/portfolio-data.js`
2. Add a new object to the `articles` array:
   - `title`
   - `url`
   - `publication`
   - `description`
   - `published` / `updated` (`YYYY-MM-DD`)
   - optional SEO fields: `seoTitle`, `seoDescription`, `keywords`, `section`, `image`, `mediumUrl`
3. Run `node scripts/build-seo.mjs` (see below).
4. Commit and push -> GitHub Pages redeploys automatically.

### Create a new local article page
1. Copy one of the files in `articles/` as a template.
2. Keep the same Medium-style structure (`article-shell` -> `article-inner` -> `article-body`) and update title/content/metadata.
3. Keep the `<!-- seo:start -->` / `<!-- seo:end -->` markers in `<head>`; the title, description, and social/structured
   data between them are generated.
4. Add/update the matching entry in `assets/js/portfolio-data.js` so it appears on `blogs.html`, then run
   `node scripts/build-seo.mjs`.

### Update experience
1. Open `assets/js/portfolio-data.js`
2. Edit the `experience` array entries (`role`, `company`, `period`, `location`, `bullets`).
3. Run `node scripts/build-seo.mjs`, then commit and push.

### Update opportunities status
1. Open `assets/js/portfolio-data.js`
2. Edit the `availability.title` and `availability.description` fields.
3. Commit and push. (Availability text is static in `index.html` too; update both.)

### Add or remove hero photo (optional)
1. The homepage is currently text-first (no profile image block).
2. If you want a hero photo again, add a `hero-visual` block back inside the hero section in `index.html` and point it to your preferred image in `assets/img/`.
3. Commit and push.

## Search engine and LLM visibility

`node scripts/build-seo.mjs` regenerates, from `assets/js/portfolio-data.js`:

- the `<!-- seo:start -->` blocks in `index.html`, `projects.html`, `blogs.html`, and every article: title,
  description, canonical URL, Open Graph/Twitter tags, and schema.org JSON-LD (`BlogPosting`, `Person`, `Blog`)
- the `<!-- <container-id>:start -->` blocks inside the content containers of `index.html`, `projects.html`, and
  `blogs.html` (skills, experience, projects, publications, education, certificates, article cards): static HTML
  mirroring `portfolio-site.js`, so crawlers that do not run JavaScript (GPTBot, ClaudeBot, PerplexityBot) see the
  content and article links. Keep the markup in both files in sync when changing card layouts.
- `sitemap.xml`, `feed.xml` (RSS), and `llms.txt`

Run `node scripts/build-seo.mjs --check` to verify the generated output is up to date. Do not hand-edit content
between the markers.

One-time manual steps (outside this repository):

1. **Google Search Console**: add a *URL prefix* property for the production URL, verify it (HTML tag method), submit
   `sitemap.xml`, and use *URL Inspection -> Request indexing* for each article.
2. **Bing Webmaster Tools**: import the site from Search Console and submit `sitemap.xml`. ChatGPT search and Copilot
   rely heavily on Bing's index.
3. **Medium duplicates**: every article is also on Medium. For each Medium story: *Edit story -> ... -> More settings
   -> Advanced Settings -> This story was originally published elsewhere*, enter the portfolio article URL, save, and
   republish, so search engines credit this site instead of indexing only the Medium copy.

`robots.txt` only works at the domain root (`https://aml-hassan-abd-el-hamid.github.io/robots.txt`), which this
project site does not control; with no root `robots.txt`, all crawlers are allowed.

## Performance notes

- Local theme stylesheet links and their shared palette import use a `?v=` release
  token to avoid stale styles after deployment. Bump these tokens together when
  publishing future theme changes.
- The main pages use lightweight custom JS/CSS with deferred scripts.
- Only Bootstrap CSS and Bootstrap Icons are vendored; article images are self-hosted under `assets/img/articles/`.
- Content comes from a single local data file; it is prerendered into the HTML and re-rendered by JS.
