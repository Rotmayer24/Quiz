async function loadProfile() {
    const res = await fetch("/api/auth/get-session", { credentials: "include" });
    const data = await res.json().catch(() => null);

    if (!data || !data.user) {
        window.location.href = "/html/login.html";
        return;
    }

    document.getElementById("user-name").textContent = `Name: ${data.user.name}`;
    document.getElementById("user-email").textContent = `Email: ${data.user.email}`;
    document.getElementById("user-role").textContent = `Role: ${data.user.role || "user"}`;
}

async function logout(event) {
    event.preventDefault();

    try {
        const res = await fetch("/api/auth/sign-out", {
            method: "POST",
            credentials: "include",
        });

        if (!res.ok) {
            throw new Error(`Sign-out failed with status ${res.status}`);
        }

        window.location.href = "/";
    } catch (error) {
        console.error("Unable to sign out:", error);
    }
}

document.getElementById("logout")?.addEventListener("click", logout);

loadProfile();

