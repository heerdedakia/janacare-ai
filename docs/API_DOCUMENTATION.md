# JanaCare AI — REST API Documentation

Base URL: `http://localhost:5000/api`

## Health & Stats
- `GET /health` — Service health & active database mode (`mongodb_atlas` or `sqlite_fallback`)
- `GET /dashboard/public-stats` — Public platform summary counts

## Authentication
- `POST /auth/register` — Register a new citizen account (`full_name`, `email`, `password`, `phone`, `locality`, `preferred_language`)
- `POST /auth/login` — Authenticate and receive JWT token (`email`, `password`)
- `GET /auth/me` — Retrieve authenticated user profile *(Bearer token required)*
- `PUT /auth/profile` — Update user profile preferences *(Bearer token required)*

## Hospitals & AI
- `GET /hospitals` — Search/filter hospitals (`search`, `department`, `facility`, `category`, `locality`, `lat`, `lng`, `sort_by`, `available_only`)
- `GET /hospitals/<id>` — Full hospital details, departments, ML wait estimates, facilities, reviews
- `POST /hospitals/recommend` — AI NLP hospital recommendation (`query`, `lat`, `lng`, `service`, `limit`)
- `POST /hospitals/wait-time/predict` — ML wait-time prediction (`hospital_category`, `department`, `booked_count`, `daily_capacity`)
- `POST /hospitals/<id>/favourite` — Toggle favourite hospital *(Auth required)*
- `POST /hospitals/<id>/reviews` — Submit citizen feedback *(Auth required)*

## Appointments (Prototype)
- `GET /appointments/slots` — Fetch OPD slots (`hospital_id`, `department_id`, `date`)
- `POST /appointments` — Book OPD slot atomically with double-booking prevention *(Auth required)*
- `GET /appointments/my` — List current user's appointments *(Auth required)*
- `POST /appointments/<id>/cancel` — Cancel appointment & release slot *(Auth required)*

## Schemes, Reminders & Notifications
- `GET /schemes` — List/filter schemes (`search`, `category`, `status`, `location`, `eligibility`, `free_only`)
- `GET /schemes/<id>` — Scheme details + eligibility + saved status
- `POST /schemes/<id>/save` — Save/unsave scheme *(Auth required)*
- `GET /schemes/saved` — List saved schemes *(Auth required)*
- `GET /reminders` | `POST /reminders` | `PUT /reminders/<id>` | `DELETE /reminders/<id>` *(Auth required)*
- `GET /notifications` | `POST /notifications/read` *(Auth required)*

## Multilingual AI Assistant
- `POST /assistant/chat` — Conversational guidance in `en`, `kn`, or `hi` (`message`, `language`, `lat`, `lng`)

## Citizen & Admin Operations
- `GET /dashboard/citizen` — Personalized citizen dashboard payload *(Auth required)*
- `GET /admin/analytics` — Aggregated operational analytics *(Admin role required)*
- `POST /admin/hospitals` | `PUT /admin/hospitals/<id>` | `DELETE /admin/hospitals/<id>` *(Admin required)*
- `POST /admin/schemes` | `PUT /admin/schemes/<id>` | `DELETE /admin/schemes/<id>` *(Admin required)*
- `GET /admin/appointments` | `PUT /admin/appointments/<id>/status` | `POST /admin/slots` *(Admin required)*
