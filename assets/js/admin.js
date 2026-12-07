import {
  CONFIG,
  DEFAULT_SETTINGS,
  getSupabase,
  isConfigured,
} from "./config.js";

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const views = {
  loading: $("#loading-view"),
  setup: $("#setup-view"),
  login: $("#login-view"),
  app: $("#app-view"),
};

const showView = (name) => {
  Object.entries(views).forEach(([key, el]) => {
    el?.classList.toggle("is-hidden", key !== name);
  });
};

let client = null;
let projects = [];
let toastTimer;
let dashboardBound = false;

function toast(message, type = "success") {
  const el = $("#toast");
  if (!el) return;
  el.textContent = message;
  el.className = `toast is-visible${type === "error" ? " is-error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("is-visible"), 3200);
}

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

const formatDate = (value) => {
  try {
    return new Intl.DateTimeFormat(undefined, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return "";
  }
};

/* -------------------------------------------------------------------------- */
/*  Auth                                                                      */
/* -------------------------------------------------------------------------- */

function bindLogin() {
  const form = $("#login-form");
  const status = $("#login-status");
  const submit = $("#login-submit");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = $("#login-email").value.trim();
    const password = $("#login-password").value;

    if (!email || !password) {
      status.textContent = "Enter your email and password.";
      status.className = "form-status is-visible is-error";
      return;
    }

    submit.disabled = true;
    submit.textContent = "Signing in…";

    const { error } = await client.auth.signInWithPassword({ email, password });

    submit.disabled = false;
    submit.textContent = "Sign in";

    if (error) {
      status.textContent =
        error.message === "Invalid login credentials"
          ? "Wrong email or password. Check the account in Supabase → Authentication → Users."
          : error.message;
      status.className = "form-status is-visible is-error";
      return;
    }

    status.className = "form-status";
    status.textContent = "";
    await enterDashboard();
  });
}

function bindSignOut() {
  $("#sign-out")?.addEventListener("click", async () => {
    await client.auth.signOut();
    showView("login");
  });
}

/* -------------------------------------------------------------------------- */
/*  Projects                                                                  */
/* -------------------------------------------------------------------------- */

async function loadProjects() {
  const list = $("#projects-list");
  list.innerHTML = `<div class="empty-state">Loading…</div>`;

  const { data, error } = await client
    .from("projects")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) {
    list.innerHTML = `<div class="empty-state">Could not load projects. ${escapeHtml(
      error.message
    )}</div>`;
    return;
  }

  projects = data || [];
  renderProjects();
}

function renderProjects() {
  const list = $("#projects-list");
  if (!list) return;

  if (!projects.length) {
    list.innerHTML = `<div class="empty-state">No projects yet. Click “New project” to add your first one.</div>`;
    return;
  }

  list.innerHTML = projects
    .map(
      (project) => `
      <div class="project-row" data-id="${escapeHtml(project.id)}">
        <div>
          <div class="row-title">
            ${escapeHtml(project.title)}
            <span class="pill ${
              project.published ? "is-published" : "is-draft"
            }">${project.published ? "Visible" : "Hidden"}</span>
          </div>
          ${
            project.description
              ? `<div class="row-desc">${escapeHtml(project.description)}</div>`
              : ""
          }
          ${
            (project.tags || []).length
              ? `<div class="row-tags">${(project.tags || [])
                  .map(escapeHtml)
                  .join(" · ")}</div>`
              : ""
          }
        </div>
        <div class="row-actions">
          <button class="btn btn-ghost btn-sm" data-action="edit" data-id="${escapeHtml(
            project.id
          )}" type="button">Edit</button>
          <button class="btn btn-ghost btn-sm" data-action="delete" data-id="${escapeHtml(
            project.id
          )}" type="button">Delete</button>
        </div>
      </div>`
    )
    .join("");
}

function bindProjectActions() {
  const list = $("#projects-list");
  const dialog = $("#project-dialog");
  const form = $("#project-form");

  list?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const project = projects.find((p) => p.id === button.dataset.id);

    if (button.dataset.action === "edit" && project) {
      openProjectDialog(project);
    }

    if (button.dataset.action === "delete" && project) {
      const ok = window.confirm(
        `Delete “${project.title}”? This can't be undone.`
      );
      if (!ok) return;

      const { error } = await client
        .from("projects")
        .delete()
        .eq("id", project.id);

      if (error) return toast(error.message, "error");
      toast("Project deleted");
      await loadProjects();
    }
  });

  $("#new-project")?.addEventListener("click", () => openProjectDialog(null));
  $("#close-dialog")?.addEventListener("click", () => dialog.close());
  $("#cancel-dialog")?.addEventListener("click", () => dialog.close());

  function openProjectDialog(project) {
    form.reset();
    $("#project-dialog-title").textContent = project ? "Edit project" : "New project";
    $("#project-form [name=id]").value = project?.id || "";
    $("#p-title").value = project?.title || "";
    $("#p-description").value = project?.description || "";
    $("#p-tags").value = (project?.tags || []).join(", ");
    $("#p-url").value = project?.url || "";
    $("#p-repo").value = project?.repo_url || "";
    $("#p-image").value = project?.image_url || "";
    $("#p-order").value = project?.sort_order ?? 0;
    $("#p-published").checked = project ? Boolean(project.published) : true;
    $("#save-project").disabled = false;

    dialog.showModal();
    setTimeout(() => $("#p-title").focus(), 50);
  }

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const data = new FormData(form);
    const id = String(data.get("id") || "");
    const title = String(data.get("title") || "").trim();

    if (!title) {
      toast("A title is required", "error");
      $("#p-title").focus();
      return;
    }

    const payload = {
      title,
      description: String(data.get("description") || "").trim() || null,
      tags: String(data.get("tags") || "")
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      url: String(data.get("url") || "").trim() || null,
      repo_url: String(data.get("repo_url") || "").trim() || null,
      image_url: String(data.get("image_url") || "").trim() || null,
      sort_order: Number(data.get("sort_order")) || 0,
      published: $("#p-published").checked,
    };

    const saveButton = $("#save-project");
    saveButton.disabled = true;
    saveButton.textContent = "Saving…";

    const { error } = id
      ? await client.from("projects").update(payload).eq("id", id)
      : await client.from("projects").insert(payload);

    saveButton.disabled = false;
    saveButton.textContent = "Save project";

    if (error) {
      toast(error.message, "error");
      return;
    }

    dialog.close();
    toast(id ? "Project updated" : "Project added");
    await loadProjects();
  });
}

/* -------------------------------------------------------------------------- */
/*  Page text                                                                 */
/* -------------------------------------------------------------------------- */

async function loadSettings() {
  const { data, error } = await client.from("site_settings").select("key, value");

  const values = { ...DEFAULT_SETTINGS };
  if (!error && data) {
    for (const row of data) {
      if (row.value != null && row.value !== "") values[row.key] = row.value;
    }
  }

  const form = $("#settings-form");
  Object.keys(DEFAULT_SETTINGS).forEach((key) => {
    const input = form.elements[key];
    if (input) input.value = values[key] || "";
  });

  if (error) {
    $("#settings-note").textContent =
      "Could not load saved text — showing defaults.";
  }
}

function bindSettings() {
  const form = $("#settings-form");
  const note = $("#settings-note");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = $("#save-settings");
    button.disabled = true;
    button.textContent = "Saving…";

    const rows = Object.keys(DEFAULT_SETTINGS).map((key) => ({
      key,
      value: String(form.elements[key]?.value || "").trim(),
    }));

    const { error } = await client
      .from("site_settings")
      .upsert(rows, { onConflict: "key" });

    button.disabled = false;
    button.textContent = "Save changes";

    if (error) {
      note.textContent = "";
      toast(error.message, "error");
      return;
    }

    note.textContent = `Saved ${new Date().toLocaleTimeString()}`;
    toast("Page text updated");
  });
}

/* -------------------------------------------------------------------------- */
/*  Messages                                                                  */
/* -------------------------------------------------------------------------- */

async function loadMessages() {
  const list = $("#messages-list");
  list.innerHTML = `<div class="empty-state">Loading…</div>`;

  const { data, error } = await client
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    list.innerHTML = `<div class="empty-state">Could not load messages. ${escapeHtml(
      error.message
    )}</div>`;
    return;
  }

  const messages = data || [];
  const unread = messages.filter((message) => !message.is_read).length;
  const badge = $("#message-count");
  badge.textContent = String(unread);
  badge.classList.toggle("is-hidden", unread === 0);

  if (!messages.length) {
    list.innerHTML = `<div class="empty-state">No messages yet. When someone uses the contact form, it shows up here.</div>`;
    return;
  }

  list.innerHTML = messages
    .map(
      (message) => `
      <div class="message-row ${message.is_read ? "" : "is-unread"}" data-id="${escapeHtml(
        message.id
      )}">
        <div class="message-head">
          <div class="message-from">
            ${escapeHtml(message.name)}
            &nbsp;·&nbsp;
            <a href="mailto:${escapeHtml(message.email)}">${escapeHtml(
              message.email
            )}</a>
          </div>
          <span class="message-date">${formatDate(message.created_at)}</span>
        </div>
        <div class="message-body">${escapeHtml(message.message)}</div>
        <div class="message-actions">
          <button class="btn btn-ghost btn-sm" data-message="toggle" data-id="${escapeHtml(
            message.id
          )}" type="button">${
            message.is_read ? "Mark unread" : "Mark read"
          }</button>
          <a class="btn btn-ghost btn-sm" href="mailto:${escapeHtml(
            message.email
          )}?subject=${encodeURIComponent("Re: your message")}">Reply</a>
          <button class="btn btn-ghost btn-sm" data-message="delete" data-id="${escapeHtml(
            message.id
          )}" type="button">Delete</button>
        </div>
      </div>`
    )
    .join("");
}

function bindMessageActions() {
  const list = $("#messages-list");

  list?.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-message]");
    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.message;
    const row = button.closest(".message-row");
    const isUnread = row?.classList.contains("is-unread");

    if (action === "toggle") {
      const { error } = await client
        .from("messages")
        .update({ is_read: Boolean(isUnread) })
        .eq("id", id);
      if (error) return toast(error.message, "error");
      await loadMessages();
    }

    if (action === "delete") {
      if (!window.confirm("Delete this message?")) return;
      const { error } = await client.from("messages").delete().eq("id", id);
      if (error) return toast(error.message, "error");
      toast("Message deleted");
      await loadMessages();
    }
  });

  $("#refresh-messages")?.addEventListener("click", loadMessages);
}

/* -------------------------------------------------------------------------- */
/*  Tabs                                                                      */
/* -------------------------------------------------------------------------- */

function bindTabs() {
  const tabs = $$(".tab");

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.toggle("is-active", t === tab));
      $$(".panel").forEach((panel) => {
        panel.classList.toggle(
          "is-active",
          panel.id === `panel-${tab.dataset.tab}`
        );
      });

      if (tab.dataset.tab === "messages") loadMessages();
    });
  });
}

/* -------------------------------------------------------------------------- */
/*  Boot                                                                      */
/* -------------------------------------------------------------------------- */

async function enterDashboard() {
  showView("app");
  if (!dashboardBound) {
    bindTabs();
    bindProjectActions();
    bindSettings();
    bindMessageActions();
    bindSignOut();
    dashboardBound = true;
  }
  await Promise.all([loadProjects(), loadSettings(), loadMessages()]);
}

async function init() {
  if (!isConfigured()) {
    showView("setup");
    return;
  }

  try {
    client = await getSupabase({ persistSession: true });
  } catch (error) {
    console.error(error);
    showView("setup");
    return;
  }

  const { data } = await client.auth.getSession();

  bindLogin();

  if (data.session) {
    await enterDashboard();
  } else {
    showView("login");
  }

  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") showView("login");
  });
}

init();
