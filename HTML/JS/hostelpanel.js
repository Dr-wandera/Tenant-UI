
(function () {
  'use strict';

  var API_URL = '/api/hostels'; // change to your real endpoint

  var MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB, the image is sent inside the JSON as text

  var LOCATION_LABELS = {
    TUTTI: 'Tutti',
    NAMALOKO: 'Namaloko',
    PASISI: 'Pasisi',
    MAKUTANO: 'Makutano',
    KIBABII_ZONE: 'Kibabii zone',
    DIPLOMA_AREA: 'Diploma area',
    KIBABII_SEWAGE: 'Kibabii sewage'
  };

  var drawer = document.getElementById('drawer');
  var scrim = document.getElementById('scrim');
  var menuBtn = document.getElementById('menuBtn');
  var dialog = document.getElementById('hostelDialog');
  var form = document.getElementById('hostelForm');
  var formMsg = document.getElementById('formMsg');
  var saveBtn = document.getElementById('saveBtn');
  var list = document.getElementById('hostel-list');

  /* Menu */
  function setMenu(open) {
    drawer.classList.toggle('open', open);
    scrim.classList.toggle('open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  }

  menuBtn.addEventListener('click', function () {
    setMenu(!drawer.classList.contains('open'));
  });

  scrim.addEventListener('click', function () {
    setMenu(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setMenu(false);
  });

  /* Popup */
  function openDialog() {
    form.reset();
    clearErrors();
    dialog.showModal();
    document.getElementById('hostelName').focus();
  }

  function closeDialog() {
    dialog.close();
  }

  document.getElementById('addHostelBtn').addEventListener('click', openDialog);
  document.getElementById('addHostelEmpty').addEventListener('click', openDialog);
  document.getElementById('closeDlg').addEventListener('click', closeDialog);
  document.getElementById('cancelDlg').addEventListener('click', closeDialog);

  dialog.addEventListener('click', function (e) {
    if (e.target === dialog) closeDialog();
  });

  /* Validation */
  function clearErrors() {
    formMsg.hidden = true;

    form.querySelectorAll('.field').forEach(function (f) {
      f.classList.remove('invalid');
      f.querySelector('.err').textContent = '';
    });
  }

  function validate() {
    var ok = true;

    clearErrors();

    form.querySelectorAll('input, textarea, select').forEach(function (el) {
      var msg = '';
      var value = el.value.trim();

      if (el.type === 'file') {
        var file = el.files[0];

        if (!file) {
          msg = 'Choose an image.';
        } else if (file.type.indexOf('image/') !== 0) {
          msg = 'Choose an image file (JPG, PNG or WebP).';
        } else if (file.size > MAX_IMAGE_BYTES) {
          msg = 'Image must be 2 MB or smaller.';
        }
      } else if (!value) {
        msg = el.tagName === 'SELECT'
          ? 'Choose a location.'
          : 'This field is required.';
      } else if (
        el.name === 'totalRooms' &&
        !(Number.isInteger(Number(value)) && Number(value) >= 1)
      ) {
        msg = 'Enter a whole number of 1 or more.';
      }

      if (msg) {
        ok = false;

        var field = el.closest('.field');

        field.classList.add('invalid');
        field.querySelector('.err').textContent = msg;
      }
    });

    return ok;
  }

  /* Read the chosen image as a data URL (text) so it fits the JSON string field */
  function readImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();

      reader.onload = function () {
        resolve(reader.result);
      };

      reader.onerror = function () {
        reject(reader.error);
      };

      reader.readAsDataURL(file);
    });
  }

  /* Build the JSON body */
  function buildPayload() {
    return readImage(form.hostelImage.files[0]).then(function (image) {
      return {
        hostelName: form.hostelName.value.trim(),
        hostelImage: image,
        address: form.address.value.trim(),
        hostelDescription: form.hostelDescription.value.trim(),
        paymentDetails: form.paymentDetails.value.trim(),
        location: form.location.value,
        idNumber: form.idNumber.value.trim()
      };
    });
  }



/* Submit */
form.addEventListener('submit', function (e) {
  e.preventDefault();

  if (!validate()) return;

  var payload;

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';

  // Retrieve the JWT token saved after login
  var token = localStorage.getItem('jwtToken');

  // Ensure the user is authenticated
 if (!token) {
  // No token available: redirect to login
  window.location.replace('/HTML/login.html');
  return;
}

  buildPayload()
    .then(function (data) {
      payload = data;

      return fetch(API_URL, {
        method: 'POST',

        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + token
        },

        credentials: 'same-origin',

        body: JSON.stringify(payload)
      });
    })
    .then(function (response) {

      // Read the actual response returned by the backend
      return response.text().then(function (text) {
        var data;

        try {
          data = text ? JSON.parse(text) : null;
        } catch (error) {
          data = text;
        }

        // Return the backend response and HTTP status
        var result = {
          ok: response.ok,
          status: response.status,
          data: data
        };

        // Log the actual backend response
        console.log('Backend response:', result);

        // Display backend errors when the request fails
        if (!response.ok) {
          var message = '';

          if (data && typeof data === 'object') {
            message =
              data.message ||
              data.error ||
              data.detail ||
              data.title ||
              '';
          } else if (typeof data === 'string') {
            message = data;
          }

          throw new Error(
            message || 'Request failed with status ' + response.status
          );
        }

        // Return the actual backend response
        return result;
      });
    })
    .then(function (result) {

      // Actual response body returned by the backend
      var hostel = result.data;

      console.log('Hostel saved successfully:', hostel);

      // Display the response to other JavaScript code if needed
      window.lastHostelResponse = result;

      // Close the dialog and render the returned hostel
      closeDialog();

      if (hostel && typeof hostel === 'object') {
        addCard(hostel);
      }

      // Return the backend response
      return result;
    })
    .catch(function (error) {
      console.error('Error saving hostel:', error);

      formMsg.textContent =
        error.message ||
        'Could not save the hostel. Check your connection and try again.';

      formMsg.hidden = false;
    })
    .then(function () {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save hostel';
    });
});
   

  /* Render a hostel card (use this for saved and loaded hostels) */
  function addCard(h) {
    var empty = document.getElementById('emptyState');

    if (empty) empty.remove();

    var card = document.createElement('article');
    card.className = 'card';

    if (h.hostelImage) {
      var img = document.createElement('img');

      img.src = h.hostelImage;
      img.alt = '';
      img.loading = 'lazy';

      card.appendChild(img);
    }

    var body = document.createElement('div');
    body.className = 'card-body';

    var title = document.createElement('h2');
    title.textContent = h.hostelName || 'Untitled hostel';

    var sub = document.createElement('p');

    var place = LOCATION_LABELS[h.location] || h.location || '';
    var rooms = h.totalRooms ? h.totalRooms + ' rooms' : '';

    sub.textContent = [place, rooms].filter(Boolean).join(', ');

    body.append(title, sub);
    card.appendChild(body);

    list.appendChild(card);
  }

})();
