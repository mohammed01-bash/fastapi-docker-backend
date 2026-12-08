import { api, isAuthenticated, logout } from "./api.js";
import { el, icons, avatar, toast, withLoading, confirmDialog, editPostDialog } from "./ui.js";

if (!isAuthenticated()) {
    window.location.replace("index.html");
}

const profileInfo = document.getElementById("profile-info");
const editForm = document.getElementById("edit-profile-form");
const saveBtn = document.getElementById("save-profile-btn");
const myPostsList = document.getElementById("my-posts");
const myPostsCount = document.getElementById("my-posts-count");
const deleteAccountBtn = document.getElementById("delete-account-btn");
const fields = {
    username: document.getElementById("edit-username"),
    email: document.getElementById("edit-email"),
    age: document.getElementById("edit-age"),
};

let currentUser = null;
let myPosts = [];

function renderProfile(user) {
    const stat = (value, label) => el("div", { className: "stat" }, [el("strong", { text: value }), el("span", { text: label })]);
    profileInfo.replaceChildren(
        el("div", { className: "profile-hero" }, [
            avatar(user.id, user.username),
            el("div", {}, [
                el("h1", { text: user.username }),
                el("div", { className: "text-muted", text: user.email }),
            ]),
        ]),
        el("div", { className: "profile-stats" }, [
            stat(`#${user.id}`, "Identifiant"),
            stat(user.age ?? "—", "Âge"),
            stat(String(myPosts.length), myPosts.length > 1 ? "Articles" : "Article"),
        ])
    );

    fields.username.value = user.username;
    fields.email.value = user.email;
    fields.age.value = user.age ?? "";
    updateSaveState();
}

function renderMyPosts() {
    myPostsCount.textContent = myPosts.length;
    if (!myPosts.length) {
        myPostsList.replaceChildren(el("div", { className: "empty-state" }, [
            el("div", { className: "emoji", text: "📝" }),
            el("strong", { text: "Aucune publication" }),
            el("a", { text: "Écrire mon premier article →", attrs: { href: "posts.html" } }),
        ]));
        return;
    }
    myPostsList.replaceChildren(...myPosts.map((post) => {
        const row = el("button", { className: "my-post", attrs: { type: "button", title: "Modifier ou supprimer" } }, [
            el("div", { className: "my-post-main" }, [
                el("div", { className: "my-post-title", text: post.title }),
                el("div", { className: "my-post-excerpt", text: post.content }),
            ]),
        ]);
        row.insertAdjacentHTML("beforeend", icons.chevron);
        row.addEventListener("click", () => openPost(post));
        return row;
    }));
}

async function reloadPosts() {
    myPosts = await api.getUserPosts(currentUser.id);
    renderMyPosts();
    renderProfile(currentUser);
}

function openPost(post) {
    editPostDialog(post, {
        onSave: async (title) => {
            await api.updatePost(post.id, { title });
            toast.success("Titre mis à jour.");
            await reloadPosts();
        },
        onDelete: () => confirmDialog({
            title: "Supprimer cette publication ?",
            text: `« ${post.title} » sera définitivement supprimée.`,
            confirmText: "Supprimer",
            onConfirm: async () => {
                await api.deletePost(post.id);
                toast.success("Publication supprimée.");
                await reloadPosts();
            },
        }),
    });
}

async function loadProfile() {
    try {
        currentUser = await api.getMe();
        myPosts = await api.getUserPosts(currentUser.id);
        renderProfile(currentUser);
        renderMyPosts();
    } catch (error) {
        toast.error(error.message);
    }
}

function getFormValues() {
    return {
        username: fields.username.value.trim(),
        email: fields.email.value.trim(),
        age: parseInt(fields.age.value, 10),
    };
}

function updateSaveState() {
    if (!currentUser) return;
    const v = getFormValues();
    saveBtn.disabled = v.username === currentUser.username && v.email === currentUser.email && v.age === currentUser.age;
}
Object.values(fields).forEach((f) => f.addEventListener("input", updateSaveState));

editForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!currentUser) return;
    const values = getFormValues();
    if (Number.isNaN(values.age)) return toast.error("Âge invalide.");

    try {
        currentUser = await withLoading(saveBtn, () => api.updateUser(currentUser.id, values));
        renderProfile(currentUser);
        toast.success("Profil mis à jour.");
    } catch (error) {
        toast.error(error.message);
    }
});

deleteAccountBtn.addEventListener("click", () => {
    if (!currentUser) return;
    confirmDialog({
        title: "Désactiver votre compte ?",
        text: "Vous serez déconnecté immédiatement et ne pourrez plus vous connecter avec ce compte.",
        confirmText: "Désactiver",
        onConfirm: async () => {
            await api.deactivateUser(currentUser.id);
            toast.success("Compte désactivé.");
            setTimeout(logout, 800);
        },
    });
});

loadProfile();
