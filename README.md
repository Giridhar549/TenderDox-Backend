# TenderDox Backend

This repository contains the backend service and background worker system for the **TenderDox** platform.

## Features
- **REST APIs**: Built with Node.js, Express, and TypeScript.
- **Authentication**: JWT-based security with Role-Based Access Control (RBAC) supporting `ADMIN`, `REVIEWER`, and `BIDDER` roles.
- **PostgreSQL Database**: Modeled cleanly with Prisma ORM.
- **S3 Uploads**: File uploads integrated via Multer and AWS S3, with a local filesystem fallback directory for easy offline development.
- **Background Queues & Workers**: Robust message queuing powered by Redis and BullMQ to handle computationally heavy processing like document checks and notifications asynchronously.

---

## Tech Stack
- **Runtime**: Node.js
- **Language**: TypeScript
- **Framework**: Express.js
- **Database**: PostgreSQL (using Prisma ORM)
- **Queue System**: Redis & BullMQ
- **Upload Storage**: AWS S3 (via `@aws-sdk/client-s3`) / Local storage fallback
- **Testing**: Jest & Supertest

---

## Getting Started

### 1. Prerequisites
Ensure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (v18+)
- [Docker](https://www.docker.com/) (to run Postgres & Redis locally)

### 2. Environment Configuration
Copy the `.env.example` file to `.env`:
```bash
cp .env.example .env
```
The default values in `.env` are configured to connect automatically to the dockerized services defined in `docker-compose.yml`.

### 3. Spin Up Infrastructure
Start the local PostgreSQL and Redis services via Docker Compose:
```bash
docker compose up -d
```

### 4. Install Dependencies
Install all package dependencies:
```bash
npm install
```

### 5. Run Database Migrations
Initialize the PostgreSQL database and run the Prisma migrations:
```bash
npx prisma migrate dev --name init
```

### 6. Start the Application

#### Start the API Server (Development):
```bash
npm run dev
```

#### Start the Background Worker (Development):
```bash
npm run worker
```

---

## API Documentation

### Auth Endpoints
- `POST /api/auth/signup` - Registers a new user. Default role is `BIDDER`.
- `POST /api/auth/login` - Authenticates user credentials and returns a JWT.
- `GET /api/auth/me` - Returns profile details of the currently authenticated user.

### Tender Endpoints
- `GET /api/tenders` - Retrieves list of all tenders.
- `GET /api/tenders/:id` - Retrieves detailed view of a tender including its documents.
- `POST /api/tenders` - Creates a new tender. *Requires ADMIN or REVIEWER role*.
- `POST /api/tenders/:id/documents` - Uploads a file (PDF, Word, or ZIP) and associates it with the tender. This automatically dispatches a background analysis job to the worker.

---

## Running Tests
Unit and integration tests are written in Jest and mock database and queue connections to run cleanly offline.

To run the test suite:
```bash
npm run test
```
