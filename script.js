const STORAGE_KEY = "taskflow_studio_v1";
const THEME_KEY = "taskflow_studio_theme";

// DOM References
const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const priorityInput = document.getElementById("task-priority");
const categoryInput = document.getElementById("task-category");
const dateInput = document.getElementById("task-date");
const repeatInput = document.getElementById("task-repeat");

const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-select");
const taskList = document.getElementById("task-list");
const kanbanBoard = document.getElementById("kanban-board");
const listToolbar = document.getElementById("list-toolbar");
const emptyState = document.getElementById("empty-state");
const clearCompletedButton = document.getElementById("clear-completed");

// Stats & Progress
const taskCount = document.getElementById("task-count");
const progressLabel = document.getElementById("progress-label");
const progressFraction = document.getElementById("progress-fraction");
const progressBar = document.getElementById("progress-bar");
const statTotal = document.getElementById("stat-total");
const statProgress = document.getElementById("stat-progress");
const statOverdue = document.getElementById("stat-overdue");
const statPomodoros = document.getElementById("stat-pomodoros");

// Pomodoro Timer DOM
const focusBanner = document.getElementById("focus-banner");
const focusTaskTitle = document.getElementById("focus-task-title");
const focusTimerDisplay = document.getElementById("focus-timer-display");
const focusPauseBtn = document.getElementById("focus-pause-btn");
const focusResetBtn = document.getElementById("focus-reset-btn");
const focusCloseBtn = document.getElementById("focus-close-btn");

// Edit Modal DOM
const editModal = document.getElementById("edit-modal");
const editForm = document.getElementById("edit-form");
const editId = document.getElementById("edit-id");
const editText = document.getElementById("edit-text");
const editStatus = document.getElementById("edit-status");
const editPriority = document.getElementById("edit-priority");
const editCategory = document.getElementById("edit-category");
const editDate = document.getElementById("edit-date");
const editRepeat = document.getElementById("edit-repeat");

// Toast & Theme
const toast = document.getElementById("toast");
const toastMsg = document.getElementById("toast-msg");
const toastUndo = document.getElementById("toast-undo");
const themeToggle = document.getElementById("theme-toggle");
const exportBtn = document.getElementById("export-btn");
const importInput = document.getElementById("import-input");

// State
let tasks = loadTasks();
let currentView = "list";
let currentFilter = "all";
let searchQuery = "";
let sortBy = "manual";
let expandedTaskIds = new Set();
let draggedTaskId = null;
let lastDeletedBackup = null;
let toastTimer;

// Pomodoro State
let activeFocusTaskId = null;
let focusSecondsLeft = 25 * 60;
let focusInterval = null;
let isFocusPaused = false;

const PRIORITY_WEIGHT = { high: 3, medium: 2, low: 1 };

// Initialize
initTheme();
setupKanbanDropzones();
render();

function generateId() {
  return (window.crypto && crypto.randomUUID)
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    showToast("Storage full — unable to save.");
  }
}

function showToast(message, allowUndo = false) {
  toastMsg.textContent = message;
  toastUndo.classList.toggle("hidden", !allowUndo);
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    if (!allowUndo) lastDeletedBackup = null;
  }, allowUndo ? 5000 : 2500);
}

toastUndo.addEventListener("click", () => {
  if (!lastDeletedBackup) return;
  tasks.splice(lastDeletedBackup.index, 0, lastDeletedBackup.task);
  lastDeletedBackup = null;
  saveTasks();
  render();
  toast.classList.remove("show");
});

// Theme
function initTheme() {
  const saved = localStorage.getItem(THEME_KEY) || "light";
  document.documentElement.setAttribute("data-theme", saved);
  themeToggle.textContent = saved === "dark" ? "☀️" : "🌙";
}

themeToggle.addEventListener("click", () => {
  const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem(THEME_KEY, next);
  themeToggle.textContent = next === "dark" ? "☀️" : "🌙";
});

// Pomodoro Focus Engine
function startFocusSession(task) {
  activeFocusTaskId = task.id;
  focusSecondsLeft = 25 * 60;
  isFocusPaused = false;
  focusPauseBtn.textContent = "Pause";
  focusTaskTitle.textContent = task.text;
  focusBanner.classList.remove("hidden");

  if (task.status === "todo") {
    updateTaskStatus(task.id, "inprogress", false);
  }

  updateFocusDisplay();
  clearInterval(focusInterval);
  focusInterval = setInterval(() => {
    if (isFocusPaused) return;
    focusSecondsLeft--;
    updateFocusDisplay();
    if (focusSecondsLeft <= 0) {
      completeFocusSession();
    }
  }, 1000);
}

function updateFocusDisplay() {
  const mins = String(Math.floor(focusSecondsLeft / 60)).padStart(2, "0");
  const secs = String(focusSecondsLeft % 60).padStart(2, "0");
  focusTimerDisplay.textContent = `${mins}:${secs}`;
}

function completeFocusSession() {
  clearInterval(focusInterval);
  tasks = tasks.map(t =>
    t.id === activeFocusTaskId ? { ...t, pomodoros: (t.pomodoros || 0) + 1 } : t
  );
  saveTasks();
  render();
  showToast("🍅 Focus session complete! +1 Pomodoro logged.");
  focusSecondsLeft = 25 * 60;
  isFocusPaused = true;
  focusPauseBtn.textContent = "Start Next";
  updateFocusDisplay();
}

focusPauseBtn.addEventListener("click", () => {
  isFocusPaused = !isFocusPaused;
  focusPauseBtn.textContent = isFocusPaused ? "Resume" : "Pause";
});

focusResetBtn.addEventListener("click", () => {
  focusSecondsLeft = 25 * 60;
  isFocusPaused = true;
  focusPauseBtn.textContent = "Start";
  updateFocusDisplay();
});

focusCloseBtn.addEventListener("click", () => {
  clearInterval(focusInterval);
  activeFocusTaskId = null;
  focusBanner.classList.add("hidden");
});

// Task Operations
function addTask(text, priority, category, dueDate, repeat) {
  const clean = text.trim();
  if (!clean) {
    showToast("Please enter a task first.");
    input.focus();
    return;
  }

  tasks.unshift({
    id: generateId(),
    text: clean,
    status: "todo",
    priority: priority || "medium",
    category: category || "Development",
    dueDate: dueDate || "",
    repeat: repeat || "none",
    pomodoros: 0,
    subtasks: [],
    createdAt: new Date().toISOString()
  });

  saveTasks();
  render();
  input.value = "";
  dateInput.value = "";
  repeatInput.value = "none";
  input.focus();
  showToast("Task added to workspace.");
}

function getNextDate(dateStr, repeat) {
  const base = dateStr ? new Date(dateStr + "T00:00:00") : new Date();
  base.setDate(base.getDate() + (repeat === "daily" ? 1 : 7));
  return base.toISOString().split("T")[0];
}

function updateTaskStatus(id, newStatus, notify = true) {
  const target = tasks.find(t => t.id === id);
  if (!target) return;

  if (newStatus === "done" && target.status !== "done" && target.repeat && target.repeat !== "none") {
    const nextTask = {
      ...target,
      id: generateId(),
      status: "todo",
      dueDate: getNextDate(target.dueDate, target.repeat),
      subtasks: (target.subtasks || []).map(s => ({ ...s, completed: false })),
      createdAt: new Date().toISOString()
    };
    tasks.unshift(nextTask);
    if (notify) showToast(`Completed! Next ${target.repeat} occurrence scheduled.`);
  }

  tasks = tasks.map(t => (t.id === id ? { ...t, status: newStatus } : t));
  saveTasks();
  render();
}

function deleteTask(id) {
  const index = tasks.findIndex(t => t.id === id);
  if (index === -1) return;
  lastDeletedBackup = { task: tasks[index], index };
  tasks.splice(index, 1);
  expandedTaskIds.delete(id);
  saveTasks();
  render();
  showToast("Task deleted.", true);
}

function clearCompleted() {
  const count = tasks.filter(t => t.status === "done").length;
  if (!count) {
    showToast("No completed tasks to clear.");
    return;
  }
  tasks = tasks.filter(t => t.status !== "done");
  saveTasks();
  render();
  showToast(`Cleared ${count} completed task(s).`);
}

// Subtasks
function addSubtask(taskId, text) {
  const clean = text.trim();
  if (!clean) return;
  tasks = tasks.map(t =>
    t.id === taskId
      ? { ...t, subtasks: [...(t.subtasks || []), { id: generateId(), text: clean, completed: false }] }
      : t
  );
  saveTasks();
  render();
}

function toggleSubtask(taskId, subId) {
  tasks = tasks.map(t =>
    t.id === taskId
      ? { ...t, subtasks: t.subtasks.map(s => (s.id === subId ? { ...s, completed: !s.completed } : s)) }
      : t
  );
  saveTasks();
  render();
}

function deleteSubtask(taskId, subId) {
  tasks = tasks.map(t =>
    t.id === taskId ? { ...t, subtasks: t.subtasks.filter(s => s.id !== subId) } : t
  );
  saveTasks();
  render();
}

// Modal Edit
function openEditModal(task) {
  editId.value = task.id;
  editText.value = task.text;
  editStatus.value = task.status;
  editPriority.value = task.priority;
  editCategory.value = task.category;
  editDate.value = task.dueDate || "";
  editRepeat.value = task.repeat || "none";
  editModal.classList.remove("hidden");
  editText.focus();
}

function closeEditModal() {
  editModal.classList.add("hidden");
}

editForm.addEventListener("submit", e => {
  e.preventDefault();
  const id = editId.value;
  const clean = editText.value.trim();
  if (!clean) return;

  tasks = tasks.map(t =>
    t.id === id
      ? {
          ...t,
          text: clean,
          status: editStatus.value,
          priority: editPriority.value,
          category: editCategory.value,
          dueDate: editDate.value,
          repeat: editRepeat.value
        }
      : t
  );
  saveTasks();
  render();
  closeEditModal();
  showToast("Task updated.");
});

document.getElementById("close-modal").addEventListener("click", closeEditModal);
document.getElementById("cancel-edit").addEventListener("click", closeEditModal);
editModal.addEventListener("click", e => { if (e.target === editModal) closeEditModal(); });

// Kanban Dropzones
function setupKanbanDropzones() {
  document.querySelectorAll(".col-dropzone").forEach(zone => {
    zone.addEventListener("dragover", e => {
      e.preventDefault();
      zone.classList.add("drag-over");
    });
    zone.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
    zone.addEventListener("drop", e => {
      e.preventDefault();
      zone.classList.remove("drag-over");
      if (!draggedTaskId) return;
      const newStatus = zone.parentElement.dataset.status;
      updateTaskStatus(draggedTaskId, newStatus);
    });
  });
}

// Helpers
function getDateBadge(dueDate, status) {
  if (!dueDate) return null;
  const today = new Date().toISOString().split("T")[0];
  if (status !== "done" && dueDate < today) return { text: `Overdue · ${dueDate}`, cls: "badge-overdue" };
  if (dueDate === today) return { text: "Due Today", cls: "badge-neutral" };
  return { text: `Due ${dueDate}`, cls: "badge-neutral" };
}

function buildBadges(task) {
  const wrap = document.createElement("div");
  wrap.className = "task-badges";

  const pBadge = document.createElement("span");
  pBadge.className = `badge badge-${task.priority}`;
  pBadge.textContent = task.priority.toUpperCase();

  const cBadge = document.createElement("span");
  cBadge.className = "badge badge-cat";
  cBadge.textContent = task.category;

  wrap.append(pBadge, cBadge);

  const dInfo = getDateBadge(task.dueDate, task.status);
  if (dInfo) {
    const dBadge = document.createElement("span");
    dBadge.className = `badge ${dInfo.cls}`;
    dBadge.textContent = dInfo.text;
    wrap.appendChild(dBadge);
  }

  if (task.repeat && task.repeat !== "none") {
    const rBadge = document.createElement("span");
    rBadge.className = "badge badge-neutral";
    rBadge.textContent = `↻ ${task.repeat}`;
    wrap.appendChild(rBadge);
  }

  if (task.pomodoros > 0) {
    const pomBadge = document.createElement("span");
    pomBadge.className = "badge badge-neutral";
    pomBadge.textContent = `🍅 ${task.pomodoros}`;
    wrap.appendChild(pomBadge);
  }

  const subs = task.subtasks || [];
  if (subs.length > 0) {
    const done = subs.filter(s => s.completed).length;
    const sBadge = document.createElement("span");
    sBadge.className = "badge badge-neutral";
    sBadge.textContent = `☑ ${done}/${subs.length}`;
    wrap.appendChild(sBadge);
  }

  return wrap;
}

// Render List Item
function createListItem(task) {
  const item = document.createElement("li");
  item.className = `task-item ${task.status}`;
  item.draggable = sortBy === "manual";

  item.addEventListener("dragstart", () => {
    draggedTaskId = task.id;
    item.classList.add("dragging");
  });
  item.addEventListener("dragend", () => {
    draggedTaskId = null;
    item.classList.remove("dragging");
  });
  item.addEventListener("dragover", e => e.preventDefault());
  item.addEventListener("drop", e => {
    e.preventDefault();
    if (!draggedTaskId || draggedTaskId === task.id) return;
    const from = tasks.findIndex(t => t.id === draggedTaskId);
    const to = tasks.findIndex(t => t.id === task.id);
    const [moved] = tasks.splice(from, 1);
    tasks.splice(to, 0, moved);
    saveTasks();
    render();
  });

  const main = document.createElement("div");
  main.className = "task-main";

  const handle = document.createElement("span");
  handle.className = "drag-handle";
  handle.textContent = "⋮⋮";

  const check = document.createElement("button");
  check.type = "button";
  check.className = "check-button";
  check.textContent = task.status === "done" ? "✓" : task.status === "inprogress" ? "•" : "";
  check.title = "Toggle Done";
  check.addEventListener("click", () => {
    updateTaskStatus(task.id, task.status === "done" ? "todo" : "done");
  });

  const content = document.createElement("div");
  content.className = "task-content";
  const text = document.createElement("span");
  text.className = "task-text";
  text.textContent = task.text;
  content.append(text, buildBadges(task));

  const actions = document.createElement("div");
  actions.className = "task-actions";

  const focusBtn = document.createElement("button");
  focusBtn.type = "button";
  focusBtn.className = "action-btn";
  focusBtn.title = "Start 25m Focus Timer";
  focusBtn.textContent = "▶ Focus";
  focusBtn.addEventListener("click", () => startFocusSession(task));

  const subBtn = document.createElement("button");
  subBtn.type = "button";
  subBtn.className = "action-btn";
  subBtn.title = "Subtasks";
  subBtn.textContent = expandedTaskIds.has(task.id) ? "▴" : "▾";
  subBtn.addEventListener("click", () => {
    if (expandedTaskIds.has(task.id)) expandedTaskIds.delete(task.id);
    else expandedTaskIds.add(task.id);
    render();
  });

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "action-btn";
  editBtn.title = "Edit";
  editBtn.textContent = "✎";
  editBtn.addEventListener("click", () => openEditModal(task));

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "action-btn delete";
  delBtn.title = "Delete";
  delBtn.innerHTML = "&times;";
  delBtn.addEventListener("click", () => deleteTask(task.id));

  actions.append(focusBtn, subBtn, editBtn, delBtn);
  main.append(handle, check, content, actions);
  item.appendChild(main);

  // Subtasks Drawer
  const drawer = document.createElement("div");
  drawer.className = `subtasks-drawer${expandedTaskIds.has(task.id) ? "" : " hidden"}`;

  const subList = document.createElement("ul");
  subList.className = "subtask-list";
  (task.subtasks || []).forEach(sub => {
    const li = document.createElement("li");
    li.className = `subtask-item${sub.completed ? " done" : ""}`;
    const lbl = document.createElement("label");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = sub.completed;
    cb.addEventListener("change", () => toggleSubtask(task.id, sub.id));
    const sp = document.createElement("span");
    sp.textContent = sub.text;
    lbl.append(cb, sp);

    const rm = document.createElement("button");
    rm.type = "button";
    rm.className = "action-btn delete";
    rm.innerHTML = "&times;";
    rm.addEventListener("click", () => deleteSubtask(task.id, sub.id));

    li.append(lbl, rm);
    subList.appendChild(li);
  });

  const subForm = document.createElement("form");
  subForm.className = "subtask-form";
  const subIn = document.createElement("input");
  subIn.type = "text";
  subIn.placeholder = "Add a subtask step...";
  const subAdd = document.createElement("button");
  subAdd.type = "submit";
  subAdd.textContent = "Add";
  subForm.append(subIn, subAdd);
  subForm.addEventListener("submit", e => {
    e.preventDefault();
    addSubtask(task.id, subIn.value);
  });

  drawer.append(subList, subForm);
  item.appendChild(drawer);
  return item;
}

// Render Kanban Card
function createKanbanCard(task) {
  const card = document.createElement("div");
  card.className = `kanban-card ${task.status}`;
  card.draggable = true;

  card.addEventListener("dragstart", () => {
    draggedTaskId = task.id;
    card.style.opacity = "0.5";
  });
  card.addEventListener("dragend", () => {
    draggedTaskId = null;
    card.style.opacity = "1";
  });

  const top = document.createElement("div");
  top.className = "kanban-card-top";
  const title = document.createElement("span");
  title.className = "kanban-card-title";
  title.textContent = task.text;

  const editBtn = document.createElement("button");
  editBtn.type = "button";
  editBtn.className = "action-btn";
  editBtn.textContent = "✎";
  editBtn.addEventListener("click", () => openEditModal(task));
  top.append(title, editBtn);

  const badges = buildBadges(task);

  const footer = document.createElement("div");
  footer.className = "kanban-card-footer";

  const focusBtn = document.createElement("button");
  focusBtn.type = "button";
  focusBtn.className = "action-btn";
  focusBtn.textContent = "▶ Focus";
  focusBtn.addEventListener("click", () => startFocusSession(task));

  const delBtn = document.createElement("button");
  delBtn.type = "button";
  delBtn.className = "action-btn delete";
  delBtn.innerHTML = "&times;";
  delBtn.addEventListener("click", () => deleteTask(task.id));

  footer.append(focusBtn, delBtn);
  card.append(top, badges, footer);
  return card;
}

// Main Render Pipeline
function render() {
  const today = new Date().toISOString().split("T")[0];

  let visible = tasks.filter(t => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        t.text.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.priority.toLowerCase().includes(q);
      if (!match) return false;
    }
    if (currentView === "list") {
      if (currentFilter === "todo" && t.status !== "todo") return false;
      if (currentFilter === "inprogress" && t.status !== "inprogress") return false;
      if (currentFilter === "done" && t.status !== "done") return false;
      if (currentFilter === "high" && t.priority !== "high") return false;
    }
    return true;
  });

  if (sortBy === "newest") {
    visible = [...visible].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  } else if (sortBy === "priority") {
    visible = [...visible].sort((a, b) => PRIORITY_WEIGHT[b.priority] - PRIORITY_WEIGHT[a.priority]);
  } else if (sortBy === "dueDate") {
    visible = [...visible].sort((a, b) => (a.dueDate || "9999").localeCompare(b.dueDate || "9999"));
  }

  if (currentView === "list") {
    taskList.classList.remove("hidden");
    listToolbar.classList.remove("hidden");
    kanbanBoard.classList.add("hidden");
    taskList.replaceChildren(...visible.map(createListItem));
    emptyState.classList.toggle("hidden", visible.length > 0);
  } else {
    taskList.classList.add("hidden");
    listToolbar.classList.add("hidden");
    emptyState.classList.add("hidden");
    kanbanBoard.classList.remove("hidden");

    const cols = {
      todo: visible.filter(t => t.status === "todo"),
      inprogress: visible.filter(t => t.status === "inprogress"),
      done: visible.filter(t => t.status === "done")
    };

    document.getElementById("col-todo").replaceChildren(...cols.todo.map(createKanbanCard));
    document.getElementById("col-inprogress").replaceChildren(...cols.inprogress.map(createKanbanCard));
    document.getElementById("col-done").replaceChildren(...cols.done.map(createKanbanCard));

    document.getElementById("count-todo").textContent = cols.todo.length;
    document.getElementById("count-inprogress").textContent = cols.inprogress.length;
    document.getElementById("count-done").textContent = cols.done.length;
  }

  const total = tasks.length;
  const doneCount = tasks.filter(t => t.status === "done").length;
  const inProgCount = tasks.filter(t => t.status === "inprogress").length;
  const overdueCount = tasks.filter(t => t.status !== "done" && t.dueDate && t.dueDate < today).length;
  const totalPomodoros = tasks.reduce((sum, t) => sum + (t.pomodoros || 0), 0);
  const pct = total ? Math.round((doneCount / total) * 100) : 0;

  taskCount.textContent = visible.length;
  statTotal.textContent = total;
  statProgress.textContent = inProgCount;
  statOverdue.textContent = overdueCount;
  statPomodoros.textContent = totalPomodoros;

  progressLabel.textContent = `${pct}% done`;
  progressFraction.textContent = `${doneCount}/${total}`;
  progressBar.style.width = `${pct}%`;

  document.querySelectorAll(".filter").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.filter === currentFilter);
  });
  document.querySelectorAll(".view-btn").forEach(btn => {
    const isActive = btn.dataset.view === currentView;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

// Event Bindings
form.addEventListener("submit", e => {
  e.preventDefault();
  addTask(input.value, priorityInput.value, categoryInput.value, dateInput.value, repeatInput.value);
});

searchInput.addEventListener("input", e => {
  searchQuery = e.target.value;
  render();
});

sortSelect.addEventListener("change", e => {
  sortBy = e.target.value;
  render();
});

document.querySelectorAll(".filter").forEach(btn => {
  btn.addEventListener("click", () => {
    currentFilter = btn.dataset.filter;
    render();
  });
});

document.querySelectorAll(".view-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    currentView = btn.dataset.view;
    render();
  });
});

clearCompletedButton.addEventListener("click", clearCompleted);

// Export & Import JSON
exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `taskflow-studio-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Workspace exported as JSON.");
});

importInput.addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!Array.isArray(parsed)) throw new Error("Invalid");
      tasks = parsed;
      saveTasks();
      render();
      showToast(`Restored ${tasks.length} tasks from backup.`);
    } catch {
      showToast("Invalid JSON backup file.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

// Keyboard Shortcuts
document.addEventListener("keydown", e => {
  if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName)) {
    if (e.key === "Escape") {
      document.activeElement.blur();
      closeEditModal();
    }
    return;
  }
  if (e.key === "/") {
    e.preventDefault();
    searchInput.focus();
  } else if (e.key.toLowerCase() === "n") {
    e.preventDefault();
    input.focus();
  } else if (e.key.toLowerCase() === "b") {
    e.preventDefault();
    currentView = currentView === "list" ? "board" : "list";
    render();
  }
});
