/* ==========================================================================
   SITE CONFIGURATION
   Fill these in after creating your Supabase project. See README.md.
   Everything keeps working (in demo mode) while these are empty.
   ========================================================================== */

export const CONFIG = {
  // Supabase → Project Settings → API
  supabaseUrl: "https://ipbsmtiwypmmvyvnmjgn.supabase.co",        // e.g. "https://abcdefghijkl.supabase.co"
  supabaseAnonKey: "sb_publishable_fqoV8yD4UY0Mo--RYeCnqw_BA_PcNgN",    // the publishable / "anon" key (safe to expose)

  // Optional: https://web3forms.com → gives you a free access key.
  // When set, contact messages are emailed to you automatically.
  web3formsKey: "",

  // Your live address, used for canonical/SEO links.
  // e.g. "https://yourname.github.io/portfolio"
  siteUrl: "https://singhkumarbibek-cloud.github.io/portfolio/",

  // Optional: a portrait for the hero. Leave empty to show the gold monogram.
  // Example: "assets/img/portrait.jpg"
  photoUrl: "",
};

/* Default content shown before Supabase is connected, and used to seed
   editable text. You can change all of this from /admin.html later. */
export const DEFAULT_SETTINGS = {
  name: "Bibek Kumar Singh",
  role: "Builder & Problem Solver",
  tagline:
    "I build useful things for the web — and I'm always learning something new.",
  about: `I'm Bibek, a curious builder who enjoys turning ideas into things people can actually use. My work sits somewhere between design and engineering — I care about clean interfaces, clear writing, and software that feels effortless.

When I'm not building, you'll usually find me reading, exploring new tools, or helping friends with their projects. I'm currently open to freelance work and full-time opportunities.`,
  location: "India",
  availability: "Open to opportunities",
  email: "singhkumarbibek@gmail.com",
  github: "",
  linkedin: "",
  twitter: "",
};

/* Demo projects shown when no database is connected yet. */
export const DEMO_PROJECTS = [
  {
    id: "demo-1",
    title: "Personal Portfolio",
    description:
      "The site you're looking at: a fast, accessible personal site with its own private admin panel for managing projects, copy, and messages.",
    tags: ["HTML", "CSS", "JavaScript", "Supabase"],
    url: "",
    repo_url: "",
  },
  {
    id: "demo-2",
    title: "Project One",
    description:
      "A short, clear description of what this project does, the problem it solves, and what you learned while building it.",
    tags: ["React", "Node.js"],
    url: "",
    repo_url: "",
  },
  {
    id: "demo-3",
    title: "Project Two",
    description:
      "Replace this with a real project from your admin panel. Good descriptions say what it is, who it's for, and why it matters.",
    tags: ["Python", "APIs"],
    url: "",
    repo_url: "",
  },
];

export const isConfigured = () =>
  Boolean(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);

const _clients = new Map();

/**
 * Lazily create (and cache) the Supabase client.
 * `persistSession: true` is only used by the admin page; public pages stay
 * session-free so an old admin login can't trigger token-refresh errors.
 */
export async function getSupabase({ persistSession = false } = {}) {
  if (!isConfigured()) return null;

  const cacheKey = persistSession ? "auth" : "public";
  if (_clients.has(cacheKey)) return _clients.get(cacheKey);

  const { createClient } = await import(
    "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm"
  );

  const client = createClient(
    CONFIG.supabaseUrl,
    CONFIG.supabaseAnonKey,
    persistSession
      ? {}
      : {
          auth: {
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        }
  );

  _clients.set(cacheKey, client);
  return client;
}
