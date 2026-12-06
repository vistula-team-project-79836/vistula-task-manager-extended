// HTML elements
const categoryList = document.getElementById("category-list");
const categoryForm = document.getElementById("category-form");
const categoryNameInput = document.getElementById("category-name");

const taskForm = document.getElementById("task-form");
const titleInput = document.getElementById("task-title");
const descriptionInput = document.getElementById("task-description");
const taskCategorySelect = document.getElementById("task-category");
const submitButton = document.getElementById("task-submit");
const cancelButton = document.getElementById("task-cancel");
const formHeading = document.getElementById("form-heading");

const filterCategorySelect = document.getElementById("filter-category");
const filterStatusSelect = document.getElementById("filter-status");
const taskList = document.getElementById("task-list");
const statusMessage = document.getElementById("status-message");

let supabaseUrl = "";
let supabaseKey = "";
let categories = [];       // all categories from the database
let editingTaskId = null;  // id of the task we are editing, null = adding a new one

function showStatus(text, type) {
  statusMessage.textContent = text;
  statusMessage.className = type || "";
}

// ---------- Supabase REST API ----------

// config.json has the project URL and the public (publishable) key
async function loadConfig() {
  const response = await fetch("config.json");
  if (!response.ok) {
    throw new Error("Could not load config.json");
  }
  const config = await response.json();
  supabaseUrl = config.supabaseUrl + "/rest/v1/";
  supabaseKey = config.supabasePublishableKey;
}

// one function for all requests to Supabase
// path is for example "tasks?select=*" or "categories"
async function callApi(method, path, body) {
  const options = {
    method: method,
    headers: {
      "apikey": supabaseKey,
      "Content-Type": "application/json",
      "Prefer": "return=representation" // Supabase returns the saved row
    }
  };
  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(supabaseUrl + path, options);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || "Request failed with status " + response.status);
  }

  // DELETE can return empty body
  const text = await response.text();
  if (text === "") {
    return null;
  }
  return JSON.parse(text);
}

// GET /categories?select=*
function getCategories() {
  return callApi("GET", "categories?select=*&order=id.asc");
}

// POST /categories
function createCategory(name) {
  return callApi("POST", "categories", { name: name });
}

// GET /tasks?select=*,categories(name)  + filters
// categories(name) takes the category name from the related table (foreign key category_id)
function getTasks(categoryId, status) {
  let path = "tasks?select=*,categories(name)&order=id.asc";

  if (categoryId !== "all") {
    path += "&category_id=eq." + categoryId;
  }
  if (status === "completed") {
    path += "&completed=eq.true";
  }
  if (status === "incomplete") {
    path += "&completed=eq.false";
  }

  return callApi("GET", path);
}

// POST /tasks
function createTask(task) {
  return callApi("POST", "tasks", task);
}

// PATCH /tasks?id=eq.1  (only the fields we send are changed)
function updateTask(id, changes) {
  return callApi("PATCH", "tasks?id=eq." + id, changes);
}

// DELETE /tasks?id=eq.1
function deleteTask(id) {
  return callApi("DELETE", "tasks?id=eq." + id);
}

// ---------- Categories ----------

async function loadCategories() {
  categories = await getCategories();
  showCategories();
  fillCategorySelects();
}

function showCategories() {
  categoryList.innerHTML = "";
  for (const category of categories) {
    const li = document.createElement("li");
    li.textContent = category.name;
    categoryList.appendChild(li);
  }
}

// put categories into the select in the form and into the filter
function fillCategorySelects() {
  const selectedInForm = taskCategorySelect.value;
  const selectedInFilter = filterCategorySelect.value || "all";

  taskCategorySelect.innerHTML = "";
  taskCategorySelect.appendChild(new Option("-- choose category --", ""));

  filterCategorySelect.innerHTML = "";
  filterCategorySelect.appendChild(new Option("All", "all"));

  for (const category of categories) {
    taskCategorySelect.appendChild(new Option(category.name, category.id));
    filterCategorySelect.appendChild(new Option(category.name, category.id));
  }

  // keep what the user had selected before
  taskCategorySelect.value = selectedInForm;
  filterCategorySelect.value = selectedInFilter;
}

categoryForm.addEventListener("submit", async function (event) {
  event.preventDefault();
  const name = categoryNameInput.value.trim();

  if (name === "") {
    showStatus("Error: category name is required.", "error");
    return;
  }

  // do not allow the same name twice
  const exists = categories.some(c => c.name.toLowerCase() === name.toLowerCase());
  if (exists) {
    showStatus("Error: category \"" + name + "\" already exists.", "error");
    return;
  }

  try {
    await createCategory(name);
    categoryNameInput.value = "";
    await loadCategories();
    showStatus("Category added.", "success");
  } catch (error) {
    showStatus("Error: " + error.message, "error");
  }
});

// ---------- Tasks ----------

async function loadTasks() {
  const tasks = await getTasks(filterCategorySelect.value, filterStatusSelect.value);
  showTasks(tasks);
  return tasks;
}

function showTasks(tasks) {
  taskList.innerHTML = "";

  if (tasks.length === 0) {
    taskList.innerHTML = "<p class=\"empty\">No tasks found.</p>";
    return;
  }

  for (const task of tasks) {
    taskList.appendChild(createTaskElement(task));
  }
}

function createTaskElement(task) {
  const item = document.createElement("div");
  item.className = "task-item";
  if (task.completed) {
    item.classList.add("completed");
  }

  const title = document.createElement("h3");
  title.className = "task-title";
  title.textContent = task.title;

  const description = document.createElement("p");
  description.className = "task-description";
  description.textContent = task.description || "";

  // category name comes from the joined table
  const category = document.createElement("span");
  category.className = "task-category";
  category.textContent = task.categories ? task.categories.name : "No category";

  const status = document.createElement("span");
  status.className = "task-status";
  status.textContent = task.completed ? "Completed" : "Incomplete";

  const toggleButton = document.createElement("button");
  toggleButton.textContent = task.completed ? "Mark incomplete" : "Mark complete";
  toggleButton.addEventListener("click", () => toggleTask(task));

  const editButton = document.createElement("button");
  editButton.textContent = "Edit";
  editButton.addEventListener("click", () => startEditing(task));

  const deleteButton = document.createElement("button");
  deleteButton.textContent = "Delete";
  deleteButton.className = "delete-task";
  deleteButton.addEventListener("click", () => removeTask(task));

  const actions = document.createElement("div");
  actions.className = "task-actions";
  actions.append(toggleButton, editButton, deleteButton);

  item.append(title, description, category, status, actions);
  return item;
}

async function toggleTask(task) {
  try {
    await updateTask(task.id, { completed: !task.completed });
    await loadTasks();
    showStatus(task.completed ? "Task marked as incomplete." : "Task marked as completed.", "success");
  } catch (error) {
    showStatus("Error: " + error.message, "error");
  }
}

async function removeTask(task) {
  if (!confirm("Delete task \"" + task.title + "\"?")) {
    return;
  }
  try {
    await deleteTask(task.id);
    if (editingTaskId === task.id) {
      stopEditing();
    }
    await loadTasks();
    showStatus("Task deleted.", "success");
  } catch (error) {
    showStatus("Error: " + error.message, "error");
  }
}

function startEditing(task) {
  editingTaskId = task.id;
  titleInput.value = task.title;
  descriptionInput.value = task.description || "";
  taskCategorySelect.value = task.category_id;
  formHeading.textContent = "Edit task #" + task.id;
  submitButton.textContent = "Save changes";
  cancelButton.hidden = false;
  titleInput.focus();
}

function stopEditing() {
  editingTaskId = null;
  taskForm.reset();
  formHeading.textContent = "Add a task";
  submitButton.textContent = "Add task";
  cancelButton.hidden = true;
}

taskForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const title = titleInput.value.trim();
  const description = descriptionInput.value.trim();
  const categoryId = taskCategorySelect.value;

  if (title === "") {
    showStatus("Error: task title is required.", "error");
    return;
  }
  if (categoryId === "") {
    showStatus("Error: please choose a category.", "error");
    return;
  }

  const task = {
    title: title,
    description: description,
    category_id: Number(categoryId)
  };

  submitButton.disabled = true;
  try {
    if (editingTaskId === null) {
      await createTask(task);
      taskForm.reset();
      showStatus("Task added.", "success");
    } else {
      await updateTask(editingTaskId, task); // PATCH also changes the category
      stopEditing();
      showStatus("Task updated.", "success");
    }
    await loadTasks();
  } catch (error) {
    showStatus("Error: " + error.message, "error");
  }
  submitButton.disabled = false;
});

cancelButton.addEventListener("click", function () {
  stopEditing();
  showStatus("Edit cancelled.");
});

// filters: load tasks again when the user changes something
filterCategorySelect.addEventListener("change", loadTasks);
filterStatusSelect.addEventListener("change", loadTasks);

// ---------- Start ----------

async function start() {
  showStatus("Loading...");
  try {
    await loadConfig();
    await loadCategories();
    const tasks = await loadTasks();
    showStatus("Loaded " + tasks.length + " task(s).", "success");
  } catch (error) {
    showStatus("Error: " + error.message, "error");
  }
}

start();
