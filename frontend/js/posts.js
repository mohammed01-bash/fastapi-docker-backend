import { api, isAuthenticated } from "./api.js";
import { el, icons, avatar, debounce, toast, withLoading, confirmDialog, editPostDialog } from "./ui.js";

const PAGE_SIZE = 10;

const createSection = document.getElementById("create-post-section");
const createForm = document.getElementById("create-post-form");
const contentInput = document.getElementById("post-content");
const charCount = document.getElementById("char-count");
const searchForm = document.getElementById("search-form");
const searchInput = document.getElementById("search-input");
const searchSpinner = document.getElementById("search-spinner");
const resetSearchBtn = document.getElementById("reset-search");
const postsList = document.getElementById("posts-list");
const pagination = document.getElementById("pagination");
const prevBtn = document.getElementById("prev-page");
const nextBtn = document.getElementById("next-page");
const pageInfo = document.getElementById("page-info");

let currentUser = null;
const state = { search: "", page: 0 };
let requestId = 0;

async function initAuthUI() {
    if (!isAuthenticated()) return;
    try {
        currentUser = await api.getMe();
        createSection.classList.remove("hidden");
    } catch {
    }
}

function renderSkeletons(count = 3) {
    postsList.replaceChildren(...Array.from({ length: count }, () =>
        el("div", { className: "card skeleton-card", attrs: { "aria-hidden": "true" } }, [
            el("div", { className: "skeleton-row" }, [
                el("div", { className: "skeleton circle" }),
                el("div", { className: "skeleton line", attrs: { style: "width:30%" } }),
            ]),
            el("div", { className: "skeleton title" }),
            el("div", { className: "skeleton line" }),
            el("div", { className: "skeleton line", attrs: { style: "width:75%" } }),
        ])
    ));
}

function renderEmpty() {
    const searching = Boolean(state.search);
    postsList.replaceChildren(el("div", { className: "card empty-state" }, [
        el("div", { className: "emoji", text: searching ? "🔍" : "📝" }),
        el("strong", { text: searching ? "Aucun résultat" : "Aucune publication" }),
        el("span", { text: searching ? `Rien ne correspond à « ${state.search} ».` : "Soyez le premier à publier !" }),
    ]));
}

function formatDate(value) {
    if (!value) return "";
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function iconButton(icon, label, onClick, extraClass = "") {
    const b = el("button", { className: `icon-btn ${extraClass}`, html: icon, attrs: { type: "button", "aria-label": label, title: label } });
    b.addEventListener("click", onClick);
    return b;
}

function renderPost(post, index) {
    const isMine = currentUser && post.author_id === currentUser.id;
    const authorName = isMine ? currentUser.username : (post.owner?.username || post.author?.username || `Auteur #${post.author_id}`);
    const date = formatDate(post.created_at);

    const author = el("div", { className: "post-author", text: authorName });
    if (isMine) author.append(el("span", { className: "badge", text: "Vous" }));

    const header = el("div", { className: "post-card-header" }, [
        avatar(post.author_id, authorName.replace(/^Auteur #/, "#")),
        el("div", { className: "post-meta" }, [
            author,
            el("div", { className: "post-sub", text: [date, `Publication #${post.id}`].filter(Boolean).join(" · ") }),
        ]),
    ]);

    if (isMine) {
        header.append(el("div", { className: "post-actions" }, [
            iconButton(icons.edit, "Modifier", () => handleEditPost(post)),
            iconButton(icons.trash, "Supprimer", () => handleDeletePost(post), "danger"),
        ]));
    }

    const card = el("article", { className: "card post-card" }, [
        header,
        el("h3", { className: "post-title", text: post.title }),
        el("p", { className: "post-content", text: post.content }),
    ]);
    card.style.animationDelay = `${Math.min(index, 8) * 40}ms`;
    return card;
}

async function loadPosts({ silent = false } = {}) {
    const id = ++requestId;
    if (!silent) renderSkeletons();
    searchSpinner.classList.toggle("hidden", !state.search);
    try {
        const posts = await api.getPosts(state.search, PAGE_SIZE + 1, state.page * PAGE_SIZE);
        if (id !== requestId) return;

        if (posts.length === 0 && state.page > 0) {
            state.page -= 1;
            return loadPosts({ silent });
        }

        const hasNext = posts.length > PAGE_SIZE;
        const visible = posts.slice(0, PAGE_SIZE);
        if (!visible.length) renderEmpty();
        else postsList.replaceChildren(...visible.map(renderPost));

        pagination.classList.toggle("hidden", state.page === 0 && !hasNext);
        prevBtn.disabled = state.page === 0;
        nextBtn.disabled = !hasNext;
        pageInfo.textContent = `Page ${state.page + 1}`;
    } catch (error) {
        if (id !== requestId) return;
        postsList.replaceChildren();
        renderEmpty();
        toast.error(error.message);
    } finally {
        if (id === requestId) searchSpinner.classList.add("hidden");
    }
}

function goToPage(page) {
    state.page = page;
    loadPosts().then(() => window.scrollTo({ top: searchForm.offsetTop - 80, behavior: "smooth" }));
}

contentInput.addEventListener("input", () => {
    const n = contentInput.value.length;
    charCount.textContent = `${n} caractère${n > 1 ? "s" : ""}`;
});

createForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const title = document.getElementById("post-title").value.trim();
    const content = contentInput.value.trim();
    if (!title || !content) return toast.error("Le titre et le contenu sont obligatoires.");

    try {
        await withLoading(createForm.querySelector("button[type=submit]"), () => api.createPost({ title, content }));
        createForm.reset();
        charCount.textContent = "0 caractère";
        toast.success("Publication ajoutée !");
        state.page = 0;
        await loadPosts({ silent: true });
    } catch (error) {
        toast.error(error.message);
    }
});

function handleEditPost(post) {
    editPostDialog(post, {
        onSave: async (title) => {
            await api.updatePost(post.id, { title });
            toast.success("Titre mis à jour.");
            await loadPosts({ silent: true });
        },
        onDelete: () => handleDeletePost(post),
    });
}

function handleDeletePost(post) {
    return confirmDialog({
        title: "Supprimer cette publication ?",
        text: `« ${post.title} » sera définitivement supprimée. Cette action est irréversible.`,
        confirmText: "Supprimer",
        onConfirm: async () => {
            await api.deletePost(post.id);
            toast.success("Publication supprimée.");
            await loadPosts({ silent: true });
        },
    });
}

const runSearch = debounce(() => {
    const value = searchInput.value.trim();
    if (value === state.search) return;
    state.search = value;
    state.page = 0;
    loadPosts();
}, 350);

searchInput.addEventListener("input", () => {
    resetSearchBtn.classList.toggle("hidden", !searchInput.value);
    runSearch();
});

searchForm.addEventListener("submit", (e) => e.preventDefault());

resetSearchBtn.addEventListener("click", () => {
    searchInput.value = "";
    resetSearchBtn.classList.add("hidden");
    searchInput.focus();
    runSearch();
});

prevBtn.addEventListener("click", () => state.page > 0 && goToPage(state.page - 1));
nextBtn.addEventListener("click", () => goToPage(state.page + 1));

(async () => {
    renderSkeletons();
    await initAuthUI();
    await loadPosts({ silent: true });
})();
