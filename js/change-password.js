const form = document.getElementById("changePasswordForm");
const message = document.getElementById("message");

async function checkSession() {
    try {
        const res = await fetch("/api/auth/get-session", { credentials: "include" });
        const data = await res.json().catch(() => null);

        if (!data?.user) {
            window.location.href = "/html/login.html";
        }
    } catch (error) {
        message.textContent = "Unable to verify your session. Please try again.";
    }
}

form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    const currentPassword = document.getElementById("current-password").value;
    const newPassword = document.getElementById("new-password").value;
    const confirmPassword = document.getElementById("confirm-password").value;
    const submitButton = form.querySelector("button[type='submit']");

    if (newPassword !== confirmPassword) {
        message.textContent = "New passwords do not match.";
        document.getElementById("confirm-password").focus();
        return;
    }

    message.textContent = "";
    submitButton.disabled = true;

    try {
        const res = await fetch("/api/auth/change-password", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify({ currentPassword, newPassword }),
        });
        const data = await res.json().catch(() => null);

        if (!res.ok) {
            throw new Error(data?.message || data?.error?.message || "Unable to change password.");
        }

        form.reset();
        message.textContent = "Password updated successfully.";
    } catch (error) {
        message.textContent = error.message || "Unable to change password. Please try again.";
    } finally {
        submitButton.disabled = false;
    }
});

checkSession();