async function updateAuthUI() {
    const res = await fetch("/api/auth/get-session", { credentials: "include" });
    const data = await res.json().catch(() => null);
    const profile = document.getElementById("profile-link")

    if (data && data.user) {
        document.getElementById("login-link")?.remove();
        if (profile) {
            profile.textContent = data.user.name;
        }
    }
}

updateAuthUI();
