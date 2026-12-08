import { isAuthenticated, logout } from "./api.js";
import { initThemeToggle } from "./ui.js";

function updateNavbar() {
    const isLoggedIn = isAuthenticated();
    const show = (id, visible) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle("hidden", !visible);
    };
    show("nav-login", !isLoggedIn);
    show("nav-posts", isLoggedIn);
    show("nav-profile", isLoggedIn);
    show("nav-logout", isLoggedIn);
}

updateNavbar();
initThemeToggle();

const navLogoutBtn = document.getElementById("nav-logout");
if (navLogoutBtn) navLogoutBtn.addEventListener("click", logout);
