import {
  CONFIG,
  DEFAULT_SETTINGS,
  DEMO_PROJECTS,
  getSupabase,
  isConfigured,
} from "./config.js";

/* -------------------------------------------------------------------------- */
/*  Helpers                                                                   */
/* -------------------------------------------------------------------------- */

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const escapeHtml = (str = "") =>
  String(str).replace(/[&<>"']/g, (ch) => {
    switch (ch) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#39;";
    }
  });

/** Only allow links that start with http(s). */
const safeUrl = (url) => {
  try {
    const parsed = new URL(String(url).trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:"
      ? parsed.href
      : "";
  } catch {
    return "";
  }
};

/* -------------------------------------------------------------------------- */
/*  Content                                                                   */
/* -------------------------------------------------------------------------- */

let settings = { ...DEFAULT_SETTINGS };

async function loadContent() {
  const client = await getSupabase();
  if (!client) {
    applySettings(settings);
    renderProjects(DEMO_PROJECTS);
    return;
  }

  try {
    const [{ data: rows }, { data: projects }] = await Promise.all([
      client.from("site_settings").select("key, value"),
      client
        .from("projects")
        .select("id, title, description, tags, url, repo_url, image_url")
        .eq("published", true)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: false }),
    ]);

    if (rows?.length) {
      for (const row of rows) {
        if (row.value != null && row.value !== "") settings[row.key] = row.value;
      }
    }

    applySettings(settings);
    renderProjects(projects?.length ? projects : []);
  } catch (error) {
    console.error("Could not load content from Supabase:", error);
    applySettings(settings);
    renderProjects(DEMO_PROJECTS);
  }
}

function applySettings(values) {
  $$("[data-setting]").forEach((el) => {
    const key = el.dataset.setting;
    const value = values[key];
    if (!value) return;

    if (key === "email") {
      el.setAttribute("href", `mailto:${value}`);
      const label = el.querySelector("[data-email-text]") || el;
      label.textContent = value;
    } else {
      el.textContent = value;
    }
  });

  const aboutEl = $("[data-setting-html='about']");
  if (aboutEl && values.about) {
    aboutEl.innerHTML = String(values.about)
      .split(/\n\s*\n/)
      .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
      .join("");
  }

  renderSocials(values);

  // Keep the page title / description in sync with the editable name.
  if (values.name) {
    document.title = `${values.name} — ${values.role || "Portfolio"}`;
    $('meta[property="og:title"]')?.setAttribute(
      "content",
      `${values.name} — ${values.role || "Portfolio"}`
    );
  }

  if (CONFIG.siteUrl) {
    let canonical = document.getElementById("canonical-link");
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.id = "canonical-link";
      canonical.rel = "canonical";
      document.head.appendChild(canonical);
    }
    canonical.href = CONFIG.siteUrl;

    let ogUrl = document.querySelector('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement("meta");
      ogUrl.setAttribute("property", "og:url");
      document.head.appendChild(ogUrl);
    }
    ogUrl.setAttribute("content", CONFIG.siteUrl);
  }
}

function renderSocials(values) {
  const wrap = $("#social-links");
  if (!wrap) return;

  const links = [
    ["github", values.github, "GitHub"],
    ["linkedin", values.linkedin, "LinkedIn"],
    ["twitter", values.twitter, "X / Twitter"],
  ].filter(([, url]) => safeUrl(url));

  const icons = {
    github:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5C4 13 7 15 10 15a4.8 4.8 0 0 0-1 3.5V22"/><path d="M9 18c-4.5 2-5-2-7-2"/></svg>',
    linkedin:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6Z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/></svg>',
    twitter:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2Z"/></svg>',
  };

  wrap.innerHTML = links
    .map(
      ([key, url, label]) =>
        `<a href="${escapeHtml(
          safeUrl(url)
        )}" target="_blank" rel="noopener noreferrer me">${icons[key]}<span>${label}</span></a>`
    )
    .join("");
}

function renderProjects(projects) {
  const grid = $("#projects-grid");
  if (!grid) return;

  if (!projects.length) {
    grid.innerHTML = `<div class="projects-empty">No projects yet — add one from the admin panel.</div>`;
    return;
  }

  grid.innerHTML = projects
    .map((project, index) => {
      const tags = (project.tags || [])
        .map((tag) => `<li class="tag">${escapeHtml(tag)}</li>`)
        .join("");

      const url = safeUrl(project.url);
      const repo = safeUrl(project.repo_url);
      const image = safeUrl(project.image_url);

      const links = [
        repo
          ? `<a href="${escapeHtml(
              repo
            )}" target="_blank" rel="noopener noreferrer" aria-label="Source code for ${escapeHtml(
              project.title
            )}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5C4 13 7 15 10 15a4.8 4.8 0 0 0-1 3.5V22"/><path d="M9 18c-4.5 2-5-2-7-2"/></svg></a>`
          : "",
        url
          ? `<a href="${escapeHtml(
              url
            )}" target="_blank" rel="noopener noreferrer" aria-label="Visit ${escapeHtml(
              project.title
            )}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><path d="M15 3h6v6M10 14 21 3"/></svg></a>`
          : "",
      ].join("");

      return `
        <article class="project-card reveal" style="--delay: ${
          index * 70
        }ms">
          ${
            image
              ? `<img class="project-image" src="${escapeHtml(
                  image
                )}" alt="" loading="lazy" />`
              : ""
          }
          <div class="project-top">
            <span class="project-number">${String(index + 1).padStart(
              2,
              "0"
            )}</span>
            ${links ? `<div class="project-links">${links}</div>` : ""}
          </div>
          <h3>${escapeHtml(project.title)}</h3>
          ${
            project.description
              ? `<p>${escapeHtml(project.description)}</p>`
              : ""
          }
          ${tags ? `<ul class="tags">${tags}</ul>` : ""}
        </article>`;
    })
    .join("");

  observeReveals();
}

/* -------------------------------------------------------------------------- */
/*  Theme                                                                     */
/* -------------------------------------------------------------------------- */

function initTheme() {
  const root = document.documentElement;
  const toggle = $("#theme-toggle");

  const sync = () => {
    const isDark = root.dataset.theme === "dark";
    toggle?.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
    $('meta[name="theme-color"]')?.setAttribute(
      "content",
      isDark ? "#12110e" : "#f8f6f1"
    );
  };

  toggle?.addEventListener("click", () => {
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("theme", root.dataset.theme);
    } catch {}
    sync();
  });

  sync();
}

/* -------------------------------------------------------------------------- */
/*  Navigation & motion                                                       */
/* -------------------------------------------------------------------------- */

function initNav() {
  const header = $("#site-header");
  const toggle = $("#nav-toggle");
  const links = $("#nav-links");

  const setOpen = (open) => {
    links?.classList.toggle("is-open", open);
    toggle?.setAttribute("aria-expanded", String(open));
    toggle?.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  };

  toggle?.addEventListener("click", () => {
    setOpen(!links.classList.contains("is-open"));
  });

  links?.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 720) setOpen(false);
  });

  const onScroll = () => header?.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}

let revealObserver;

function observeReveals() {
  const items = $$(".reveal:not(.is-visible)");

  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("is-visible"));
    return;
  }

  if (!revealObserver) {
    revealObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
  }

  items.forEach((el) => revealObserver.observe(el));
}

/* -------------------------------------------------------------------------- */
/*  Contact form                                                              */
/* -------------------------------------------------------------------------- */

function initContactForm() {
  const form = $("#contact-form");
  if (!form) return;

  const status = $("#form-status");
  const submit = $("#cf-submit");
  const submitLabel = submit?.innerHTML;

  const show = (message, type) => {
    if (!status) return;
    status.textContent = message;
    status.className = `form-status is-visible is-${type}`;
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const data = new FormData(form);
    const name = String(data.get("name") || "").trim();
    const email = String(data.get("email") || "").trim();
    const message = String(data.get("message") || "").trim();
    const honeypot = String(data.get("company") || "").trim();

    if (honeypot) {
      show("Thanks — your message was sent.", "success");
      form.reset();
      return;
    }

    if (name.length < 2) return show("Please enter your name.", "error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return show("Please enter a valid email address.", "error");
    if (message.length < 10)
      return show("Please write a slightly longer message.", "error");

    submit.disabled = true;
    if (submit) submit.textContent = "Sending…";

    let delivered = false;
    const errors = [];

    // 1. Email notification (optional, via Web3Forms)
    if (CONFIG.web3formsKey) {
      try {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json" },
          body: JSON.stringify({
            access_key: CONFIG.web3formsKey,
            subject: `New message from ${name}`,
            name,
            email,
            message,
          }),
        });
        const result = await response.json();
        if (result.success) delivered = true;
        else errors.push(result.message || "Email delivery failed");
      } catch (error) {
        errors.push(error.message);
      }
    }

    // 2. Save to Supabase (also powers the admin inbox)
    if (isConfigured()) {
      try {
        const client = await getSupabase();
        const { error } = await client.from("messages").insert({ name, email, message });
        if (!error) delivered = true;
        else errors.push(error.message);
      } catch (error) {
        errors.push(error.message);
      }
    }

    // 3. Nothing configured → fall back to the visitor's mail app.
    if (!CONFIG.web3formsKey && !isConfigured()) {
      window.location.href = `mailto:${settings.email}?subject=${encodeURIComponent(
        `Hello from ${name}`
      )}&body=${encodeURIComponent(`${message}\n\n— ${name} (${email})`)}`;
      delivered = true;
    }

    if (delivered) {
      show("Thanks for reaching out — your message has been sent. I'll reply soon.", "success");
      form.reset();
    } else {
      console.error("Contact form failed:", errors);
      show(
        `Sorry, the message couldn't be sent. Please email me directly at ${settings.email}.`,
        "error"
      );
    }

    submit.disabled = false;
    if (submit && submitLabel) submit.innerHTML = submitLabel;
  });
}

/* -------------------------------------------------------------------------- */
/*  Boot                                                                      */
/* -------------------------------------------------------------------------- */

$("#year") && ($("#year").textContent = new Date().getFullYear());

initTheme();
initNav();
initContactForm();
observeReveals();
loadContent();
