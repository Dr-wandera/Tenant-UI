// Change this to your real login endpoint
const LOGIN_URL = "http://localhost:8085/api/v1/user/login";

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const toggleBtn = document.getElementById("togglePassword");
const submitBtn = document.getElementById("submitButton");
const message = document.getElementById("formMessage");

function showMessage(text, type) {
    message.textContent = text;
    message.className = "message" + (type ? " " + type : "");
}

// NEW: page the user was on before being sent to login (e.g. the room page).
// Only pages on this same site are allowed, to prevent redirects to other sites.
function getReturnUrl() {
    const url = new URLSearchParams(window.location.search).get("returnUrl");
    if (!url) return null;
    try {
        const u = new URL(url, window.location.origin);
        return u.origin === window.location.origin
            ? u.pathname + u.search + u.hash
            : null;
    } catch {
        return null;
    }
}
const returnUrl = getReturnUrl();

// Decode JWT payload to read the user's role
function decodeToken(token) {
    const parts = token.split(".");

    if (parts.length !== 3) {
        throw new Error("Invalid JWT format");
    }

    const base64 = parts[1]
        .replace(/-/g, "+")
        .replace(/_/g, "/");

    const decoded = atob(base64);
    const bytes = Uint8Array.from(
        decoded,
        character => character.charCodeAt(0)
    );

    return JSON.parse(new TextDecoder().decode(bytes));
}

// Show / hide password
toggleBtn.addEventListener("click", () => {
    const hidden = passwordInput.type === "password";

    passwordInput.type = hidden ? "text" : "password";
    toggleBtn.textContent = hidden ? "Hide" : "Show";
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    if (!email || !password) {
        showMessage("Enter your email and password.", "error");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Logging in...";
    showMessage("", "");

    try {
        const response = await fetch(LOGIN_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email,
                password
            })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            showMessage(
                data.message || "Incorrect email or password.",
                "error"
            );
            return;
        }

        // Your backend returns the JWT as "token"
        const token = data.token;

        if (!token) {
            showMessage(
                "Login response did not contain a token.",
                "error"
            );
            return;
        }

        // Extract the role from the JWT payload
        const claims = decodeToken(token);
        const role = claims.role;

        if (role === "ROLE_USER") {
            localStorage.setItem("token", token);
            showMessage("Login successful. Redirecting...", "success");
            // NEW: go back to the room page if the user came from there,
            // otherwise the dashboard as before
            window.location.href = returnUrl || "/HTML/Html/home.html";

        } else if (role === "ROLE_LANDLORD") {
            localStorage.setItem("token", token);
            sessionStorage.removeItem("pendingBooking"); // NEW: a booking belongs to a tenant, not a landlord
            showMessage("Login successful. Redirecting...", "success");
            setTimeout(() => {
        // Clear the success message before leaving the login page
        message.textContent = "";
        message.className = "message";

        window.location.replace("Landlord_dashboard.html");
    }, 1500);

        } else {
            showMessage(
                "Your account role is not supported.",
                "error"
            );
        }

    } catch (error) {
        console.error("Login error:", error);

        showMessage(
            "Could not complete login. Check your connection and try again.",
            "error"
        );

    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Log in";
    }
});