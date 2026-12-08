import { api, isAuthenticated, setToken } from "./api.js";
import { toast, withLoading } from "./ui.js";

if (isAuthenticated()) {
    window.location.replace("posts.html");
}

const loginForm = document.getElementById("login-form");
const registerForm = document.getElementById("register-form");
const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const tabs = document.querySelector(".tabs");
const authTitle = document.getElementById("auth-title");
const authSubtitle = document.getElementById("auth-subtitle");

if (new URLSearchParams(window.location.search).has("expired")) {
    toast.info("Votre session a expiré. Veuillez vous reconnecter.");
    history.replaceState(null, "", window.location.pathname);
}

function switchTab(mode) {
    const isLogin = mode === "login";
    tabs.dataset.active = mode;
    tabLogin.classList.toggle("active", isLogin);
    tabRegister.classList.toggle("active", !isLogin);
    tabLogin.setAttribute("aria-selected", isLogin);
    tabRegister.setAttribute("aria-selected", !isLogin);
    loginForm.classList.toggle("hidden", !isLogin);
    registerForm.classList.toggle("hidden", isLogin);
    authTitle.textContent = isLogin ? "Bon retour 👋" : "Créer un compte ✨";
    authSubtitle.textContent = isLogin
        ? "Connectez-vous pour publier et gérer vos articles."
        : "Rejoignez la communauté en quelques secondes.";
    (isLogin ? loginForm : registerForm).querySelector("input").focus();
}

tabLogin.addEventListener("click", () => switchTab("login"));
tabRegister.addEventListener("click", () => switchTab("register"));

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    if (!email || !password) return toast.error("Email et mot de passe sont obligatoires.");

    const btn = loginForm.querySelector("button[type=submit]");
    try {
        await withLoading(btn, async () => {
            const data = await api.login(email, password);
            setToken(data.access_token);
        });
        toast.success("Connexion réussie ! Redirection…");
        setTimeout(() => (window.location.href = "posts.html"), 600);
    } catch (error) {
        toast.error(error.message);
    }
});

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const username = document.getElementById("reg-username").value.trim();
    const email = document.getElementById("reg-email").value.trim();
    const age = parseInt(document.getElementById("reg-age").value, 10);
    const password = document.getElementById("reg-password").value;
    if (!username || !email || !age || !password) return toast.error("Tous les champs sont obligatoires.");

    const btn = registerForm.querySelector("button[type=submit]");
    try {
        await withLoading(btn, () => api.register({ username, email, age, password }));
        registerForm.reset();
        switchTab("login");
        document.getElementById("login-email").value = email;
        document.getElementById("login-password").focus();
        toast.success("Compte créé ! Connectez-vous.");
    } catch (error) {
        toast.error(error.message);
    }
});
