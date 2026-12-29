// Generates search-engine and LLM discoverability files from assets/js/portfolio-data.js:
//   - SEO <head> blocks (title, description, canonical, Open Graph, JSON-LD) between <!-- seo:start/end --> markers
//   - static, crawlable HTML for JS-rendered sections between <!-- <container-id>:start/end --> markers
//   - sitemap.xml, feed.xml (RSS), llms.txt
// Usage: node scripts/build-seo.mjs          (write files)
//        node scripts/build-seo.mjs --check  (exit 1 if any generated output is stale)
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const SITE_URL = "https://aml-hassan-abd-el-hamid.github.io/Aml.github.io/";
const SITE_NAME = "Aml Hassan Esmail";
const DEFAULT_IMAGE = "assets/img/profile-2026.jpg";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");

const loadData = () => {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(root, "assets/js/portfolio-data.js"), "utf8"), sandbox);
  return sandbox.window.portfolioData;
};

const data = loadData();
const { profile } = data;
const articles = data.articles;

const absolute = (path) => new URL(path, SITE_URL).href;
const escapeHtml = (value) =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const jsonLd = (value) =>
  '<script type="application/ld+json">\n' +
  JSON.stringify(value, null, 2).replace(/</g, "\\u003c") +
  "\n</script>";
const isoDate = (day) => day + "T00:00:00Z";
const latestUpdate = () => articles.map((a) => a.updated || a.published).sort().at(-1);

const person = {
  "@type": "Person",
  "@id": SITE_URL + "#person",
  name: profile.name,
  url: SITE_URL,
  jobTitle: profile.headline,
  image: absolute(DEFAULT_IMAGE),
  sameAs: [profile.linkedin, profile.github, profile.medium]
};

const metaTags = ({ title, description, url, type, image, extra = [] }) => {
  const imageUrl = absolute(image || DEFAULT_IMAGE);
  return [
    `<title>${escapeHtml(title)}</title>`,
    `<meta name="description" content="${escapeHtml(description)}">`,
    `<meta name="author" content="${escapeHtml(profile.name)}">`,
    `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">`,
    `<link rel="canonical" href="${url}">`,
    `<link rel="alternate" type="application/rss+xml" title="${escapeHtml(SITE_NAME)} - Articles" href="${absolute("feed.xml")}">`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}">`,
    `<meta property="og:locale" content="en_US">`,
    `<meta property="og:type" content="${type}">`,
    `<meta property="og:title" content="${escapeHtml(title)}">`,
    `<meta property="og:description" content="${escapeHtml(description)}">`,
    `<meta property="og:url" content="${url}">`,
    `<meta property="og:image" content="${imageUrl}">`,
    ...extra,
    `<meta name="twitter:card" content="${image ? "summary_large_image" : "summary"}">`,
    `<meta name="twitter:title" content="${escapeHtml(title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(description)}">`,
    `<meta name="twitter:image" content="${imageUrl}">`
  ];
};

const articleHead = (article) => {
  const url = absolute(article.url);
  const headline = article.seoTitle || article.title;
  const description = article.seoDescription || article.description;
  const published = isoDate(article.published);
  const modified = isoDate(article.updated || article.published);
  const keywords = article.keywords || [];

  const tags = metaTags({
    title: headline + " | " + SITE_NAME,
    description,
    url,
    type: "article",
    image: article.image,
    extra: [
      `<meta property="article:published_time" content="${published}">`,
      `<meta property="article:modified_time" content="${modified}">`,
      `<meta property="article:author" content="${profile.linkedin}">`,
      ...(article.section ? [`<meta property="article:section" content="${escapeHtml(article.section)}">`] : []),
      ...keywords.map((tag) => `<meta property="article:tag" content="${escapeHtml(tag)}">`)
    ]
  });
  if (keywords.length) {
    tags.splice(2, 0, `<meta name="keywords" content="${escapeHtml(keywords.join(", "))}">`);
  }

  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BlogPosting",
        "@id": url + "#article",
        headline: article.title,
        alternativeHeadline: article.seoTitle,
        description,
        url,
        mainEntityOfPage: { "@type": "WebPage", "@id": url },
        datePublished: published,
        dateModified: modified,
        inLanguage: "en",
        author: person,
        publisher: { "@id": SITE_URL + "#person" },
        image: absolute(article.image || DEFAULT_IMAGE),
        articleSection: article.section,
        keywords: keywords.join(", ") || undefined,
        isPartOf: { "@type": "Blog", name: SITE_NAME + " - Articles", url: absolute("blogs.html") },
        sameAs: article.mediumUrl ? [article.mediumUrl] : undefined
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Articles", item: absolute("blogs.html") },
          { "@type": "ListItem", position: 3, name: article.title, item: url }
        ]
      }
    ]
  };

  return [...tags, jsonLd(structured)];
};

const mainPages = [
  {
    file: "index.html",
    url: SITE_URL,
    title: "Aml Hassan Esmail | AI Engineer & Data Scientist",
    description:
      "Portfolio of Aml Hassan Esmail, AI Engineer and Data Scientist. Applied AI systems, multi-agent workflows, RAG, and production ML delivery.",
    structured: {
      "@context": "https://schema.org",
      "@graph": [
        {
          ...person,
          description: profile.summary,
          worksFor: { "@type": "Organization", name: "Microsoft" },
          knowsAbout: data.skillGroups.map((group) => group.title)
        },
        { "@type": "WebSite", "@id": SITE_URL + "#website", name: SITE_NAME, url: SITE_URL, author: { "@id": SITE_URL + "#person" } }
      ]
    }
  },
  {
    file: "projects.html",
    url: absolute("projects.html"),
    title: "Aml Hassan Esmail | Projects",
    description:
      "Selected AI and data science projects by Aml Hassan Esmail, including agentic systems, RAG, NLP, and production ML work."
  },
  {
    file: "blogs.html",
    url: absolute("blogs.html"),
    title: "Aml Hassan Esmail | Articles on LLM Security, Federated Learning and NLP",
    description:
      "Articles and technical writing by Aml Hassan Esmail on LLM security, AI engineering, federated learning, and Arabic NLP.",
    structured: {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: SITE_NAME + " - Articles",
      url: absolute("blogs.html"),
      author: person,
      blogPost: articles.map((article) => ({
        "@type": "BlogPosting",
        headline: article.title,
        url: absolute(article.url),
        datePublished: isoDate(article.published),
        dateModified: isoDate(article.updated || article.published)
      }))
    }
  }
];

const articleCards = (entries) =>
  entries.flatMap((article) => [
    `<article class="article-card">`,
    `  <h3><a href="${escapeHtml(article.url)}">${escapeHtml(article.title)}</a></h3>`,
    `  <p class="article-meta">${escapeHtml(article.publication)}</p>`,
    `  <p>${escapeHtml(article.description)}</p>`,
    `  <a class="card-link" href="${escapeHtml(article.url)}">Read article</a>`,
    `</article>`
  ]);

const replaceBlock = (html, name, render) => {
  const pattern = new RegExp(`([ \\t]*)<!-- ${name}:start -->[\\s\\S]*?<!-- ${name}:end -->`);
  if (!pattern.test(html)) {
    throw new Error(`Missing <!-- ${name}:start --> / <!-- ${name}:end --> markers`);
  }
  return html.replace(
    pattern,
    (_, indent) => `${indent}<!-- ${name}:start -->\n${render(indent)}\n${indent}<!-- ${name}:end -->`
  );
};

const indentLines = (lines, indent) => lines.map((line) => line.replace(/^/gm, indent)).join("\n");

const pageOutputs = new Map();

const updatePage = (file, transform) => {
  const path = join(root, file);
  const original = readFileSync(path, "utf8");
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const updated = transform(original.replace(/\r\n/g, "\n")).replace(/\n/g, eol);
  pageOutputs.set(path, { original, updated });
};

const list = (tag, className, items) => [
  `<${tag}${className ? ` class="${className}"` : ""}>`,
  ...items.map((item) => `  <li>${escapeHtml(item)}</li>`),
  `</${tag}>`
];

// Static HTML mirroring the render functions in assets/js/portfolio-site.js, so crawlers that do not run
// JavaScript still see the content. Keep both in sync when changing card markup.
const renderers = {
  highlights: () => data.highlights.map((entry) => `<li>${escapeHtml(entry)}</li>`),
  skills: () =>
    data.skillGroups.flatMap((group) => [
      `<article class="skill-card">`,
      `  <h3>${escapeHtml(group.title)}</h3>`,
      ...list("ul", "skill-list", group.items).map((line) => "  " + line),
      `</article>`
    ]),
  experience: () =>
    data.experience.flatMap((job) => [
      `<article class="timeline-item">`,
      `  <h3 class="timeline-role">${escapeHtml(job.role)}</h3>`,
      `  <p class="timeline-company">${escapeHtml(job.company)}</p>`,
      `  <p class="timeline-meta">${escapeHtml(job.period + " | " + job.location)}</p>`,
      ...list("ul", "timeline-bullets", job.bullets).map((line) => "  " + line),
      `</article>`
    ]),
  projects: () =>
    data.featuredProjects.flatMap((project) => [
      `<article class="project-card">`,
      `  <h3>${escapeHtml(project.title)}</h3>`,
      `  <p>${escapeHtml(project.summary)}</p>`,
      ...(project.highlights && project.highlights.length
        ? list("ul", "project-highlights", project.highlights).map((line) => "  " + line)
        : []),
      ...(project.tags && project.tags.length
        ? [
            `  <div class="project-tags">`,
            ...project.tags.map((tag) => `    <span class="tag">${escapeHtml(tag)}</span>`),
            `  </div>`
          ]
        : []),
      ...(project.link
        ? [
            `  <a class="card-link" href="${escapeHtml(project.link)}"${
              project.openInNewTab ? ' target="_blank" rel="noopener noreferrer"' : ""
            }>${escapeHtml(project.linkLabel || "Learn more")}</a>`
          ]
        : []),
      `</article>`
    ]),
  publications: () =>
    data.publications.flatMap((publication) => [
      `<li>`,
      `  <h3>${escapeHtml(publication.title)}</h3>`,
      `  <p>${escapeHtml(publication.authors + " - " + publication.venue)}</p>`,
      `</li>`
    ]),
  education: () =>
    data.education.flatMap((entry) => [
      `<li>`,
      `  <h3>${escapeHtml(entry.title)}</h3>`,
      `  <p>${escapeHtml(entry.details)}</p>`,
      `</li>`
    ]),
  certificates: () => data.certificates.flatMap((certificate) => [`<li>`, `  <p>${escapeHtml(certificate)}</p>`, `</li>`]),
  articles: (limit) => articleCards(typeof limit === "number" ? articles.slice(0, limit) : articles)
};

// Marker names match the container ids, e.g. <!-- skills-grid:start --> inside <div id="skills-grid">.
const staticSections = {
  "index.html": [
    ["highlights-list", "highlights"],
    ["skills-grid", "skills"],
    ["experience-list", "experience"],
    ["featured-projects-grid", "projects"],
    ["publication-list", "publications"],
    ["education-list", "education"],
    ["certificates-list", "certificates"],
    ["latest-articles-grid", "articles", 3]
  ],
  "projects.html": [["featured-projects-grid", "projects"]],
  "blogs.html": [
    ["articles-grid", "articles"],
    ["publication-list-extended", "publications"]
  ]
};

mainPages.forEach((page) => {
  updatePage(page.file, (html) => {
    const lines = metaTags({ title: page.title, description: page.description, url: page.url, type: "website" });
    if (page.structured) {
      lines.push(jsonLd(page.structured));
    }
    let result = replaceBlock(html, "seo", (indent) => indentLines(lines, indent));
    (staticSections[page.file] || []).forEach(([id, renderer, option]) => {
      result = replaceBlock(result, id, (indent) => indentLines(renderers[renderer](option), indent + "  "));
    });
    return result;
  });
});

articles.forEach((article) => {
  updatePage(article.url, (html) => replaceBlock(html, "seo", (indent) => indentLines(articleHead(article), indent)));
});

const escapeXml = escapeHtml;
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...[
    { loc: SITE_URL, lastmod: latestUpdate() },
    { loc: absolute("projects.html") },
    { loc: absolute("blogs.html"), lastmod: latestUpdate() },
    ...articles.map((a) => ({ loc: absolute(a.url), lastmod: a.updated || a.published }))
  ].map(
    (entry) =>
      `  <url>\n    <loc>${escapeXml(entry.loc)}</loc>\n` +
      (entry.lastmod ? `    <lastmod>${entry.lastmod}</lastmod>\n` : "") +
      `  </url>`
  ),
  "</urlset>",
  ""
].join("\n");

const rssDate = (day) => new Date(isoDate(day)).toUTCString();
const feed = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
  "  <channel>",
  `    <title>${escapeXml(SITE_NAME)} - Articles</title>`,
  `    <link>${absolute("blogs.html")}</link>`,
  `    <atom:link href="${absolute("feed.xml")}" rel="self" type="application/rss+xml"/>`,
  `    <description>Articles by ${escapeXml(profile.name)} on LLM security, AI engineering, federated learning, and NLP.</description>`,
  "    <language>en</language>",
  `    <lastBuildDate>${rssDate(latestUpdate())}</lastBuildDate>`,
  ...articles.map((article) =>
    [
      "    <item>",
      `      <title>${escapeXml(article.title)}</title>`,
      `      <link>${absolute(article.url)}</link>`,
      `      <guid isPermaLink="true">${absolute(article.url)}</guid>`,
      `      <pubDate>${rssDate(article.published)}</pubDate>`,
      `      <description>${escapeXml(article.seoDescription || article.description)}</description>`,
      ...(article.keywords || []).map((tag) => `      <category>${escapeXml(tag)}</category>`),
      "    </item>"
    ].join("\n")
  ),
  "  </channel>",
  "</rss>",
  ""
].join("\n");

const llms = [
  `# ${profile.name}`,
  "",
  `> ${profile.headline}. ${profile.summary}`,
  "",
  "This site hosts original technical articles and portfolio projects. Articles are plain HTML pages and may be quoted or cited with a link to the article URL.",
  "",
  "## Articles",
  "",
  ...articles.map(
    (article) =>
      `- [${article.title}](${absolute(article.url)}): ${article.seoDescription || article.description} (published ${article.published}, updated ${article.updated || article.published})`
  ),
  "",
  "## About the author",
  "",
  `- [Portfolio](${SITE_URL}): experience, skills, and featured AI projects`,
  `- [Projects](${absolute("projects.html")}): agentic AI, RAG, NLP, and ML projects`,
  `- [LinkedIn](${profile.linkedin})`,
  `- [GitHub](${profile.github})`,
  `- [Medium](${profile.medium})`,
  ""
].join("\n");

const fileOutputs = new Map(
  [
    ["sitemap.xml", sitemap],
    ["feed.xml", feed],
    ["llms.txt", llms]
  ].map(([name, content]) => {
    const path = join(root, name);
    return [path, { original: existsSync(path) ? readFileSync(path, "utf8").replace(/\r\n/g, "\n") : null, updated: content }];
  })
);

const stale = [];
for (const [path, { original, updated }] of [...pageOutputs, ...fileOutputs]) {
  if (original === updated) {
    continue;
  }
  stale.push(path.slice(root.length + 1));
  if (!checkOnly) {
    writeFileSync(path, updated);
  }
}

if (checkOnly && stale.length) {
  console.error("Generated SEO output is stale. Run `node scripts/build-seo.mjs`:\n  " + stale.join("\n  "));
  process.exit(1);
}
console.log(stale.length ? (checkOnly ? "" : "Updated:\n  " + stale.join("\n  ")) : "SEO output is up to date.");
