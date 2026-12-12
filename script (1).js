var APPOINTMENTS_KEY = "sap_appointments_v2";
var MESSAGES_KEY = "sap_contact_messages_v1";
var SESSION_KEY = "sap_demo_session";

function getData(key, fallback) {
  var saved = localStorage.getItem(key);
  if (saved === null) return fallback;
  try {
    return JSON.parse(saved);
  } catch (error) {
    return fallback;
  }
}

function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getToday() {
  var now = new Date();
  var year = now.getFullYear();
  var month = String(now.getMonth() + 1).padStart(2, "0");
  var day = String(now.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function formatDate(value) {
  if (!value) return "—";
  var date = new Date(value + "T00:00:00");
  return date.toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showMessage(element, text, type) {
  element.textContent = text;
  element.className = "message " + type;
}

function getSession() {
  return getData(SESSION_KEY, null);
}

function logout() {
  localStorage.removeItem(SESSION_KEY);
  location.href = "Log.html";
}


function setupNav() {
  var currentPage = location.pathname.split("/").pop().toLowerCase();
  var links = document.querySelectorAll("nav a");
  for (var i = 0; i < links.length; i++) {
    if (links[i].getAttribute("href").toLowerCase() === currentPage) {
      links[i].classList.add("current");
    }
  }
}

function setupDateMinimum() {
  var inputs = document.querySelectorAll('input[type="date"]');
  for (var i = 0; i < inputs.length; i++) {
    inputs[i].min = getToday();
  }
}

function setupYear() {
  var year = document.getElementById("currentYear");
  if (year) year.textContent = new Date().getFullYear();
}

function setupBookingForm() {
  var form = document.getElementById("appointmentForm");
  if (!form) return;

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var result = document.getElementById("result");
    var session = getSession();
    if (!session || session.role !== "student") {
      showMessage(result, "Please sign in as a student before booking an appointment.", "error");
      return;
    }

    var name = document.getElementById("name").value.trim();
    var email = document.getElementById("email").value.trim().toLowerCase();
    var service = document.getElementById("service").value;
    var date = document.getElementById("date").value;

    if (name.length < 2) {
      showMessage(result, "Enter a name with at least 2 characters.", "error");
      return;
    }
    if (!isValidEmail(email)) {
      showMessage(result, "Enter a valid email address.", "error");
      return;
    }
    if (date === "" || date < getToday()) {
      showMessage(result, "Choose today or a future date.", "error");
      return;
    }

    var appointments = getData(APPOINTMENTS_KEY, []);

    for (var i = 0; i < appointments.length; i++) {
      var a = appointments[i];
      if (a.email === email && a.date === date && a.service === service && a.status !== "Cancelled") {
        showMessage(result, "You already have an active appointment for this service and date.", "error");
        return;
      }
    }

    appointments.push({
      id: Date.now(),
      name: name,
      email: email,
      service: service,
      date: date,
      status: "Pending",
      studentUsername: session.username.toLowerCase()
    });
    saveData(APPOINTMENTS_KEY, appointments);

    form.reset();
    showMessage(result, "Appointment request submitted. Your status is Pending.", "success");
  });
}

function setupContactForm() {
  var form = document.getElementById("contactForm");
  if (!form) return;

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var result = document.getElementById("contactResult");
    var name = document.getElementById("contactName").value.trim();
    var email = document.getElementById("contactEmail").value.trim().toLowerCase();
    var text = document.getElementById("contactMessage").value.trim();

    if (name.length < 2) {
      showMessage(result, "Enter your name.", "error");
      return;
    }
    if (!isValidEmail(email)) {
      showMessage(result, "Enter a valid email address.", "error");
      return;
    }
    if (text.length < 5) {
      showMessage(result, "Message must contain at least 5 characters.", "error");
      return;
    }

    var messages = getData(MESSAGES_KEY, []);
    messages.push({
      name: name,
      email: email,
      message: text,
      sentAt: new Date().toISOString()
    });
    saveData(MESSAGES_KEY, messages);

    form.reset();
    showMessage(result, "Your message has been saved successfully.", "success");
  });
}

function setupHome() {
  var tableBody = document.getElementById("upcomingRows");
  if (!tableBody) return;

  var session = getSession();
  var allAppointments = getData(APPOINTMENTS_KEY, []);

  // Students only see their own appointments. Everyone else sees all.
  var mine = [];
  for (var i = 0; i < allAppointments.length; i++) {
    var a = allAppointments[i];
    var isStudent = session && session.role === "student";
    if (!isStudent || a.studentUsername === session.username.toLowerCase()) {
      if (a.status !== "Cancelled") mine.push(a);
    }
  }
  mine.sort(function (a, b) {
    return a.date.localeCompare(b.date);
  });

  var greeting = document.getElementById("homeGreeting");
  var authActions = document.getElementById("authActions");
  if (session) {
    if (session.role === "admin") {
      greeting.textContent = "Signed in as administrator";
    } else {
      greeting.textContent = "Signed in as " + session.username;
    }
    authActions.innerHTML = '<button type="button" id="homeLogout" class="button">Log Out</button>';
    document.getElementById("homeLogout").addEventListener("click", logout);
  }

  var rows = "";
  var shown = 0;
  for (var j = 0; j < mine.length && shown < 6; j++) {
    var item = mine[j];
    if (item.date >= getToday()) {
      rows += "<tr>" +
        "<td>" + escapeHTML(formatDate(item.date)) + "</td>" +
        "<td>" + escapeHTML(item.service) + "</td>" +
        "<td>" + escapeHTML(item.name) + "</td>" +
        '<td><span class="status ' + item.status + '">' + item.status + "</span></td>" +
        "</tr>";
      shown++;
    }
  }
  tableBody.innerHTML = rows;
  document.getElementById("upcomingEmpty").classList.toggle("hidden", shown > 0);

  var pending = 0;
  var confirmed = 0;
  for (var k = 0; k < mine.length; k++) {
    if (mine[k].status === "Pending") pending++;
    if (mine[k].status === "Confirmed") confirmed++;
  }
  document.getElementById("homeTotal").textContent = mine.length;
  document.getElementById("homePending").textContent = pending;
  document.getElementById("homeConfirmed").textContent = confirmed;
}


function setupLogin() {
  var form = document.getElementById("loginForm");
  if (!form) return;

  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var result = document.getElementById("loginResult");
    var username = document.getElementById("username").value.trim();
    var password = document.getElementById("password").value;
    var role = document.getElementById("loginRole").value;

    var valid;
    if (role === "admin") {
      valid = username === "admin" && password === "admin123";
    } else {
      valid = username.length >= 3 && password.length >= 4;
    }

    if (!valid) {
      showMessage(result, "Wrong login details. Check the demo login hints below.", "error");
      return;
    }

    saveData(SESSION_KEY, { username: username, role: role });
    showMessage(result, "Login successful. Opening your page...", "success");

    setTimeout(function () {
      location.href = role === "admin" ? "admin.html" : "Main.html";
    }, 450);
  });
}


function setupAdmin() {
  var tableBody = document.getElementById("adminAppointmentRows");
  if (!tableBody) return;

  var searchBox = document.getElementById("adminSearch");
  var statusFilter = document.getElementById("adminStatusFilter");
  var toast = document.getElementById("adminToast");

  function showToast(text) {
    toast.textContent = text;
    toast.classList.remove("hidden");
    setTimeout(function () {
      toast.classList.add("hidden");
    }, 2300);
  }

  function showAppointments(appointments) {
    var search = searchBox.value.trim().toLowerCase();
    var status = statusFilter.value;

    var matches = [];
    for (var i = 0; i < appointments.length; i++) {
      var a = appointments[i];
      var text = (a.name + " " + a.email + " " + a.service).toLowerCase();
      if ((status === "All" || a.status === status) && text.indexOf(search) !== -1) {
        matches.push(a);
      }
    }
    matches.sort(function (a, b) {
      return b.id - a.id;
    });

    var rows = "";
    for (var j = 0; j < matches.length; j++) {
      var item = matches[j];
      rows += "<tr>" +
        "<td><strong>" + escapeHTML(item.name) + "</strong></td>" +
        "<td>" + escapeHTML(item.email) + "</td>" +
        "<td>" + escapeHTML(item.service) + "</td>" +
        "<td>" + escapeHTML(formatDate(item.date)) + "</td>" +
        '<td><span class="status ' + item.status + '">' + item.status + "</span></td>" +
        '<td><div class="actions">' +
          '<select class="status-editor" aria-label="Change appointment status" data-status-id="' + item.id + '">' +
            '<option value="">Change status</option>' +
            '<option value="Pending">Pending</option>' +
            '<option value="Confirmed">Confirmed</option>' +
            '<option value="Cancelled">Cancelled</option>' +
          "</select>" +
          '<button class="small-btn" type="button" data-delete-id="' + item.id + '">Delete</button>' +
        "</div></td>" +
        "</tr>";
    }
    tableBody.innerHTML = rows;
    document.getElementById("adminEmpty").classList.toggle("hidden", matches.length > 0);
  }

  function showCounts(appointments) {
    var pending = 0;
    var confirmed = 0;
    var cancelled = 0;
    for (var i = 0; i < appointments.length; i++) {
      if (appointments[i].status === "Pending") pending++;
      if (appointments[i].status === "Confirmed") confirmed++;
      if (appointments[i].status === "Cancelled") cancelled++;
    }
    document.getElementById("adminTotal").textContent = appointments.length;
    document.getElementById("adminPending").textContent = pending;
    document.getElementById("adminConfirmed").textContent = confirmed;
    document.getElementById("adminCancelled").textContent = cancelled;
  }

  function showStudents(appointments) {
    var students = {};   // one entry per email
    var emails = [];
    for (var i = 0; i < appointments.length; i++) {
      var a = appointments[i];
      var key = a.email.toLowerCase();
      if (!students[key]) {
        students[key] = { name: a.name, email: a.email, count: 0, service: "" };
        emails.push(key);
      }
      students[key].count++;
      students[key].service = a.service;
    }

    var rows = "";
    for (var j = 0; j < emails.length; j++) {
      var s = students[emails[j]];
      rows += "<tr>" +
        "<td>" + escapeHTML(s.name) + "</td>" +
        "<td>" + escapeHTML(s.email) + "</td>" +
        "<td>" + s.count + "</td>" +
        "<td>" + escapeHTML(s.service) + "</td>" +
        "</tr>";
    }
    document.getElementById("adminStudentRows").innerHTML = rows;
    document.getElementById("adminStudentEmpty").classList.toggle("hidden", emails.length > 0);
  }

  function showMessages() {
    var messages = getData(MESSAGES_KEY, []);
    var rows = "";
    for (var i = messages.length - 1; i >= 0; i--) {   // newest first
      var m = messages[i];
      rows += "<tr>" +
        "<td>" + escapeHTML(m.name) + "</td>" +
        "<td>" + escapeHTML(m.email) + "</td>" +
        "<td>" + escapeHTML(m.message) + "</td>" +
        "<td>" + new Date(m.sentAt).toLocaleDateString() + "</td>" +
        "</tr>";
    }
    document.getElementById("adminMessageRows").innerHTML = rows;
    document.getElementById("adminMessageEmpty").classList.toggle("hidden", messages.length > 0);
  }

  function showEverything() {
    var appointments = getData(APPOINTMENTS_KEY, []);
    showAppointments(appointments);
    showCounts(appointments);
    showStudents(appointments);
    showMessages();
  }

  tableBody.addEventListener("change", function (event) {
    var id = Number(event.target.dataset.statusId);
    var newStatus = event.target.value;
    if (!id || newStatus === "") return;

    var appointments = getData(APPOINTMENTS_KEY, []);
    for (var i = 0; i < appointments.length; i++) {
      if (appointments[i].id === id) appointments[i].status = newStatus;
    }
    saveData(APPOINTMENTS_KEY, appointments);
    showEverything();
    showToast("Appointment status updated.");
  });

  tableBody.addEventListener("click", function (event) {
    var id = Number(event.target.dataset.deleteId);
    if (!id) return;
    if (!confirm("Delete this appointment record?")) return;

    var appointments = getData(APPOINTMENTS_KEY, []);
    var remaining = [];
    for (var i = 0; i < appointments.length; i++) {
      if (appointments[i].id !== id) remaining.push(appointments[i]);
    }
    saveData(APPOINTMENTS_KEY, remaining);
    showEverything();
    showToast("Appointment deleted.");
  });

  searchBox.addEventListener("input", showEverything);
  statusFilter.addEventListener("change", showEverything);

  var form = document.getElementById("adminBookingForm");
  form.addEventListener("submit", function (event) {
    event.preventDefault();

    var result = document.getElementById("adminFormResult");
    var name = document.getElementById("adminName").value.trim();
    var email = document.getElementById("adminEmail").value.trim().toLowerCase();
    var service = document.getElementById("adminService").value;
    var date = document.getElementById("adminDate").value;

    if (name.length < 2) {
      showMessage(result, "Enter a student name with at least 2 characters.", "error");
      return;
    }
    if (!isValidEmail(email)) {
      showMessage(result, "Enter a valid email address.", "error");
      return;
    }
    if (date === "" || date < getToday()) {
      showMessage(result, "Choose today or a future date.", "error");
      return;
    }

    var appointments = getData(APPOINTMENTS_KEY, []);
    appointments.push({
      id: Date.now(),
      name: name,
      email: email,
      service: service,
      date: date,
      status: "Pending"
    });
    saveData(APPOINTMENTS_KEY, appointments);

    form.reset();
    showEverything();
    showMessage(result, "Appointment added successfully.", "success");
    showToast("New appointment added.");
  });

  document.getElementById("exportCsv").addEventListener("click", function () {
    var appointments = getData(APPOINTMENTS_KEY, []);
    var csv = "Student,Email,Service,Date,Status\r\n";
    for (var i = 0; i < appointments.length; i++) {
      var a = appointments[i];
      var row = [a.name, a.email, a.service, a.date, a.status];
      for (var j = 0; j < row.length; j++) {
        row[j] = '"' + String(row[j]).replace(/"/g, '""') + '"';
      }
      csv += row.join(",") + "\r\n";
    }

    var blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "sap-appointments.csv";
    link.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("logoutBtn").addEventListener("click", logout);

  showEverything();
}

document.addEventListener("DOMContentLoaded", function () {
  setupNav();
  setupDateMinimum();
  setupYear();
  setupBookingForm();
  setupContactForm();
  setupHome();
  setupLogin();
  setupAdmin();
});