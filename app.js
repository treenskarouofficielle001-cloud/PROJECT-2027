
const $ = id => document.getElementById(id);

const KEY = "project2027_v1";
const VERSION = 2;

const makeId = () =>
  globalThis.crypto?.randomUUID?.() ||
  `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

const dateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const addDays = (key, amount) => {
  const [y, m, d] = key.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + amount);
  return dateKey(date);
};

const today = () => dateKey();

const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);

const emptyDB = () => ({
  version: VERSION,
  days: {},
  templates: [],
  oneOffs: []
});

function migrateDatabase(old) {
  if (!old || typeof old !== "object") return emptyDB();

  if (old.version === VERSION &&
      old.days && old.templates && old.oneOffs) {
    return old;
  }

  const db = emptyDB();
  db.days = old.days && typeof old.days === "object"
    ? old.days
    : {};

  const oldTasks = Array.isArray(old.tasks) ? old.tasks : [];
  const templateMap = new Map();

  // Existing saved tasks become daily recurring tasks.
  oldTasks.forEach(task => {
    if (!task || !task.name) return;

    const key = `${task.name}::${task.area || "Personal development"}`;

    if (!templateMap.has(key)) {
      const template = {
        id: makeId(),
        name: String(task.name),
        area: String(task.area || "Personal development"),
        type: "daily",
        active: true,
        postponements: 0
      };

      templateMap.set(key, template);
      db.templates.push(template);
    }
  });

  // Preserve existing daily records and their completion history.
  Object.entries(db.days).forEach(([date, record]) => {
    if (!record || typeof record !== "object") {
      db.days[date] = { tasks: [], review: {} };
      return;
    }

    record.tasks = Array.isArray(record.tasks) ? record.tasks : [];
    record.review = record.review || {};

    record.tasks.forEach(task => {
      if (!task || !task.name) return;

      const key = `${task.name}::${task.area || "Personal development"}`;
      const template = templateMap.get(key);

      task.id = task.id || makeId();
      task.type = "daily";
      task.templateId = template?.id || null;
      task.status = task.done ? "done" : (task.status || "pending");
      task.postponements = Number(task.postponements || 0);
    });
  });

  return db;
}

function loadDatabase() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? migrateDatabase(JSON.parse(raw)) : emptyDB();
  } catch (error) {
    console.error("Database could not be loaded:", error);
    return emptyDB();
  }
}

let db = loadDatabase();
let pending = null;

function save() {
  localStorage.setItem(KEY, JSON.stringify(db));
  render();
}

function getDay(date = today()) {
  if (!db.days[date]) {
    db.days[date] = {
      tasks: [],
      review: {},
      createdAt: new Date().toISOString()
    };
  }

  const record = db.days[date];
  record.tasks = Array.isArray(record.tasks) ? record.tasks : [];
  record.review = record.review || {};

  // Automatically add active daily recurring tasks.
  db.templates
    .filter(template => template.active)
    .forEach(template => {
      const exists = record.tasks.some(
        task => task.templateId === template.id
      );

      if (!exists) {
        record.tasks.push({
          id: makeId(),
          templateId: template.id,
          name: template.name,
          area: template.area,
          type: "daily",
          status: "pending",
          done: false,
          postponements: 0,
          needsReassessment: task.needsReassessment || false
        });
      }
    });

  // Automatically bring forward due, unfinished one-off tasks.
  db.oneOffs
    .filter(task =>
      task.status === "active" &&
      task.dueDate <= date
    )
    .forEach(task => {
      const exists = record.tasks.some(
        item => item.oneOffId === task.id
      );

      if (!exists) {
        record.tasks.push({
          id: makeId(),
          oneOffId: task.id,
          name: task.name,
          area: task.area,
          type: "one-off",
          status: "pending",
          done: false,
          postponements: task.postponements || 0,
          needsReassessment: Boolean(task.needsReassessment)
        });
      }
    });

  return record;
}

function taskStatus(task) {
  if (task.status === "done" || task.done) return "done";
  return task.status || "pending";
}

function render() {
  const date = today();
  const record = getDay(date);
  const tasks = record.tasks;

  $("today").textContent = new Date().toLocaleDateString(
    undefined,
    { weekday: "long", year: "numeric", month: "long", day: "numeric" }
  );

  const completed = tasks.filter(
    task => taskStatus(task) === "done"
  ).length;

  const active = tasks.filter(
    task => taskStatus(task) !== "removed"
  );

  const activeCompleted = active.filter(
    task => taskStatus(task) === "done"
  ).length;

  $("progress").textContent =
    `${active.length ? Math.round(activeCompleted / active.length * 100) : 0}%`;

  const visibleTasks = tasks.filter(
    task => taskStatus(task) !== "removed"
  );

  const groups = [
    { type: "daily", title: "Daily recurring tasks" },
    { type: "one-off", title: "One-off tasks" }
  ];

  $("tasks").innerHTML = groups.map(group => {
    const groupTasks = visibleTasks.filter(
      task => task.type === group.type
    );

    if (!groupTasks.length) return "";

    return `
      <div class="task-group">
        <h3>${group.title}</h3>
        ${groupTasks.map(task => {
          const status = taskStatus(task);
          const checked = status === "done";
          const flagged = task.needsReassessment;

          return `
            <div class="task ${checked ? "done" : ""} ${flagged ? "needs-review" : ""}">
              <input
                type="checkbox"
                ${checked ? "checked" : ""}
                data-done="${esc(task.id)}"
                aria-label="Complete ${esc(task.name)}"
              >
              <span class="name">
                <b>${esc(task.name)}</b>
                <br>
                <small>
                  ${esc(task.area)}
                  · ${task.type === "daily" ? "Daily" : "One-off"}
                  · postponed ${Number(task.postponements || 0)}×
                </small>
                ${flagged ? `
                  <br><strong class="review-flag">
                    Reassessment required
                  </strong>` : ""}
              </span>
              <button
                data-post="${esc(task.id)}"
                class="secondary"
                type="button"
              >Postpone</button>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }).join("");

  $("wins").value = record.review.wins || "";
  $("obstacles").value = record.review.obstacles || "";
  $("tomorrow").value = record.review.tomorrow || "";

  renderHistory();
}

function renderHistory() {
  const dates = Object.keys(db.days)
    .filter(date => date !== today())
    .sort()
    .reverse()
    .slice(0, 14);

  $("history").innerHTML = dates.map(date => {
    const record = db.days[date];
    const tasks = record.tasks || [];
    const completed = tasks.filter(
      task => taskStatus(task) === "done"
    ).length;

    const removed = tasks.filter(
      task => taskStatus(task) === "removed"
    ).length;

    const total = tasks.length - removed;
    const postponed = tasks.reduce(
      (sum, task) => sum + Number(task.postponements || 0), 0
    );

    return `
      <div class="historyday">
        <b>${esc(date)}</b>
        — ${completed}/${total} completed
        · ${postponed} postponements
      </div>
    `;
  }).join("") || '<p class="muted">Your previous days will appear here.</p>';
}

function recordEvent(task, reason, explanation, action) {
  const record = getDay();
  record.events = record.events || [];

  record.events.push({
    task: task.name,
    taskId: task.id,
    type: task.type,
    reason,
    explanation,
    action,
    at: new Date().toISOString()
  });
}

function findCurrentTask(id) {
  return getDay().tasks.find(task => task.id === id);
}

// Add the task-type selector without requiring an HTML replacement.
const typeLabel = document.createElement("label");
typeLabel.textContent = "Task type";

const typeSelect = document.createElement("select");
typeSelect.id = "taskType";

typeSelect.innerHTML = `
  <option value="daily">Daily recurring</option>
  <option value="one-off">One-off</option>
`;

typeLabel.appendChild(typeSelect);
$("area").parentElement.insertAdjacentElement("afterend", typeLabel);

$("addBtn").onclick = () => {
  $("taskDialog").showModal();
};

$("taskForm").onsubmit = event => {
  if (event.submitter?.id !== "createTask") return;

  event.preventDefault();

  const name = $("taskName").value.trim();
  const area = $("area").value;
  const type = $("taskType").value;

  if (!name) return;

  if (type === "daily") {
    db.templates.push({
      id: makeId(),
      name,
      area,
      type: "daily",
      active: true,
      postponements: 0
    });
  } else {
    const oneOff = {
      id: makeId(),
      name,
      area,
      type: "one-off",
      status: "active",
      dueDate: today(),
      postponements: 0,
      needsReassessment: false
    };

    db.oneOffs.push(oneOff);
  }

  $("taskDialog").close();
  $("taskName").value = "";

  save();
};

$("tasks").onclick = event => {
  const id = event.target.dataset.post;
  if (!id) return;

  const task = findCurrentTask(id);
  if (!task) return;

  pending = id;
  $("postponeTitle").textContent = task.name;
  $("postponeDialog").showModal();
};

$("tasks").onchange = event => {
  const id = event.target.dataset.done;
  if (!id) return;

  const task = findCurrentTask(id);
  if (!task) return;

  const completed = event.target.checked;
  task.done = completed;
  task.status = completed ? "done" : "pending";

  if (task.oneOffId) {
    const oneOff = db.oneOffs.find(item => item.id === task.oneOffId);
    if (oneOff && completed) oneOff.status = "completed";
    if (oneOff && !completed) oneOff.status = "active";
  }

  save();
};

$("postponeForm").onsubmit = event => {
  if (event.submitter?.id !== "confirmPostpone") return;

  event.preventDefault();

  const task = findCurrentTask(pending);
  if (!task) return;

  const reason = $("reason").value;
  const explanation = $("explanation").value.trim();
  const action = $("nextAction").value;

  if (!explanation) {
    $("explanation").focus();
    return;
  }

  const nextCount = Number(task.postponements || 0) + 1;
  task.postponements = nextCount;

  if (task.type === "daily" && task.templateId) {
    const template = db.templates.find(
      item => item.id === task.templateId
    );
    if (template) template.postponements =
      Number(template.postponements || 0) + 1;
  }

  if (task.oneOffId) {
    const oneOff = db.oneOffs.find(
      item => item.id === task.oneOffId
    );
    if (oneOff) oneOff.postponements = nextCount;
  }

  if (action.startsWith("Remove")) {
    task.status = "removed";
    task.done = false;

    if (task.type === "daily" && task.templateId) {
      const template = db.templates.find(
        item => item.id === task.templateId
      );
      if (template) template.active = false;
    }

    if (task.oneOffId) {
      const oneOff = db.oneOffs.find(
        item => item.id === task.oneOffId
      );
      if (oneOff) oneOff.status = "removed";
    }
  } else {
    task.status = "postponed";
    task.done = false;

    if (task.oneOffId) {
      const oneOff = db.oneOffs.find(
        item => item.id === task.oneOffId
      );

      if (oneOff) {
        oneOff.dueDate = addDays(today(), 1);
      }
    }

    if (action.startsWith("Break")) {
      const smallerStep = prompt(
        "Write the first smaller action you can complete:"
      );

      if (smallerStep && smallerStep.trim()) {
        db.oneOffs.push({
          id: makeId(),
          name: smallerStep.trim(),
          area: task.area,
          type: "one-off",
          status: "active",
          dueDate: addDays(today(), 1),
          postponements: 0,
          needsReassessment: false
        });
      } else {
        // Keep the original task active for tomorrow.
        if (task.oneOffId) {
          const original = db.oneOffs.find(
            item => item.id === task.oneOffId
          );
          if (original) original.dueDate = addDays(today(), 1);
        }
      }

  // CHANGE 3: Track three postponements across different days.
let reassessCount = nextCount;

if (task.type === "daily" && task.templateId) {
  const template = db.templates.find(
    item => item.id === task.templateId
  );

  if (template) {
    reassessCount = Number(template.postponements || 0);

    if (reassessCount >= 3) {
      template.needsReassessment = true;
    }
  }
}

if (task.oneOffId) {
  const oneOff = db.oneOffs.find(
    item => item.id === task.oneOffId
  );

  if (oneOff) {
    reassessCount = Number(oneOff.postponements || 0);

    if (reassessCount >= 3) {
      oneOff.needsReassessment = true;
    }
  }
}

if (reassessCount >= 3 && !action.startsWith("Remove")) {
  task.needsReassessment = true;
}

  recordEvent(task, reason, explanation, action);

  $("postponeDialog").close();
  $("explanation").value = "";
  pending = null;

  save();
};

$("saveReview").onclick = () => {
  const record = getDay();

  record.review = {
    wins: $("wins").value,
    obstacles: $("obstacles").value,
    tomorrow: $("tomorrow").value,
    savedAt: new Date().toISOString()
  };

  save();
  alert("Daily review saved.");
};

$("export").onclick = () => {
  const blob = new Blob(
    [JSON.stringify(db, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "project-2027-backup.json";
  link.click();

  URL.revokeObjectURL(url);
};

$("import").onchange = async event => {
  const file = event.target.files?.[0];
  if (!file) return;

  try {
    const imported = JSON.parse(await file.text());

    const valid =
      imported &&
      typeof imported === "object" &&
      imported.days &&
      typeof imported.days === "object" &&
      (
        Array.isArray(imported.templates) ||
        Array.isArray(imported.tasks)
      );

    if (!valid) {
      throw new Error("Invalid backup structure");
    }

    const confirmed = confirm(
      "Importing this backup will replace your current PROJECT 2027 data. Continue?"
    );

    if (!confirmed) return;

    db = migrateDatabase(imported);
    save();

    alert("Backup imported successfully.");
  } catch (error) {
    alert("Backup import failed. Your existing data has not been replaced.");
    console.error(error);
  } finally {
    event.target.value = "";
  }
};

// Service worker registration.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .catch(error => console.error("Service worker error:", error));
  });
}

// Initialise today's automatically generated tasks.
getDay();
render();
