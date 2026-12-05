# Project 02 — Interactive To-Do List with LocalStorage

A responsive task manager built with HTML, CSS and vanilla JavaScript for the InternCircle internship project.

## Features
- Add tasks using the Add Task button or Enter key
- Mark tasks as completed or active
- Delete individual tasks
- Filter tasks: All, To do and Completed
- Clear all completed tasks
- Automatically save and restore tasks with browser LocalStorage
- Progress indicator and responsive mobile layout

## Run locally
1. Download or clone this project.
2. Open the project folder in VS Code.
3. Open `index.html` in a browser, or use the VS Code Live Server extension.
4. Add a task and refresh the page to verify that it remains saved.

## Technologies
- HTML5
- CSS3
- JavaScript (DOM manipulation and event listeners)
- Browser Web Storage API (`localStorage`)

## How LocalStorage works
Tasks are stored as a JSON string under the key `taskflow_tasks_v1`.
- `localStorage.getItem()` loads saved tasks.
- `localStorage.setItem()` saves the updated task list.
- `JSON.parse()` converts the saved string into JavaScript data.
- `JSON.stringify()` converts the task array into a string for storage.

LocalStorage is scoped to the website's origin and browser profile. Clearing browser site data can remove the saved tasks.

## Project structure
```
InternCircle_Project_02_Todo_List/
├── index.html
├── style.css
├── script.js
└── README.md
```

##vercel link
https://interncircle-todo-list.vercel.app/
