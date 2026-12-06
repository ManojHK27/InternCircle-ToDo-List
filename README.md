# Project 02 — Interactive To-Do List with LocalStorage

A responsive task manager built with HTML, CSS and vanilla JavaScript for the InternCircle internship project.

# ✓ TaskFlow Pro — Advanced Task Workspace

A clean, responsive, and dependency-free productivity web application built with **HTML5**, **CSS3**, and **Vanilla JavaScript**. TaskFlow Pro upgrades a classic to-do list into a full-featured personal task workspace with priorities, subtasks, analytics, drag-and-drop ordering, and JSON data portability.

---

## ✨ Key Features

- **Rich Task Metadata**: Assign **Priority Levels** (`Low`, `Medium`, `High`), **Categories** (`Work`, `Personal`, `Study`, `Urgent`), and **Due Dates** with automatic *Due Today* and *Overdue* indicators.
- **Nested Checklists (Subtasks)**: Break complex tasks down into actionable steps with real-time completion counters.
- **Inline Modal Editing**: Click the edit (`✎`) button on any task to update its title, priority, category, or deadline.
- **Live Analytics & Progress Tracking**: Real-time summary cards for *Total*, *In Progress*, *Overdue*, and *Completed* tasks alongside a dynamic progress bar.
- **Instant Search, Filter & Sort**:
  - Search tasks by keyword or tag in real time.
  - Filter by `All`, `To Do`, `Completed`, or `High Priority`.
  - Sort by `Custom Order`, `Newest First`, `Highest Priority`, or `Due Date`.
- **Drag-and-Drop Reordering**: Reorder tasks effortlessly using the drag handle (`⋮⋮`) in Custom sort mode.
- **Dark & Light Mode**: Seamless theme switching with preferences persisted in `localStorage`.
- **JSON Backup & Restore**: Export your workspace to a `.json` file or import backups across browsers/devices.
- **Keyboard Shortcuts**:
  - `N` — Focus the new task input
  - `/` — Focus the search bar
  - `Esc` — Close modal or unfocus input

---


##vercel link
https://interncircle-todo-list.vercel.app/


---

## 🗂️ Project Structure

```text
taskflow-pro/
├── index.html      # Semantic HTML5 markup & edit modal structure
├── style.css       # Responsive styling, CSS custom properties & dark theme
├── script.js       # State management, CRUD, drag-and-drop & localStorage sync
└── README.md       # Project documentation
---

