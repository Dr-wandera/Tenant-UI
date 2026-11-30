"use strict";

// Set these to match your actual Spring Boot controller mappings.
const CARETAKERS_LIST_URL = "/api/v1/caretaker/all";

document.addEventListener("DOMContentLoaded", () => {

    const listPanel = document.getElementById("caretakerListPanel");
    const registrationPanel = document.getElementById("caretakerRegistrationPanel");

    const showFormButton = document.getElementById("showCaretakerFormButton");
    const hideFormButton = document.getElementById("hideCaretakerFormButton");

    const searchInput = document.getElementById("caretakerSearch");
    const tableBody = document.getElementById("caretakersTableBody");
    const listMessage = document.getElementById("caretakerListMessage");

    if (
        !listPanel ||
        !registrationPanel ||
        !showFormButton ||
        !hideFormButton ||
        !searchInput ||
        !tableBody
    ) {
        return;
    }

    let allCaretakers = [];

    // Read whichever token key your login page uses.
    function getAccessToken() {
        return localStorage.getItem("token") ||
               localStorage.getItem("jwtToken");
    }

    function showListMessage(message) {
        if (listMessage) {
            listMessage.textContent = message;
        }
    }

    // Use textContent for values from the server to avoid inserting HTML.
    function addCell(row, value) {
        const cell = document.createElement("td");
        cell.textContent = value ?? "—";
        row.appendChild(cell);
    }

    function showRegistrationForm() {
        listPanel.hidden = true;
        registrationPanel.hidden = false;
        showFormButton.hidden = true;
    }

    function showCaretakerList() {
        registrationPanel.hidden = true;
        listPanel.hidden = false;
        showFormButton.hidden = false;
    }

    showFormButton.addEventListener("click", showRegistrationForm);
    hideFormButton.addEventListener("click", showCaretakerList);

    function renderCaretakers(caretakers) {
        tableBody.replaceChildren();

        if (!caretakers.length) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");

            cell.colSpan = 4;
            cell.textContent = "No caretakers found.";

            row.appendChild(cell);
            tableBody.appendChild(row);
            return;
        }

        caretakers.forEach(caretaker => {
            const row = document.createElement("tr");

            addCell(
                row,
                [caretaker.firstName, caretaker.lastName]
                    .filter(Boolean)
                    .join(" ") || "—"
            );

            addCell(row, caretaker.email);
            addCell(row, caretaker.phoneNumber);
            addCell(row, caretaker.idNumber);

            tableBody.appendChild(row);
        });
    }

    function filterCaretakers() {
        const searchValue = searchInput.value.trim().toLowerCase();

        const filteredCaretakers = allCaretakers.filter(caretaker =>
            String(caretaker.idNumber ?? "")
                .toLowerCase()
                .includes(searchValue)
        );

        renderCaretakers(filteredCaretakers);

        if (searchValue && filteredCaretakers.length === 0) {
            showListMessage("No caretaker matches that ID number.");
        } else {
            showListMessage(
                `${filteredCaretakers.length} caretaker(s) found.`
            );
        }
    }

    searchInput.addEventListener("input", filterCaretakers);

    async function loadCaretakers() {
        const token = getAccessToken();

        if (!token) {
            tableBody.replaceChildren();
            showListMessage("Your session has expired. Please log in again.");
            return;
        }

        tableBody.replaceChildren();

        const loadingRow = document.createElement("tr");
        const loadingCell = document.createElement("td");
        loadingCell.colSpan = 4;
        loadingCell.textContent = "Loading caretakers...";
        loadingRow.appendChild(loadingCell);
        tableBody.appendChild(loadingRow);

        try {
            const response = await fetch(CARETAKERS_LIST_URL, {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`,
                    "Accept": "application/json"
                }
            });

            if (response.status === 401) {
                tableBody.replaceChildren();
                showListMessage("Your session has expired. Please log in again.");
                return;
            }

            if (response.status === 403) {
                tableBody.replaceChildren();
                showListMessage("You are not authorized to view caretakers.");
                return;
            }

            if (!response.ok) {
                throw new Error(`Server returned HTTP ${response.status}`);
            }

            const responseData = await response.json();

            // Supports a direct JSON array or common wrapper objects.
            const caretakers = Array.isArray(responseData)
                ? responseData
                : responseData.caretakers ??
                  responseData.data ??
                  responseData.content;

            if (!Array.isArray(caretakers)) {
                throw new Error(
                    "Unexpected response format. The API should return a caretaker array."
                );
            }

            allCaretakers = caretakers;
            filterCaretakers();

        } catch (error) {
            console.error("Failed to load caretakers:", error);
            tableBody.replaceChildren();
            showListMessage(
                "Could not load caretakers. Check the API URL and backend connection."
            );
        }
    }

    // Refresh the list when the Caretakers section is opened.
    document.querySelectorAll('[data-section="caretakers"]').forEach(item => {
        item.addEventListener("click", () => {
            loadCaretakers();
        });
    });

    // The registration script dispatches this event after successful registration.
    document.addEventListener("caretaker:registered", () => {
        searchInput.value = "";
        showCaretakerList();
        loadCaretakers();
    });

    // Also load if the Caretakers section is already active.
    if (document.getElementById("caretakers").classList.contains("active")) {
        loadCaretakers();
    }
});