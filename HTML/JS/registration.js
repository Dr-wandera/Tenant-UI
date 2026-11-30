const REGISTER_URL = "http://localhost:8085/api/v1/user/register";

const form = document.getElementById("registrationForm");
const passwordInput = document.getElementById("password");
const toggleBtn = document.getElementById("togglePassword");
const submitBtn = document.getElementById("submitButton");
const message = document.getElementById("formMessage");

function showMessage(text, type) {
    message.textContent = text;
    message.className = "message" + (type ? " " + type : "");
}

// Show / hide password functionality
toggleBtn.addEventListener("click", () => {
    const hidden = passwordInput.type === "password";
    passwordInput.type = hidden ? "text" : "password";
    toggleBtn.textContent = hidden ? "Hide" : "Show";
});

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!form.checkValidity()) {
        form.reportValidity();
        return;
    }

    const payload = {
        firstName: form.firstName.value.trim(),
        lastName: form.lastName.value.trim(),
        email: form.email.value.trim(),
        phoneNumber: form.phoneNumber.value.trim(),
        idNumber: form.idNumber.value.trim(),
        role: form.role.value,
        password: form.password.value
    };

    submitBtn.disabled = true;
    submitBtn.textContent = "Creating account...";
    showMessage("", "");

    try {
        const response = await fetch(REGISTER_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            showMessage(data.message || "Could not create account. Try again.", "error");
            return;
        }

        showMessage(data.message || "Account created successfully.", "success");
        setTimeout(() => {
            window.location.href = "verify.html";
        }, 2000);
    } catch (error) {
        showMessage("Could not reach the server. Try again.", "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Create account";
    }
});