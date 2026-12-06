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

  // Move task to In Progress automatically if currently To Do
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
    status: "todo", // 'todo' | 'inprogress' | 'done'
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

  // Handle Recurring Task Generation when marked Done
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
  content