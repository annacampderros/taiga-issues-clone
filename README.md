# Taiga Issues Clone

A full-stack web application that recreates the **Issues module of [Taiga](https://taiga.io/)**, the agile project-management tool.

Built as the team project for **Web Application Architecture (ASW)** at the Barcelona School of Informatics (FIB – UPC), Spring 2026, over three Scrum sprints.

## Features

- Sign-in with Google (OAuth 2.0)
- Create, edit, delete and self-assign issues
- Bulk insert of issues from text
- Search, filters (status, assignee, tags) and sorting
- Assignees, watchers and deadlines
- Comments and file attachments (Google Cloud Storage)
- Tags and configurable settings (statuses, priorities, types…)
- Activity history for each issue
- User profiles with statistics, and a dashboard of assigned/watched issues
- REST API secured with per-user API keys and documented with OpenAPI/Swagger
- Single-page React client consuming the API

## Tech stack

| Layer | Technologies |
|---|---|
| Backend | Python, Django 4.2, Django REST Framework, django-allauth |
| API | REST (Richardson maturity level 2), API key authentication, OpenAPI / Swagger |
| Frontend | React 19, Vite, React Router, Axios |
| Data & storage | PostgreSQL (Neon), Google Cloud Storage |
| Deployment | Render (Gunicorn + WhiteNoise) |
| Process | Scrum (3 sprints) managed in Taiga, Git & GitHub |

## How it evolved

The project was developed in three sprints, each building on the previous one:

| Sprint | What we built |
|---|---|
| 1 | Server-rendered Django web application (templates) with all the issue-tracking features |
| 2 | REST API with Django REST Framework, API key authentication and OpenAPI documentation |
| 3 | React single-page application consuming the API (final version, this repository) |

## Running locally

**Backend**

```bash
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env              # fill in your own values
python manage.py migrate
python manage.py runserver
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                       # set VITE_API_URL in frontend/.env
```

Required environment variables (see `.env.example`): `SECRET_KEY`, `DATABASE_URL`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GCP_JSON_CREDENTIALS`.

## My contribution

**Sprint 1 – Django web application**
- Built the basic Issues page and the issue creation flow, including file attachments.
- Implemented bulk insert of issues: the input interface and the text processing that generates the issues.
- Implemented search, filters and column re-ordering on the issue list.
- Added issue tags.

**Sprint 2 – REST API**
- Designed and implemented API key authentication: per-user key generation (model and migration), a validation middleware, and protection of the write endpoints (POST, PUT, DELETE).
- Implemented the core issue CRUD endpoints: `GET /issues`, `POST /issues`, `GET /issues/{id}`, `PUT /issues/{id}`, `DELETE /issues/{id}`.
- Implemented the bulk insert endpoint (`POST /issues/bulk`) and defined its JSON format.
- Implemented the user profile endpoints (`GET /users/{id}`, `GET /me`, `PUT /me`) and their JSON serialization.
- Set up the base OpenAPI specification (`api.yml`) and documented these endpoints in Swagger, including the API key security scheme.

**Sprint 3 – React single-page application**
- Set up the SPA: routing, HTTP client for the REST API and environment configuration.
- Implemented user selection and API key authentication, with the key injected automatically into every request, plus user switching and logout.
- Built the issues screen: list, detail view, navigation between issues, pagination, loading and error states, and a responsive layout.
- Implemented search, sorting and filters (status, assignee, tags), synced with the URL query parameters and adapted to mobile.
- Integrated bulk insert with default values.
- Built the user profile: own profile view and edit form, other users' profiles, and user statistics.

## Team

- Laura Adell Caballero
- Aïda Calaff i Canalias
- Anna Campderrós Gallardo
- Jordi Martí Trisan
