"use strict";

// ==========================================
// 1. API CONFIGURATION
// ==========================================

// Update this URL to match your actual Spring Boot endpoint.
const CARETAKER_REGISTER_URL = "http://localhost:8085/api/v1/caretaker/add";

document.addEventListener("DOMContentLoaded", () => {

    // ==========================================
    // 2. FORM ELEMENTS
    // ==========================================

    const caretakerForm = document.getElementById("caretakerForm");

    // The dashboard may load on pages without the caretaker form.
    // If the form is absent, this script does nothing.
    if (!caretakerForm) {
        return;
    }

    const caretakerMessage =
        document.getElementById("caretakerFormMessage");

    const registerButton =
        document.getElementById("registerCaretakerButton");

    const resetButton =
        document.getElementById("resetCaretakerForm");

    const passwordInput =
        document.getElementById("caretakerPassword");

    const passwordToggle =
        document.getElementById("toggleCaretakerPassword");


    // ==========================================
    // 3. FORM FIELD CONFIGURATION
    // ==========================================

    const fieldConfiguration = [
        {
            inputId: "caretakerFirstName",
            errorId: "firstNameError"
        },
        {
            inputId: "caretakerLastName",
            errorId: "lastNameError"
        },
        {
            inputId: "caretakerEmail",
            errorId: "caretakerEmailError"
        },
        {
            inputId: "caretakerPhoneNumber",
            errorId: "phoneNumberError"
        },
        {
            inputId: "caretakerIdNumber",
            errorId: "idNumberError"
        },
        {
            inputId: "caretakerPassword",
            errorId: "passwordError"
        }
    ];


    // ==========================================
    // 4. DISPLAY FORM MESSAGES
    // ==========================================

    function showMessage(message, type = "success") {

        if (!caretakerMessage) {
            return;
        }

        caretakerMessage.textContent = message;

        caretakerMessage.className =
            `caretaker-form-message ${type}`;

        caretakerMessage.hidden = false;

        caretakerMessage.scrollIntoView({
            behavior: "smooth",
            block: "nearest"
        });
    }


    function clearMessage() {

        if (!caretakerMessage) {
            return;
        }

        caretakerMessage.textContent = "";
        caretakerMessage.hidden = true;

        caretakerMessage.className = "caretaker-form-message";
    }


    // ==========================================
    // 5. VALIDATION ERROR HANDLING
    // ==========================================

    function clearFieldErrors() {

        fieldConfiguration.forEach(field => {

            const input = document.getElementById(field.inputId);
            const error = document.getElementById(field.errorId);

            if (input) {
                input.classList.remove("invalid");
                input.removeAttribute("aria-invalid");
            }

            if (error) {
                error.textContent = "";
            }

        });
    }


    function showFieldError(inputId, errorId, message) {

        const input = document.getElementById(inputId);
        const error = document.getElementById(errorId);

        if (input) {
            input.classList.add("invalid");
            input.setAttribute("aria-invalid", "true");
        }

        if (error) {
            error.textContent = message;
        }
    }


    function clearSingleFieldError(input) {

        if (!input) {
            return;
        }

        input.classList.remove("invalid");
        input.removeAttribute("aria-invalid");

        const configuration = fieldConfiguration.find(
            field => field.inputId === input.id
        );

        if (configuration) {
            const error = document.getElementById(
                configuration.errorId
            );

            if (error) {
                error.textContent = "";
            }
        }
    }


    // Clear an individual field's error when the user edits it.
    fieldConfiguration.forEach(field => {

        const input = document.getElementById(field.inputId);

        if (input) {
            input.addEventListener("input", () => {
                clearSingleFieldError(input);
                clearMessage();
            });
        }

    });


    // ==========================================
    // 6. PASSWORD VISIBILITY
    // ==========================================

    if (passwordInput && passwordToggle) {

        passwordToggle.addEventListener("click", () => {

            const isPasswordHidden =
                passwordInput.type === "password";

            passwordInput.type = isPasswordHidden
                ? "text"
                : "password";

            passwordToggle.textContent = isPasswordHidden
                ? "Hide"
                : "Show";

            passwordToggle.setAttribute(
                "aria-label",
                isPasswordHidden
                    ? "Hide password"
                    : "Show password"
            );

        });

    }


    function hidePassword() {

        if (passwordInput) {
            passwordInput.type = "password";
        }

        if (passwordToggle) {
            passwordToggle.textContent = "Show";
            passwordToggle.setAttribute(
                "aria-label",
                "Show password"
            );
        }
    }


    // ==========================================
    // 7. CLIENT-SIDE FORM VALIDATION
    // ==========================================

    function validateForm(data) {

        let isValid = true;

        // First name.
        if (data.firstName.length < 2) {

            showFieldError(
                "caretakerFirstName",
                "firstNameError",
                "First name must contain at least 2 characters."
            );

            isValid = false;
        }

        // Last name.
        if (data.lastName.length < 2) {

            showFieldError(
                "caretakerLastName",
                "lastNameError",
                "Last name must contain at least 2 characters."
            );

            isValid = false;
        }

        // Email.
        const emailPattern =
            /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(data.email)) {

            showFieldError(
                "caretakerEmail",
                "caretakerEmailError",
                "Enter a valid email address."
            );

            isValid = false;
        }

        // Phone number.
        // This accepts digits, spaces, +, hyphens and parentheses.
        const phonePattern = /^[+\d\s()-]+$/;
        const phoneDigits = data.phoneNumber.replace(/\D/g, "");

        if (
            !phonePattern.test(data.phoneNumber) ||
            phoneDigits.length < 10 ||
            phoneDigits.length > 15
        ) {

            showFieldError(
                "caretakerPhoneNumber",
                "phoneNumberError",
                "Enter a valid phone number containing 10–15 digits."
            );

            isValid = false;
        }

        // National ID number.
        if (
            data.idNumber.length < 5 ||
            data.idNumber.length > 25
        ) {

            showFieldError(
                "caretakerIdNumber",
                "idNumberError",
                "ID number must contain 5–25 characters."
            );

            isValid = false;
        }

        // Password.
        if (data.password.length < 8) {

            showFieldError(
                "caretakerPassword",
                "passwordError",
                "Password must contain at least 8 characters."
            );

            isValid = false;
        }

        return isValid;
    }


    // ==========================================
    // 8. READ FORM DATA
    // ==========================================

    function getFormData() {

        return {
            firstName: document
                .getElementById("caretakerFirstName")
                .value.trim(),

            lastName: document
                .getElementById("caretakerLastName")
                .value.trim(),

            email: document
                .getElementById("caretakerEmail")
                .value.trim(),

            phoneNumber: document
                .getElementById("caretakerPhoneNumber")
                .value.trim(),

            idNumber: document
                .getElementById("caretakerIdNumber")
                .value.trim(),

            // Do not trim or transform the password.
            password: passwordInput.value
        };
    }


    // ==========================================
    // 9. READ THE BACKEND ERROR RESPONSE
    // ==========================================

    async function readResponse(response) {

        const responseText = await response.text();

        if (!responseText) {
            return {};
        }

        try {
            return JSON.parse(responseText);
        } catch {
            return {
                message: responseText
            };
        }
    }


    function getErrorMessage(responseData) {

        if (typeof responseData === "string") {
            return responseData;
        }

        if (responseData.message) {
            return responseData.message;
        }

        if (responseData.detail) {
            return responseData.detail;
        }

        if (responseData.error) {
            return responseData.error;
        }

        // Support common Spring validation error structures.
        if (Array.isArray(responseData.errors)) {

            return responseData.errors
                .map(error => {
                    if (typeof error === "string") {
                        return error;
                    }

                    return error.defaultMessage ||
                        error.message ||
                        error.field ||
                        "";
                })
                .filter(Boolean)
                .join(" ");
        }

        if (
            responseData.errors &&
            typeof responseData.errors === "object"
        ) {

            return Object.values(responseData.errors)
                .flat()
                .join(" ");
        }

        return "Caretaker registration failed. Please try again.";
    }


    // ==========================================
    // 10. SUBMIT CARETAKER REGISTRATION
    // ==========================================

    caretakerForm.addEventListener("submit", async event => {

        event.preventDefault();

        clearFieldErrors();
        clearMessage();

        // Read the latest token instead of relying on a stale value.
        const accessToken = localStorage.getItem("token");

        if (!accessToken) {

            showMessage(
                "Your session has expired. Please log in again.",
                "error"
            );

            return;
        }

        const caretakerData = getFormData();

        // Validate before sending the request.
        if (!validateForm(caretakerData)) {

            showMessage(
                "Please correct the highlighted fields.",
                "error"
            );

            return;
        }

        // Prevent duplicate submissions.
        if (registerButton) {
            registerButton.disabled = true;
            registerButton.textContent = "Registering...";
        }

        try {

            const response = await fetch(
                CARETAKER_REGISTER_URL,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${accessToken}`,
                        "Accept": "application/json"
                    },

                    body: JSON.stringify(caretakerData)
                }
            );

            const responseData = await readResponse(response);


            // ==========================================
            // HANDLE UNSUCCESSFUL RESPONSES
            // ==========================================

            if (!response.ok) {

                if (response.status === 401) {

                    showMessage(
                        "Your session has expired or your token is invalid. Please log in again.",
                        "error"
                    );

                    return;
                }

                if (response.status === 403) {

                    showMessage(
                        "You are not authorized to register a caretaker. Check your account role and backend permissions.",
                        "error"
                    );

                    return;
                }

                if (response.status === 404) {

                    showMessage(
                        "The registration endpoint was not found. Check the URL configured in caretaker-registration.js.",
                        "error"
                    );

                    return;
                }

                if (response.status === 409) {

                    showMessage(
                        getErrorMessage(responseData) ||
                        "A caretaker with these details may already exist.",
                        "error"
                    );

                    return;
                }

                showMessage(
                    getErrorMessage(responseData),
                    "error"
                );

                return;
            }


            // ==========================================
            // HANDLE SUCCESSFUL REGISTRATION
            // ==========================================

            showMessage(
                responseData.message ||
                "Caretaker registered successfully.",
                "success"
            );

            caretakerForm.reset();

            clearFieldErrors();
            hidePassword();

        // Notify caretaker-management.js that registration succeeded.
            document.dispatchEvent(
             new CustomEvent("caretaker:registered")
          );
            

        } catch (error) {

            console.error(
                "Caretaker registration error:",
                error
            );

            showMessage(
                "Unable to connect to the server. Check your backend URL, network connection and CORS configuration.",
                "error"
            );

        } finally {

            if (registerButton) {
                registerButton.disabled = false;
                registerButton.textContent = "Register Caretaker";
            }

        }

    });


    // ==========================================
    // 11. RESET THE FORM
    // ==========================================

    if (resetButton) {

        resetButton.addEventListener("click", () => {

            // Allow the browser's reset action to complete first.
            window.setTimeout(() => {

                clearFieldErrors();
                clearMessage();
                hidePassword();

            }, 0);

        });

    }

});