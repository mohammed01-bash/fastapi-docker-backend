
export const icons = {
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/></svg>',
    chevron: '<svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>',
};

export function el(tag, { className, text, html, attrs } = {}, children = []) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    if (html) node.innerHTML = html;
    if (attrs) Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, v));
    children.forEach((c) => c && node.append(c));
    return node;
}

export function debounce(fn, delay = 350) {
    let t;
    return (...args) => {
        clearTimeout(t);
        t = setTimeout(() => fn(...args), delay);
    };
}

export function avatar(seed, label) {
    const hue = (Number(seed) * 67) % 360;
    const node = el("div", { className: "avatar", text: (label || "?").slice(0, 2).toUpperCase() });
    node.style.background = `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 40) % 360} 70% 50%))`;
    return node;
}

export async function withLoading(btn, fn) {
    btn.classList.add("loading");
    btn.disabled = true;
    try {
        return await fn();
    } finally {
        btn.classList.remove("loading");
        btn.disabled = false;
    }
}

const THEME_KEY = "theme";

export function getTheme() {
    return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function setTheme(theme) {
    document.documentElement.dataset.theme = theme;
    try { localStorage.setItem(THEME_KEY, theme); } catch {  }
}

export function initThemeToggle() {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    btn.addEventListener("click", () => setTheme(getTheme() === "dark" ? "light" : "dark"));
}

let toastRegion = null;

function ensureRegion() {
    if (!toastRegion) {
        toastRegion = el("div", { className: "toast-region", attrs: { "aria-live": "polite", role: "status" } });
        document.body.appendChild(toastRegion);
    }
    return toastRegion;
}

export function toast(message, type = "info", duration = 4000) {
    const symbols = { success: "✓", error: "!", info: "i" };
    const close = el("button", { className: "toast-close", text: "×", attrs: { type: "button", "aria-label": "Fermer" } });
    const progress = el("div", { className: "toast-progress" });
    progress.style.animationDuration = `${duration}ms`;
    const node = el("div", { className: `toast toast-${type}` }, [
        el("div", { className: "toast-icon", text: symbols[type] || "i" }),
        el("div", { className: "toast-msg", text: message }),
        close,
        progress,
    ]);

    const dismiss = () => {
        if (node.classList.contains("leaving")) return;
        node.classList.add("leaving");
        node.addEventListener("animationend", () => node.remove(), { once: true });
    };
    close.addEventListener("click", dismiss);
    progress.addEventListener("animationend", dismiss);
    ensureRegion().appendChild(node);
    return dismiss;
}
toast.success = (m, d) => toast(m, "success", d);
toast.error = (m, d) => toast(m, "error", d ?? 6000);
toast.info = (m, d) => toast(m, "info", d);

export function openModal(opts) {
    return new Promise((resolve) => {
        const previouslyFocused = document.activeElement;
        const titleId = `modal-title-${Date.now()}`;

        const head = el("div", { className: "modal-head" }, [
            opts.icon ? el("div", { className: `modal-icon ${opts.icon}`, html: opts.icon === "danger" ? icons.alert : icons.edit }) : null,
            el("div", {}, [
                el("h2", { className: "modal-title", text: opts.title, attrs: { id: titleId } }),
                opts.text ? el("p", { className: "modal-text", text: opts.text }) : null,
            ]),
        ]);

        const cancelBtn = el("button", { className: "btn btn-secondary", text: opts.cancelText || "Annuler", attrs: { type: "button" } });
        const confirmBtn = el("button", {
            className: `btn ${opts.danger ? "btn-danger" : "btn-primary"}`,
            text: opts.confirmText || "Confirmer",
            attrs: { type: "submit" },
        });

        const foot = el("div", { className: "modal-foot" });
        (opts.extraActions || []).forEach((action) => {
            const b = el("button", { className: `btn ${action.className || "btn-ghost"}`, text: action.label, attrs: { type: "button" } });
            b.addEventListener("click", () => close(action.value ?? action.label));
            foot.appendChild(b);
        });
        if (opts.extraActions?.length) foot.appendChild(el("div", { className: "spacer" }));
        foot.append(cancelBtn, confirmBtn);

        const form = el("form", { className: "modal", attrs: { role: "dialog", "aria-modal": "true", "aria-labelledby": titleId } },
            [head, opts.body || null, foot]);
        const backdrop = el("div", { className: "modal-backdrop" }, [form]);

        let closed = false;
        function close(result) {
            if (closed) return;
            closed = true;
            document.removeEventListener("keydown", onKey);
            backdrop.classList.add("leaving");
            backdrop.addEventListener("animationend", () => backdrop.remove(), { once: true });
            document.body.style.overflow = "";
            previouslyFocused?.focus?.();
            resolve(result);
        }

        function onKey(e) {
            if (e.key === "Escape") close(false);
            if (e.key === "Tab") {
                const f = form.querySelectorAll("button, input, textarea, [tabindex]:not([tabindex='-1'])");
                const first = f[0], last = f[f.length - 1];
                if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
                else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
            }
        }

        cancelBtn.addEventListener("click", () => close(false));
        backdrop.addEventListener("mousedown", (e) => { if (e.target === backdrop) close(false); });
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (!opts.onConfirm) return close(true);
            try {
                await withLoading(confirmBtn, opts.onConfirm);
                close(true);
            } catch (error) {
                toast.error(error.message);
            }
        });

        document.addEventListener("keydown", onKey);
        document.body.style.overflow = "hidden";
        document.body.appendChild(backdrop);
        (form.querySelector("input, textarea") || confirmBtn).focus();
    });
}

export function confirmDialog({ title, text, confirmText = "Confirmer", danger = true, onConfirm }) {
    return openModal({ title, text, confirmText, danger, icon: danger ? "danger" : "info", onConfirm });
}

export function editPostDialog(post, { onSave, onDelete } = {}) {
    const input = el("input", { attrs: { type: "text", id: "edit-post-title", required: "", maxlength: "200" } });
    input.value = post.title;
    const body = el("div", {}, [
        el("div", { className: "form-group" }, [
            el("label", { text: "Titre", attrs: { for: "edit-post-title" } }),
            input,
        ]),
        el("div", { className: "form-group" }, [
            el("label", { html: 'Contenu <span class="hint">(non modifiable)</span>' }),
            el("p", { className: "post-content text-muted", text: post.content }),
        ]),
    ]);

    return openModal({
        title: "Modifier l'article",
        icon: "info",
        body,
        confirmText: "Enregistrer",
        extraActions: onDelete ? [{ label: "Supprimer", className: "btn-danger-soft", value: "delete" }] : [],
        onConfirm: async () => {
            const title = input.value.trim();
            if (!title) throw new Error("Le titre ne peut pas être vide.");
            if (title !== post.title) await onSave(title);
        },
    }).then((result) => {
        if (result === "delete") return onDelete();
        return result;
    });
}
