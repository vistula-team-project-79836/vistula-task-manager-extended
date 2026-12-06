# Vistula Task Manager Extended

Task manager made with HTML, CSS and JavaScript. Data is stored in Supabase (PostgreSQL)
and the page talks to the database through the Supabase REST API. No backend server, the
app is hosted on GitHub Pages.

This is the extended version of my first Task Manager: tasks now have **categories**
and can be **filtered**.

- **Student ID:** 79836
- **Live application:** https://vistula-team-project-79836.github.io/vistula-task-manager-extended/
- **Statistics page:** https://vistula-team-project-79836.github.io/vistula-task-manager-extended/statistics.html
- **Application info:** https://vistula-team-project-79836.github.io/vistula-task-manager-extended/info.json

## Features

- display, create, edit and delete tasks
- mark a task as completed / incomplete
- display categories and create new ones
- choose a category for a new task and change the category of an existing task
- category name is shown next to every task
- filter tasks by category and by status (for example only incomplete tasks from University)
- statistics page (made by my partner through a Pull Request)

## Files

| File | What it is |
|---|---|
| `index.html` | main page |
| `app.js` | all JavaScript, requests to the Supabase REST API with `fetch` |
| `style.css` | styles |
| `config.json` | public Supabase configuration (project URL and publishable key) |
| `info.json` | student ID, application name and version |
| `statistics.html` | statistics page (added by my partner through a Pull Request) |
| `database.sql` | SQL that creates the tables, the relationship, RLS policies and test data |

## Database structure

Table `categories`:

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | primary key, generated automatically |
| `name` | TEXT | required |

Table `tasks`:

| Column | Type | Notes |
|---|---|---|
| `id` | BIGINT | primary key, generated automatically |
| `title` | TEXT | required |
| `description` | TEXT | optional |
| `completed` | BOOLEAN | default `false` |
| `category_id` | BIGINT | foreign key → `categories.id` |

### Relationship between tasks and categories

It is a **one-to-many** relationship: one category can have many tasks, but every task
belongs to exactly one category.

```
categories (1) ────< (many) tasks
   id  <───────────────  category_id
```

The column `tasks.category_id` is a foreign key that references `categories.id`, so the
database does not allow a task with a category that does not exist. Because of this foreign
key Supabase knows about the relationship, and I can get the category name together with
the task in one request: `select=*,categories(name)`.

Row Level Security is enabled on both tables. This is a demo database, so the policies
allow the public (anon) key to read and add categories and to read, add, update and delete
tasks. Only the public publishable key is in this repository, no secret key or password.

This project uses its own Supabase project, so the database of my first Task Manager was
not changed.

## REST API requests

Base URL: `https://jbcyidbavxxnxourycqh.supabase.co/rest/v1`

Every request has the header `apikey: <publishable key>`.

| Method | Endpoint | Used for |
|---|---|---|
| GET | `/categories?select=*` | list of categories |
| POST | `/categories` | add a category |
| GET | `/tasks?select=*,categories(name)` | tasks together with category names |
| GET | `/tasks?category_id=eq.1` | tasks from one category |
| GET | `/tasks?completed=eq.false` | incomplete tasks |
| POST | `/tasks` | add a task |
| PATCH | `/tasks?id=eq.1` | update a task (title, description, category or completed) |
| DELETE | `/tasks?id=eq.1` | delete a task |

Filters can be combined, for example incomplete tasks from category 1:
`/tasks?select=*,categories(name)&category_id=eq.1&completed=eq.false`

### Examples (curl)

```
curl "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/categories?select=*" -H "apikey: KEY"
```

```
curl -X POST "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/categories" -H "apikey: KEY" -H "Content-Type: application/json" -H "Prefer: return=representation" -d "{\"name\":\"Sport\"}"
```

```
curl "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/tasks?select=*,categories(name)" -H "apikey: KEY"
```

```
curl "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/tasks?category_id=eq.1" -H "apikey: KEY"
```

```
curl "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/tasks?completed=eq.false" -H "apikey: KEY"
```

```
curl -X PATCH "https://jbcyidbavxxnxourycqh.supabase.co/rest/v1/tasks?id=eq.1" -H "apikey: KEY" -H "Content-Type: application/json" -H "Prefer: return=representation" -d "{\"category_id\":2}"
```

## How to run

1. Create a Supabase project and run `database.sql` in the SQL Editor.
2. Put the project URL and the publishable key into `config.json`.
3. `config.json` is loaded with `fetch`, so the page must be opened through a web server:
   ```
   python -m http.server 8000
   ```
   and then open http://localhost:8000/

## Pull Requests

- Partner's PR merged into my repository (statistics page, student 79831): https://github.com/vistula-team-project-79836/vistula-task-manager-extended/pull/1
- My PR merged into my partner's repository (statistics page, student 79836): https://github.com/vistula-team-project-79831/vistula-task-manager-extended/pull/1
