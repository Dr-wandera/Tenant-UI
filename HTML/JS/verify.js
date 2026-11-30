// Change these to your real endpoints
const VERIFY_URL = "http://localhost:8085/api/v1/user/verify";
const RESEND_URL = "http://localhost:8085/api/v1/user/resend-otp";

const form = document.getElementById("verifyForm");
const otpInput = document.getElementById("otpCode");
const submitBtn = document.getElementById("submitButton");
const message = document.getElementById("formMessage");
const resendBox = document.getElementById("resendBox");
const resendBtn = document.getElementById("resendButton");

// The expired code is kept here and sent to the resend endpoint,
// so the server can identify which user needs a new code.
let expiredOtp = null;

function showMessage(text, type) {
    message.textContent = text;
    message.className = "message" + (type ? " " + type : "");
}

/**
 * Decide whether the verify response means "code expired".
 * Adjust this to match what your API actually returns.
 */
function isExpired(response, data) {
    if (response.status === 410) return true;
    if (data.code === "OTP_EXPIRED") return true;
    const text = String(data.message || data.error || "").toLowerCase();
    return text.includes("expired");
}

function showResend() {
    resendBox.hidden = false;
}

function hideResend() {
    resendBox.hidden = true;
}

// Allow digits only. If your codes contain letters, remove this listener
// and the inputmode="numeric" attribute in verify.html.
otpInput.addEventListener("input", () => {
    otpInput.value = otpInput.value.replace(/\D/g, "");
});

// ---------- Verify ----------
form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const otpCode = otpInput.value.trim();

    if (!otpCode) {
        showMessage("Enter the verification code.", "error");
        return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Verifying...";
    showMessage("", "");

    try {
        const response = await fetch(VERIFY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ otpCode })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            if (isExpired(response, data)) {
                expiredOtp = otpCode;
                showMessage("", "");
                showResend();
            } else {
                hideResend();
                showMessage(data.message || "Invalid code.", "error");
            }
            return;
        }

        hideResend();
        showMessage("Account verified. Redirecting to login...", "success");
        setTimeout(() => {
            window.location.href = "login.html";
        }, 1500);
    } catch (error) {
        showMessage("Could not reach the server. Try again.", "error");
    } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Verify account";
    }
});

// ---------- Request a new code ----------
resendBtn.addEventListener("click", async () => {
    if (!expiredOtp) return;

    resendBtn.disabled = true;
    resendBtn.textContent = "Sending...";
    showMessage("", "");

    try {
        const response = await fetch(RESEND_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            // the expired code identifies the user
            body: JSON.stringify({ otpCode: expiredOtp })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            showMessage(data.message || "Could not send a new code. Try again.", "error");
            return;
        }

        expiredOtp = null;
        hideResend();
        otpInput.value = "";
        otpInput.focus();
        showMessage("A new code has been sent. Enter it above.", "success");
    } catch (error) {
        showMessage("Could not reach the server. Try again.", "error");
    } finally {
        resendBtn.disabled = false;
        resendBtn.textContent = "Request a new code";
    }
});