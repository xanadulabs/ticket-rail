(function () {
  "use strict";

  var STORAGE_KEY = "ticket-rail";
  var COLUMNS = ["making", "ready", "out"];
  var MAKING_WAIT_MINUTES = 20;
  var MAKING_WAIT_MS = MAKING_WAIT_MINUTES * 60 * 1000;
  var AGE_REFRESH_MS = 60 * 1000;

  var tickets = [];

  var form = document.getElementById("ticket-form");
  var nameInput = document.getElementById("order-name");
  var itemsInput = document.getElementById("order-items");
  var notesInput = document.getElementById("order-notes");
  var formError = document.getElementById("form-error");
  var boardMessage = document.getElementById("board-message");
  var exportBtn = document.getElementById("export-btn");
  var importBtn = document.getElementById("import-btn");
  var importInput = document.getElementById("import-file");
  var clearOutBtn = document.getElementById("clear-out-btn");

  function now() {
    return Date.now();
  }

  function newId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    return "t-" + now() + "-" + Math.random().toString(16).slice(2);
  }

  function showFormError(message) {
    formError.textContent = message;
    formError.hidden = !message;
  }

  function showBoardMessage(message) {
    boardMessage.textContent = message;
    boardMessage.hidden = !message;
  }

  function isColumn(value) {
    return COLUMNS.indexOf(value) !== -1;
  }

  function isType(value) {
    return value === "pickup" || value === "delivery";
  }

  function normalizeTicket(raw) {
    if (!raw || typeof raw !== "object") {
      return null;
    }

    var name = typeof raw.name === "string" ? raw.name.trim() : "";
    var items = typeof raw.items === "string" ? raw.items.trim() : "";
    var notes = typeof raw.notes === "string" ? raw.notes : "";
    var createdAt = Number(raw.createdAt);
    var makingEnteredAt = Number(raw.makingEnteredAt);

    if (!name || !items || !isType(raw.type) || !isColumn(raw.column)) {
      return null;
    }
    if (!isFinite(createdAt) || createdAt <= 0) {
      return null;
    }

    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : newId(),
      name: name,
      type: raw.type,
      items: items,
      notes: notes,
      column: raw.column,
      createdAt: createdAt,
      makingEnteredAt: isFinite(makingEnteredAt) && makingEnteredAt > 0 ? makingEnteredAt : createdAt
    };
  }

  function parseBoard(data) {
    var list = Array.isArray(data) ? data : data && Array.isArray(data.tickets) ? data.tickets : null;
    if (!list) {
      return null;
    }

    var parsed = [];
    for (var i = 0; i < list.length; i += 1) {
      var ticket = normalizeTicket(list[i]);
      if (!ticket) {
        return null;
      }
      parsed.push(ticket);
    }
    return parsed;
  }

  function loadBoard() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      var parsed = parseBoard(JSON.parse(raw));
      return parsed || [];
    } catch (err) {
      return [];
    }
  }

  function saveBoard() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ tickets: tickets }));
  }

  function ticketsIn(column) {
    return tickets
      .filter(function (ticket) {
        return ticket.column === column;
      })
      .sort(function (a, b) {
        return a.createdAt - b.createdAt;
      });
  }

  function formatClock(timestamp) {
    return new Date(timestamp).toLocaleString([], {
      hour: "numeric",
      minute: "2-digit"
    });
  }

  function formatAge(timestamp) {
    var minutes = Math.max(0, Math.floor((now() - timestamp) / 60000));
    if (minutes < 1) {
      return "just now";
    }
    if (minutes < 60) {
      return minutes + " min";
    }
    var hours = Math.floor(minutes / 60);
    var rest = minutes % 60;
    if (rest === 0) {
      return hours + " hr";
    }
    return hours + " hr " + rest + " min";
  }

  function isWaitingTooLong(ticket) {
    return ticket.column === "making" && now() - ticket.makingEnteredAt > MAKING_WAIT_MS;
  }

  function findTicket(id) {
    for (var i = 0; i < tickets.length; i += 1) {
      if (tickets[i].id === id) {
        return tickets[i];
      }
    }
    return null;
  }

  function moveTicket(id, direction) {
    var ticket = findTicket(id);
    if (!ticket) {
      return;
    }

    var index = COLUMNS.indexOf(ticket.column);
    var nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= COLUMNS.length) {
      return;
    }

    ticket.column = COLUMNS[nextIndex];
    if (ticket.column === "making") {
      ticket.makingEnteredAt = now();
    }
    saveBoard();
    render();
  }

  function removeTicket(id) {
    tickets = tickets.filter(function (ticket) {
      return ticket.id !== id;
    });
    saveBoard();
    render();
  }

  function makeButton(label, className, onClick) {
    var button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    if (className) {
      button.className = className;
    }
    button.addEventListener("click", onClick);
    return button;
  }

  function renderTicket(ticket) {
    var card = document.createElement("article");
    card.className = "ticket" + (isWaitingTooLong(ticket) ? " late" : "");
    card.dataset.id = ticket.id;

    var top = document.createElement("div");
    top.className = "ticket-top";

    var name = document.createElement("h3");
    name.className = "ticket-name";
    name.textContent = ticket.name;

    var type = document.createElement("span");
    type.className = "ticket-type";
    type.textContent = ticket.type === "delivery" ? "Delivery" : "Pickup";

    top.appendChild(name);
    top.appendChild(type);
    card.appendChild(top);

    var items = document.createElement("p");
    items.className = "ticket-items";
    items.textContent = ticket.items;
    card.appendChild(items);

    if (ticket.notes.trim()) {
      var notes = document.createElement("p");
      notes.className = "ticket-notes";
      notes.textContent = ticket.notes;
      card.appendChild(notes);
    }

    var meta = document.createElement("p");
    meta.className = "ticket-meta";
    meta.textContent = "Created " + formatClock(ticket.createdAt) + " · On board " + formatAge(ticket.createdAt);
    card.appendChild(meta);

    if (isWaitingTooLong(ticket)) {
      var late = document.createElement("p");
      late.className = "late-flag";
      late.textContent = "Waiting too long";
      card.appendChild(late);
    }

    var actions = document.createElement("div");
    actions.className = "ticket-actions";

    if (ticket.column !== "making") {
      actions.appendChild(makeButton("Back", "", function () {
        moveTicket(ticket.id, -1);
      }));
    }
    if (ticket.column !== "out") {
      actions.appendChild(makeButton("Next", "", function () {
        moveTicket(ticket.id, 1);
      }));
    }
    if (ticket.column === "out") {
      actions.appendChild(makeButton("Remove", "remove", function () {
        removeTicket(ticket.id);
      }));
    }

    card.appendChild(actions);
    return card;
  }

  function render() {
    COLUMNS.forEach(function (column) {
      var list = document.getElementById("list-" + column);
      var count = document.getElementById("count-" + column);
      var columnTickets = ticketsIn(column);

      list.textContent = "";
      count.textContent = String(columnTickets.length);

      if (columnTickets.length === 0) {
        var empty = document.createElement("p");
        empty.className = "empty";
        empty.textContent = "No tickets";
        list.appendChild(empty);
        return;
      }

      columnTickets.forEach(function (ticket) {
        list.appendChild(renderTicket(ticket));
      });
    });
  }

  function selectedType() {
    var checked = form.querySelector('input[name="orderType"]:checked');
    return checked ? checked.value : "";
  }

  function addTicket(event) {
    event.preventDefault();
    showFormError("");
    showBoardMessage("");

    var name = nameInput.value.trim();
    var items = itemsInput.value.trim();
    var notes = notesInput.value.trim();
    var type = selectedType();

    if (!name) {
      showFormError("Enter an order name or number.");
      nameInput.focus();
      return;
    }
    if (!items) {
      showFormError("Enter the items for this order.");
      itemsInput.focus();
      return;
    }
    if (!isType(type)) {
      showFormError("Choose Pickup or Delivery.");
      return;
    }

    var createdAt = now();
    tickets.push({
      id: newId(),
      name: name,
      type: type,
      items: items,
      notes: notes,
      column: "making",
      createdAt: createdAt,
      makingEnteredAt: createdAt
    });

    saveBoard();
    form.reset();
    form.querySelector('input[name="orderType"][value="pickup"]').checked = true;
    render();
    nameInput.focus();
  }

  function exportBoard() {
    showBoardMessage("");
    var blob = new Blob([JSON.stringify({ tickets: tickets }, null, 2)], {
      type: "application/json"
    });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "ticket-rail.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  function importBoard(file) {
    showBoardMessage("");
    if (!file) {
      return;
    }

    var reader = new FileReader();
    reader.onload = function () {
      var parsed;
      try {
        parsed = parseBoard(JSON.parse(String(reader.result)));
      } catch (err) {
        parsed = null;
      }

      if (!parsed) {
        showBoardMessage("That file is not a valid Ticket Rail board. The current board was left unchanged.");
        importInput.value = "";
        return;
      }

      if (!window.confirm("Replace the current board with the imported tickets?")) {
        importInput.value = "";
        return;
      }

      tickets = parsed;
      saveBoard();
      render();
      importInput.value = "";
    };
    reader.onerror = function () {
      showBoardMessage("The file could not be read. The current board was left unchanged.");
      importInput.value = "";
    };
    reader.readAsText(file);
  }

  function clearAllOut() {
    var outCount = ticketsIn("out").length;
    if (outCount === 0) {
      return;
    }
    if (!window.confirm("Clear all tickets in Out? This cannot be undone.")) {
      return;
    }
    tickets = tickets.filter(function (ticket) {
      return ticket.column !== "out";
    });
    saveBoard();
    render();
  }

  form.addEventListener("submit", addTicket);
  exportBtn.addEventListener("click", exportBoard);
  importBtn.addEventListener("click", function () {
    importInput.click();
  });
  importInput.addEventListener("change", function () {
    importBoard(importInput.files && importInput.files[0]);
  });
  clearOutBtn.addEventListener("click", clearAllOut);

  tickets = loadBoard();
  render();
  nameInput.focus();

  window.setInterval(function () {
    render();
  }, AGE_REFRESH_MS);
})();
