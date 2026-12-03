# EventHive Backend API

A modular, scalable backend platform for managing community events, ticket reservations with seat-count inventory, and role-based event organization built with **Node.js**, **Express**, **TypeScript**, and **PostgreSQL**.

---

## Live Links & Resources

- **Live Deployment:** [https://eventhive-backend-alpha.vercel.app/](https://eventhive-backend-alpha.vercel.app/)
- **GitHub Repository:** [https://github.com/foysal41/eventhive-backend.git](https://github.com/foysal41/eventhive-backend.git)

### Technical Interview Video Explanations
- **JWT Authentication Flow:** [Watch Video (Google Drive)](https://drive.google.com/file/d/1-qnzND40qAZwiG5FNek1ojv4bDJBvJEi/view?usp=sharing)
- **PostgreSQL Connection Pooling (`pg.Pool`):** [Watch Video (Google Drive)](https://drive.google.com/file/d/1z9acb2p8gkhxo7FGJ6q9UR0iqr3BHO-i/view?usp=sharing)

---

## Technology Stack

- **Runtime:** Node.js (LTS)
- **Language:** TypeScript (`strict: true`)
- **Framework:** Express.js (v5)
- **Database:** PostgreSQL with native `pg` (`Pool`) and parameterized raw SQL queries (`$1`, `$2`, ...)
- **Authentication & Security:** JSON Web Tokens (`jsonwebtoken`) & `bcrypt` password hashing
- **Architecture:** Feature-based modular architecture with centralized error handling (`AppError`) and standardized API responses (`sendResponse`)

---

## Project Folder Structure

```text
eventhive-backend/
├── README.md
├── package.json
├── tsconfig.json
└── src/
    ├── app.ts                          # Express app setup, middlewares & root routes
    ├── server.ts                       # Server entry point & DB initialization
    ├── config/
    │   └── index.ts                    # Environment variables & configuration
    ├── db/
    │   └── index.ts                    # PostgreSQL connection pool & table schemas
    ├── middlewares/
    │   ├── auth.middleware.ts          # JWT verification & role-based access control
    │   ├── globalErrorHandler.ts       # Centralized error-handling middleware
    │   ├── logger.middleware.ts        # HTTP request logger
    │   └── index.d.ts                  # Express Request type extensions (req.user)
    ├── utils/
    │   ├── AppError.ts                 # Custom operational error class
    │   └── sendResponse.ts             # Standardized JSON response helper
    └── modules/
        ├── auth/
        │   ├── auth.interface.ts
        │   ├── auth.route.ts
        │   ├── auth.controller.ts
        │   ├── auth.service.ts
        │   └── auth.repository.ts
        ├── events/
        │   ├── event.interface.ts
        │   ├── event.route.ts
        │   ├── event.controller.ts
        │   └── event.service.ts
        └── bookings/
            ├── bookings.interface.ts
            ├── booking.route.ts
            ├── booking.controller.ts
            └── booking.service.ts
```

---

## Database Schema Overview

1. **`users`**: Stores registered accounts (`id`, `name`, `email`, `password`, `role` [`attendee` | `organizer`], `created_at`, `updated_at`).
2. **`events`**: Stores event details and seat inventory (`id`, `title`, `description`, `category`, `date`, `location`, `total_seats`, `available_seats`, `price`, `organizer_id`, `created_at`, `updated_at`).
3. **`bookings`**: Tracks ticket reservations (`id`, `event_id`, `attendee_id`, `tickets_booked`, `total_price`, `status` [`confirmed` | `cancelled`], `created_at`, `updated_at`).

---

## Local Setup & Installation

### 1. Clone the Repository
```bash
git clone https://github.com/foysal41/eventhive-backend.git
cd eventhive-backend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Configure Environment Variables
Create a `.env` file in the root directory based on the configuration in `src/config/index.ts`:

```env
PORT=8000
DATABASE_URL_POOLED=postgresql://user:password@host:5432/eventhive?sslmode=require
JWT_SECRET=your_super_secret_jwt_key
JWT_EXPIRES_IN=7d
```

### 4. Run the Application
```bash
# Development mode
npm run dev

# Build for production
npm run build
npm start
```

---

## Authentication & Authorization

- Protected endpoints require a valid JWT token passed via the `Authorization` header:
  - `Authorization: Bearer <JWT_TOKEN>` or `Authorization: <JWT_TOKEN>`
- **Roles:**
  - **`attendee`**: Browse/search events, book tickets, view own bookings, and cancel own bookings.
  - **`organizer`**: All attendee permissions (except booking their own events), plus creating, updating, and deleting their own events.

---

## API Endpoints Documentation

### Base URL
- **Local:** `http://localhost:8000/api/v1`
- **Production:** `https://eventhive-backend-alpha.vercel.app/api/v1`

### 1. Authentication Module (`/api/v1/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/signup` | Public | Register a new user (`attendee` or `organizer`) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user and return JWT token |

#### Example: Register User (`POST /api/v1/auth/signup`)
```json
{
  "name": "Sarah Connor",
  "email": "sarah@eventhive.com",
  "password": "securePassword123",
  "role": "organizer"
}
```

#### Example: Login (`POST /api/v1/auth/login`)
```json
{
  "email": "sarah@eventhive.com",
  "password": "securePassword123"
}
```

---

### 2. Events Module (`/api/v1/events`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/events` | Organizer | Create a new event (`available_seats` initialized to `total_seats`) |
| `GET` | `/api/v1/events` | Public | Retrieve all events (supports optional `?search=` query) |
| `GET` | `/api/v1/events/:id` | Public | Retrieve single event details along with organizer info |
| `PATCH` | `/api/v1/events/:id` | Organizer (Owner) | Update event fields and recalculate `available_seats` |
| `DELETE` | `/api/v1/events/:id` | Organizer (Owner) | Delete event (blocked if confirmed bookings exist) |

#### Example: Create Event (`POST /api/v1/events`)
```json
{
  "title": "TypeScript Advanced Architecture",
  "description": "Deep dive into enterprise TS patterns and modular design.",
  "category": "tech",
  "date": "2026-12-10T10:00:00.000Z",
  "location": "Dhaka Tech Hub",
  "total_seats": 50,
  "price": 1500.00
}
```

---

### 3. Bookings Module (`/api/v1/bookings`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/bookings` | Authenticated | Book tickets for an event with concurrency-safe seat updates |
| `GET` | `/api/v1/bookings` | Authenticated | Get booking history for the logged-in user |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Booking Owner | Cancel a confirmed booking and restore `available_seats` |

#### Example: Book Tickets (`POST /api/v1/bookings`)
```json
{
  "event_id": 1,
  "tickets_booked": 2
}
```

---

## Standard Response Format

### Success Response
```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

### Error Response
```json
{
  "success": false,
  "message": "Error description",
  "errors": [
    {
      "field": "tickets_booked",
      "message": "Must be at least 1"
    }
  ]
}
```
