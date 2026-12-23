# AeroOpt AI ✈️

### Multi-Tenant Aviation Resource Intelligence & Administration Platform

\<p align="center">   \<strong>A centralized platform for aviation resource visibility, administrative workflows, and organization-level data management.\</strong> \</p>

\<p align="center">   \<a href="[https://aeroopt-ai-frontend.onrender.com/](https://aeroopt-ai-frontend.onrender.com/)">Live Demo\</a> •   \<a href="[https://github.com/YashT9307/AeroOpt-AI](https://github.com/YashT9307/AeroOpt-AI)">GitHub Repository\</a> \</p>

---

## Overview

**AeroOpt AI** is a full-stack aviation resource-intelligence platform designed to organize and manage administrative aviation data through a centralized web application.

The platform brings together fleet records, crew information, maintenance tracking, inventory visibility, notifications, analytics, and governance workflows.

It follows a **multi-organization architecture**, where each aviation organization operates within its own data boundary and users access features according to their assigned roles.

The application is also available as an installable **Progressive Web App (PWA)**, providing an app-like experience across supported devices.

> **Important:** AeroOpt AI is an academic/software demonstration project. It uses synthetic, non-operational administrative aviation data. It is not connected to live aviation or military infrastructure and must not be used for real-world operational decisions.

---

## Key Features

### 1. Multi-Organization Architecture

- Organization-level data separation.
- Separate organization onboarding and approval workflow.
- Organization-specific users and resource records.
- Platform-level administration for organization review and approval.

### 2. Role-Based Access Control

The platform supports the following roles:

| Role                 | Responsibility                                      |
| -------------------- | --------------------------------------------------- |
| `system_admin`       | Platform-level organization onboarding and approval |
| `organization_admin` | Organization-level administration                   |
| `data_manager`       | Resource and administrative data management         |
| `analyst`            | Dashboard and analytical visibility                 |
| `auditor`            | Governance and audit visibility                     |
| `viewer`             | Read-only access                                    |

Access to protected resources is controlled through backend authorization.

### 3. Aviation Resource Management

The application provides dedicated areas for:

- **Fleet Management** — Aircraft records and availability information.
- **Crew Management** — Crew records and availability tracking.
- **Maintenance Management** — Maintenance records and status visibility.
- **Inventory Management** — General inventory and stock monitoring.

### 4. Dashboard & Analytics

- Centralized resource overview.
- Fleet, crew, maintenance, and inventory summaries.
- Operational status indicators.
- Critical and warning alert visibility.
- Analytical charts and reporting views.

### 5. Notifications & Alerts

- Notifications for administrative and resource-related events.
- Alerts for unavailable aircraft.
- Overdue maintenance visibility.
- Delayed maintenance indicators.
- Low-inventory alerts.

### 6. Governance & Audit

- Governance and approval workflows.
- Organization-scoped administrative records.
- Audit event tracking.
- Audit-chain integrity verification support.

### 7. Authentication & Security

- JWT-based access authentication.
- HTTP-only refresh-cookie sessions.
- Password hashing.
- Role-based API authorization.
- Request validation using Zod.
- Security middleware and API rate limiting.
- Environment-based configuration for secrets.

### 8. Progressive Web App (PWA)

- Installable web application.
- Web app manifest.
- Service worker support.
- Standalone app display mode.
- Responsive interface for desktop and mobile devices.

*Offline availability is limited to resources cached by the service worker. Live API data and backend operations require connectivity.*

---

## Technology Stack

| Layer              | Technologies                      |
| ------------------ | --------------------------------- |
| Frontend           | React 18, TypeScript              |
| Build Tool         | Vite                              |
| Routing            | React Router                      |
| UI & Styling       | Tailwind CSS, Lucide React        |
| Charts             | Recharts                          |
| API Communication  | Axios                             |
| Backend            | Node.js, Express, TypeScript      |
| Database           | MongoDB, Mongoose                 |
| Validation         | Zod                               |
| Authentication     | JWT, bcryptjs, HTTP-only cookies  |
| Email              | Nodemailer                        |
| PWA                | Vite PWA Plugin                   |
| Additional Service | FastAPI / Python service scaffold |

---

## System Architecture

```text
                 USER
                  |
                  v
        React + TypeScript Client
             (Vite / PWA)
                  |
                  | REST API
                  v
        Express + TypeScript API
                  |
          Authentication
          Authorization
          Validation
          Business Logic
          Audit Workflows
                  |
                  v
              MongoDB
```

The repository also contains an AI-service scaffold intended for future analytics and model-related development. It should not be interpreted as a completed predictive AI engine.

---

## Project Structure

```text
AeroOpt-AI/
│
├── ai-service/
│   └── Python / FastAPI service scaffold
│
├── client/
│   ├── public/
│   └── src/
│       ├── components/
│       ├── pages/
│       ├── services/
│       └── ...
│
├── server/
│   └── src/
│       ├── config/
│       ├── middleware/
│       ├── models/
│       ├── routes/
│       ├── services/
│       └── scripts/
│
├── docs/
│   ├── architecture.md
│   ├── database-design.md
│   ├── security-design.md
│   ├── phase-2-api.md
│   └── phase-2-setup.md
│
├── .env.example
├── package.json
├── package-lock.json
└── README.md
```

---

## Getting Started

### Prerequisites

Make sure the following are installed:

- Node.js 20.19 or newer
- npm 10 or newer
- MongoDB Atlas account or local MongoDB installation
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/YashT9307/AeroOpt-AI.git

cd AeroOpt-AI
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create your local environment file:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

Configure the required values in `.env`:

```env
NODE_ENV=development
PORT=5000

CLIENT_ORIGIN=http://localhost:5173

MONGODB_URI=mongodb://127.0.0.1:27017/aeroopt_ai

JWT_ACCESS_SECRET=your_long_random_access_secret
JWT_REFRESH_SECRET=your_different_long_random_refresh_secret

AI_SERVICE_URL=http://127.0.0.1:8000

SEED_ADMIN_EMAIL=admin@aeroopt.local
SEED_ADMIN_PASSWORD=your_unique_secure_password
```

Generate independent JWT secrets and use a unique password for local setup.

**Never commit your `.env` file or expose credentials publicly.**

### 4. Seed the Database

```bash
npm run seed
```

The seed command runs the server's initial seed script. Organization-specific demonstration data can be initialized separately using the relevant organization seed workflow.

### 5. Start the Application

Start both frontend and backend together:

```bash
npm run dev
```

Alternatively, start them in separate terminals:

**Backend**

```bash
npm run dev:server
```

**Frontend**

```bash
npm run dev:client
```

### 6. Open the Application

| Service              | URL                                                                  |
| -------------------- | -------------------------------------------------------------------- |
| Frontend             | [http://localhost:5173](http://localhost:5173)                       |
| Backend Health Check | [http://localhost:5000/api/health](http://localhost:5000/api/health) |

---

## Build & Type Checking

Build both workspaces:

```bash
npm run build
```

Run TypeScript checks:

```bash
npm run typecheck
```

These commands run the server and client workspace build/type-check scripts.

---

## Deployment

The frontend has a live demonstration deployment:

**Live Application:**
[https://aeroopt-ai-frontend.onrender.com/](https://aeroopt-ai-frontend.onrender.com/)

The repository is structured as separate client and server workspaces. Deployment requires configuring the frontend API URL, backend environment variables, database connection, and permitted client origin for the target hosting environment.

---

## Current Scope & Limitations

AeroOpt AI is an evolving academic and software engineering project.

The current implementation focuses on administrative resource management, organization-level access control, dashboard visibility, notifications, and governance workflows.

The following should not be assumed to be completed capabilities:

- Production-certified aviation systems integration.
- Live aircraft or flight telemetry.
- Validated predictive maintenance models.
- Fully implemented AI/ML prediction endpoints.
- Completed scenario simulation engine.
- Production-grade aviation decision support.
- Offline execution of live backend operations.

The Python/FastAPI AI service is currently a scaffold for further development.

All demonstration data is synthetic. The platform does not implement weapons management, combat mission planning, tactical targeting, or live military-system integration.

---

## Future Development

Potential areas for further development include:

- Expanded AI/ML analytics and model integration.
- Advanced resource forecasting.
- Scenario-based administrative simulations.
- Additional reporting and export capabilities.
- Automated integration and end-to-end testing.
- Further deployment and security hardening.

---

## Author

**Yash Telute**

GitHub: [https://github.com/YashT9307](https://github.com/YashT9307)

---

## License

Refer to the repository for licensing information.

---

\<p align="center">
&#x20; \<strong>AeroOpt AI\</strong>\<br/>
&#x20; Bringing aviation administrative resources, analytics, and governance into one centralized platform.
\</p>
