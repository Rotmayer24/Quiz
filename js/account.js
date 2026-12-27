function showError(message) {
    const el = document.getElementById("message");
    if (!el) {
        alert(message);
        return;
    }
    el.textContent = message;
    el.style.display = "block";
}

const regForm = document.getElementById("registerForm");
if (regForm) {
    regForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const username = document.getElementById("username").value.trim();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const res = await fetch("/api/auth/sign-up/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ email, password, name: username }),
        });

        if (res.ok) {
            window.location.href = "/";
        } else {
            const data = await res.json().catch(() => ({}));
            showError(data.message || "Ошибка регистрации");
        }
    });
}

const loginForm = document.getElementById("loginForm");
if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const email = document.getElementById("email").value.trim();
        const password = document.getElementById("password").value;

        const res = await fetch("/api/auth/sign-in/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ email, password }),
        });

        if (res.ok) {
            window.location.href = "/";
        } else {
            const data = await res.json().catch(() => ({}));
            showError(data.message || "Wrong email or password");
        }
    });
}

async function refreshAuthUI() {
    const el = document.getElementById("user-name");
    if (!el) return;

    const res = await fetch("/api/auth/get-session", { credentials: "include" });
    const data = await res.json().catch(() => null);
    el.textContent = data && data.user ? data.user.name : "Гость";
}
refreshAuthUI();
