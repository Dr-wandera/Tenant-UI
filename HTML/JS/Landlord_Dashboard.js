
(function () {
  var btn = document.getElementById("menuBtn");
  var drawer = document.getElementById("drawer");
  var scrim = document.getElementById("scrim");
  var closeBtn = document.getElementById("closeBtn");

  /* =====================================================
     JWT AUTHENTICATION
     Retrieve the token returned after login
  ===================================================== */

  function getAuthToken() {
    return localStorage.getItem("jwtToken");
  }

  // Make the token helper available to other JavaScript files
  window.getAuthToken = getAuthToken;

  /*
   * Use this helper when making authenticated backend requests.
   * It automatically attaches the JWT token to the request.
   */
  window.authFetch = function (url, options) {
    options = options || {};

    var token = getAuthToken();

    // Stop authenticated requests if no token exists
    if (!token) {
      console.error("Authentication token not found. Please log in.");
      return Promise.reject(
        new Error("Authentication token not found. Please log in.")
      );
    }

    // Preserve existing request options and headers
    var headers = new Headers(options.headers || {});

    // Attach JWT token
    headers.set("Authorization", "Bearer " + token);

    // Send request with authentication
    return fetch(url, {
      ...options,
      headers: headers
    }).then(function (response) {

      // Handle expired or invalid authentication
      if (response.status === 401) {
        console.error("Session expired or token is invalid.");
      }

      return response;
    });
  };

  /* =====================================================
     MENU OPENING AND CLOSING
  ===================================================== */

  function openMenu() {
    drawer.classList.add("open");
    scrim.classList.add("open");
    btn.setAttribute("aria-expanded", "true");
    closeBtn.focus();
  }

  function closeMenu() {
    drawer.classList.remove("open");
    scrim.classList.remove("open");
    btn.setAttribute("aria-expanded", "false");
  }

  btn.addEventListener("click", openMenu);
  closeBtn.addEventListener("click", closeMenu);
  scrim.addEventListener("click", closeMenu);

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });

  /* =====================================================
     PANEL SWITCHING
     dashboard.html#home, #caretaker, #payments, #settings
  ===================================================== */

  var panels = document.querySelectorAll(".panel");
  var links = document.querySelectorAll("#drawer a");

  function show() {
    var current = document.body.dataset.page;

    // "hostel" on hostelpanel.html
    if (panels.length) {
      var name = location.hash.replace("#", "") || "home";
      var found = false;

      panels.forEach(function (p) {
        var on = p.id === name;

        p.classList.toggle("active", on);

        if (on) found = true;
      });

      if (!found) {
        name = "home";

        var homePanel = document.getElementById("home");

        if (homePanel) {
          homePanel.classList.add("active");
        }
      }

      current = name;
    }

    links.forEach(function (a) {
      if (a.dataset.nav === current) {
        a.setAttribute("aria-current", "page");
      } else {
        a.removeAttribute("aria-current");
      }
    });
  }

  window.addEventListener("hashchange", function () {
    show();
    closeMenu();
    window.scrollTo(0, 0);
  });

  links.forEach(function (a) {
    a.addEventListener("click", closeMenu);
  });

  show();

  /* =====================================================
     TOAST HELPER
  ===================================================== */

  var t = document.getElementById("toast");
  var timer;

  window.toast = function (msg) {
    if (!t) {
      console.log(msg);
      return;
    }

    t.textContent = msg;
    t.classList.add("show");

    clearTimeout(timer);

    timer = setTimeout(function () {
      t.classList.remove("show");
    }, 2400);
  };

})();