# Clueso Clone - Backend API

Node.js + Express + PostgreSQL backend for Clueso clone.

## Setup

1. Install PostgreSQL
2. Create database: `createdb clueso_clone`
3. Run schema: `psql clueso_clone < scripts/setup-database.sql`
4. Copy `.env.example` to `.env` and fill in values
5. Install dependencies: `npm install`
6. Start server: `npm run dev`

## API Endpoints

### Authentication
- POST /api/auth/signup - Create account
- POST /api/auth/signin - Login

### Projects
- GET /api/projects - List projects
- POST /api/projects - Create project
- GET /api/projects/:id - Get project
- PUT /api/projects/:id - Update project
- DELETE /api/projects/:id - Delete project

### AI Services
- POST /api/ai/enhance-transcript
- POST /api/ai/generate-steps
- POST /api/ai/generate-voiceover

## Tech Stack

- Node.js & Express
- PostgreSQL
- JWT Authentication
- Bcrypt for password hashing
- Multer for file uploads