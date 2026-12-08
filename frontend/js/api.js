const DEV_PORTS = ["5500", "5173", "3000"];
const API_BASE_URL = DEV_PORTS.includes(window.location.port)
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : window.location.origin;

const TOKEN_KEY = "access_token";

export function getToken() {
    return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
    localStorage.setItem(TOKEN_KEY, token);
}

export function removeToken() {
    localStorage.removeItem(TOKEN_KEY);
}

function decodeTokenPayload(token) {
    try {
        const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        return JSON.parse(atob(base64));
    } catch {
        return null;
    }
}

export function isAuthenticated() {
    const token = getToken();
    if (!token) return false;

    const payload = decodeTokenPayload(token);
    if (!payload || (payload.exp && payload.exp * 1000 <= Date.now())) {
        removeToken();
        return false;
    }
    return true;
}

export function logout() {
    removeToken();
    window.location.href = "index.html";
}

function parseErrorMessage(data, status) {
    if (!data || !data.detail) {
        return `Erreur serveur (${status})`;
    }
    if (typeof data.detail === "string") {
        return data.detail;
    }
    if (Array.isArray(data.detail)) {
        return data.detail
            .map((err) => {
                const field = err.loc ? err.loc[err.loc.length - 1] : "champ";
                return `${field} : ${err.msg}`;
            })
            .join(" | ");
    }
    return `Erreur (${status})`;
}

export async function apiRequest(endpoint, options = {}) {
    const {
        method = "GET",
        body = null,
        isFormUrlEncoded = false,
        authRequired = false,
        redirectOn401 = true,
    } = options;

    const headers = {};

    if (authRequired && !isAuthenticated()) {
        window.location.href = "index.html?expired=1";
        throw new Error("Authentification requise.");
    }

    const token = getToken();
    if (token) {
        headers["Authorization"] = `Bearer ${token}`;
    }

    let requestBody = null;
    if (body) {
        if (isFormUrlEncoded) {
            headers["Content-Type"] = "application/x-www-form-urlencoded";
            requestBody = new URLSearchParams(body).toString();
        } else {
            headers["Content-Type"] = "application/json";
            requestBody = JSON.stringify(body);
        }
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
        method,
        headers,
        body: requestBody,
    });

    if (response.status === 401 && redirectOn401) {
        removeToken();
        window.location.href = "index.html?expired=1";
        throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    if (response.status === 204) {
        return null;
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(parseErrorMessage(data, response.status));
    }

    return data;
}

export const api = {
    register: (userData) =>
        apiRequest("/users", { method: "POST", body: userData }),

    login: (email, password) =>
        apiRequest("/login", {
            method: "POST",
            body: { username: email, password },
            isFormUrlEncoded: true,
            redirectOn401: false,
        }),

    getMe: () =>
        apiRequest("/users/me", { authRequired: true }),

    updateUser: (id, userData) =>
        apiRequest(`/users/${id}`, { method: "PUT", body: userData, authRequired: true }),

    deactivateUser: (id) =>
        apiRequest(`/users/${id}/deactivate`, { method: "PATCH", authRequired: true }),

    getPosts: (search = "", limit = 20, skip = 0) => {
        const params = new URLSearchParams({ search, limit, skip });
        return apiRequest(`/posts?${params.toString()}`);
    },

    getUserPosts: (userId) =>
        apiRequest(`/users/${userId}/posts`),

    createPost: (postData) =>
        apiRequest("/posts", { method: "POST", body: postData, authRequired: true }),

    updatePost: (id, postData) =>
        apiRequest(`/posts/${id}`, { method: "PATCH", body: postData, authRequired: true }),

    deletePost: (id) =>
        apiRequest(`/posts/${id}`, { method: "DELETE", authRequired: true }),
};
