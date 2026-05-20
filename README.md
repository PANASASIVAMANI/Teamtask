# 🚀 TeamTask – Team Task Manager

A full-stack collaborative task management web application built with React, Node.js, Express, and MongoDB.

[![Live Demo](https://img.shields.io/badge/Live-Demo-6366f1?style=for-the-badge)](https://your-app.railway.app)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/yourusername/teamtask)

---

## ✨ Features

- 🔐 **JWT Authentication** – Secure signup/login with token-based sessions
- 📁 **Project Management** – Create projects, add/remove members, assign roles
- ✅ **Task Management** – Create, assign, update tasks with priority & due dates
- 🗂️ **Kanban Board** – Visual task management with drag-friendly column layout
- 📊 **Dashboard** – Charts, stats, overdue alerts, team workload overview
- 👥 **Role-Based Access** – Admin (full control) vs Member (view & update own tasks)
- 📱 **Fully Responsive** – Mobile-friendly design

---

## 🛠️ Tech Stack

| Layer      | Technology                        |
|------------|-----------------------------------|
| Frontend   | React 18, Vite, React Router DOM  |
| Styling    | Vanilla CSS (custom design system)|
| Charts     | Recharts                          |
| HTTP       | Axios + TanStack React Query      |
| Backend    | Node.js, Express.js               |
| Database   | MongoDB Atlas + Mongoose          |
| Auth       | JWT (jsonwebtoken) + bcryptjs     |
| Deployment | Railway                           |

---

## 📦 Project Structure

```
teamtask/
├── backend/
│   ├── models/          # Mongoose schemas (User, Project, Task)
│   ├── routes/          # Express REST API routes
│   ├── middleware/       # JWT auth, role checks
│   ├── server.js        # App entry point
│   └── .env.example
│
├── frontend/
│   ├── src/
│   │   ├── contexts/    # AuthContext (JWT state)
│   │   ├── lib/         # Axios API client
│   │   ├── pages/       # Dashboard, Projects, Tasks, Auth
│   │   └── components/  # Layout, Sidebar
│   └── vite.config.js
└── README.md
```

---

## 🚀 Local Setup

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (free tier)

### 1. Clone the repo
```bash
git clone https://github.com/yourusername/teamtask.git
cd teamtask
```

### 2. Backend setup
```bash
cd backend
npm install
cp .env.example .env
# Edit .env with your MongoDB URI and JWT secret
npm run dev
```

### 3. Frontend setup
```bash
cd frontend
npm install
# Edit .env with VITE_API_URL=http://localhost:5000/api
npm run dev
```

App runs at `http://localhost:5173`

---

## 🌐 Deployment (Railway)

### Backend
1. Go to [railway.app](https://railway.app) → New Project → Deploy from GitHub
2. Select `backend/` as root directory
3. Add environment variables:
   ```
   MONGODB_URI=mongodb+srv://...
   JWT_SECRET=your_random_secret
   NODE_ENV=production
   FRONTEND_URL=https://your-frontend.railway.app
   ```

### Frontend
1. New Railway service → Select `frontend/` directory
2. Add environment variable:
   ```
   VITE_API_URL=https://your-backend.railway.app/api
   ```
3. Build command: `npm run build`
4. Start command: `npx serve dist -s -l 3000`

---

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register new user |
| POST | `/api/auth/login` | Login, get JWT token |
| GET  | `/api/auth/me` | Get current user |

### Projects
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/projects` | List user's projects |
| POST | `/api/projects` | Create project |
| GET | `/api/projects/:id` | Get project + tasks |
| PUT | `/api/projects/:id` | Update project (Admin) |
| DELETE | `/api/projects/:id` | Delete project (Admin) |
| POST | `/api/projects/:id/members` | Add member (Admin) |
| DELETE | `/api/projects/:id/members/:uid` | Remove member (Admin) |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/tasks?project=:id` | Get project tasks |
| POST | `/api/tasks` | Create task (Admin) |
| PUT | `/api/tasks/:id` | Update task |
| DELETE | `/api/tasks/:id` | Delete task (Admin) |

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard` | Full analytics summary |

---

## 🔐 Role-Based Access

| Action | Admin | Member |
|--------|-------|--------|
| Create/edit/delete tasks | ✅ | ❌ |
| Update task status | ✅ | ✅ (own tasks) |
| Add/remove members | ✅ | ❌ |
| View all project tasks | ✅ | ❌ (own only) |
| View dashboard | ✅ | ✅ |

---

## 👨‍💻 Author

Built with ❤️ for the Full-Stack Coding Assignment.
