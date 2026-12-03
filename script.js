const STORAGE_KEY = "taskflow_tasks_v1";

const form = document.getElementById("task-form");
const input = document.getElementById("task-input");
const taskList = document.getElementById("task-list");
const emptyState = document.getElementById("empty-state");
const taskCount = document.getElementById("task-count");
const progressLabel = document.getElementById("progress-label");
const progressFraction = document.getElementById("progress-fraction");
const progressBar = document.getElementById("progress-bar");
const clearCompletedButton = document.getElementById("clear-completed");
const toast = document.getElementById("toast");

let tasks = loadTasks();
let currentFilter = "all";
let toastTimer;

function loadTasks() {
  try {
    const savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(savedTasks) ? savedTasks : [];
  } catch (error) {
    console.error("Could not load saved tasks:", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch (error) {
    showToast("Unable to save tasks in this browser.");
    console.error("Could not save tasks:", error);
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

function addTask(text) {
  const cleanText = text.trim();
  if (!cleanText) {
    showToast("Please enter a task first.");
    input.focus();
    return;
  }

  tasks.unshift({
    id: (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
    text: cleanText,
    completed: false,
    createdAt: new Date().toISOString()
  });

  saveTasks();
  renderTasks();
  input.value = "";
  input.focus();
  showToast("Task added successfully.");
}

function toggleTask(id) {
  tasks = tasks.map(task =>
    task.id === id ? { ...task, completed: !task.completed } : task
  );
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(task => task.id !== id);
  saveTasks();
  renderTasks();
  showToast("Task deleted.");
}

function clearCompleted() {
  const completedCount = tasks.filter(task => task.completed).length;
  if (!completedCount) {
    showToast("There are no completed tasks to clear.");
    return;
  }
  tasks = tasks.filter(task => !task.completed);
  saveTasks();
  renderTasks();
  showToast("Completed tasks cleared.");
}

function createTaskElement(task) {
  const item = document.createElement("li");
  item.className = `task-item${task.completed ? " completed" : ""}`;

  const checkButton = document.createElement("button");
  checkButton.type = "button";
  checkButton.className = "check-button";
  checkButton.setAttribute("aria-label", task.completed ? "Mark task as active" : "Mark task as completed");
  checkButton.setAttribute("aria-pressed", String(task.completed));
  checkButton.textContent = task.completed ? "✓" : "";
  checkButton.addEventListener("click", () => toggleTask(task.id));

  const text = document.createElement("span");
  text.className = "task-text";
  text.textContent = task.text;

  const deleteButton = document.createElement("button");
  deleteButton.type = "button";
  deleteButton.className = "delete-button";
  deleteButton.setAttribute("aria-label", `Delete task: ${task.text}`);
  deleteButton.innerHTML = "&times;";
  deleteButton.addEventListener("click", () => deleteTask(task.id));

  item.append(checkButton, text, deleteButton);
  return item;
}

function renderTasks() {
  const visibleTasks = tasks.filter(task => {
    if (currentFilter === "active") return !task.completed;
    if (currentFilter === "completed") return task.completed;
    return true;
  });

  taskList.replaceChildren(...visibleTasks.map(createTaskElement));
  emptyState.classList.toggle("hidden", visibleTasks.length > 0);

  const completedCount = tasks.filter(task => task.completed).length;
  const totalCount = tasks.length;
  const percentage = totalCount ? Math.round((completedCount / totalCount) * 100) : 0;

  taskCount.textContent = totalCount;
  progressLabel.textContent = `${percentage}% complete`;
  progressFraction.textContent = `${completedCount}/${totalCount}`;
  progressBar.style.width = `${percentage}%`;

  document.querySelectorAll(".filter").forEach(button => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

form.addEventListener("submit", event => {
  event.preventDefault();
  addTask(input.value);
});

document.querySelectorAll(".filter").forEach(button => {
  button.addEventListener("click", () => {
    currentFilter = button.dataset.filter;
    renderTasks();
  });
});

clearCompletedButton.addEventListener("click", clearCompleted);

renderTasks();
