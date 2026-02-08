# TaskFlow - Collaborative Task Management System

A full-stack, real-time task management application that works on Web, Desktop (Mac/Windows), and Mobile (iOS/Android).

## 🚀 Features

- ✅ **Multi-platform Support**: Works on Web, Mac, Windows, iOS, and Android
- ✅ **Real-time Collaboration**: See updates instantly with WebSocket integration
- ✅ **Workspace Management**: Create multiple workspaces and invite team members
- ✅ **Task Management**: Create, edit, assign, and track tasks with different statuses
- ✅ **Status Tracking**: Todo, In Progress, Review, Done
- ✅ **Priority Levels**: Low, Medium, High, Urgent
- ✅ **Comments**: Discuss tasks with your team
- ✅ **Responsive Design**: Works seamlessly on all screen sizes
- ✅ **Progressive Web App**: Install on any device like a native app
- ✅ **Authentication**: Secure user registration and login

## 📋 Tech Stack

### Backend
- **Node.js** + **Express**: RESTful API server
- **PostgreSQL**: Relational database
- **Socket.IO**: Real-time WebSocket communication
- **JWT**: Authentication
- **bcryptjs**: Password hashing

### Frontend
- **React 18**: UI framework
- **Vite**: Build tool
- **Tailwind CSS**: Styling
- **Zustand**: State management
- **React Router**: Navigation
- **Socket.IO Client**: Real-time updates
- **Axios**: HTTP client

## 🛠️ Installation & Setup

### Prerequisites

Make sure you have these installed:
- **Node.js** (v18 or higher)
- **PostgreSQL** (v14 or higher)
- **npm** or **yarn**

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app
```

### 2. Database Setup

**On your Linux VPS:**

```bash
# Install PostgreSQL (if not already installed)
sudo apt update
sudo apt install postgresql postgresql-contrib

# Start PostgreSQL
sudo systemctl start postgresql
sudo systemctl enable postgresql

# Create database and user
sudo -u postgres psql

# In PostgreSQL shell:
CREATE DATABASE taskflow_db;
CREATE USER taskflow_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE taskflow_db TO taskflow_user;
\q
```

### 3. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env with your database credentials
nano .env
```

**Update `.env` with your database credentials:**

```env
PORT=5000
NODE_ENV=production
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskflow_db
DB_USER=taskflow_user
DB_PASSWORD=your_secure_password
JWT_SECRET=generate_a_random_secret_key_here
JWT_EXPIRE=7d
CORS_ORIGINS=http://localhost:3000,https://your-domain.com
```

**Initialize the database:**

```bash
npm run init-db
```

**Start the backend:**

```bash
# Development mode
npm run dev

# Production mode
npm start
```

The API will be running on `http://localhost:5000`

### 4. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Create .env file
cp .env.example .env

# Edit .env if needed
nano .env
```

**Update `.env` for production:**

```env
VITE_API_URL=https://your-domain.com/api
VITE_SOCKET_URL=https://your-domain.com
```

**Start the frontend:**

```bash
# Development mode
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

The app will be running on `http://localhost:3000`

## 🚀 Deployment on Linux VPS

### 1. Install Required Software

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Install Nginx
sudo apt install nginx

# Install PM2 (process manager)
sudo npm install -g pm2
```

### 2. Set Up the Application

```bash
# Clone your repository
cd /var/www
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app

# Set up backend
cd backend
npm install --production
cp .env.example .env
nano .env  # Update with production credentials
npm run init-db

# Set up frontend
cd ../frontend
npm install
npm run build
```

### 3. Configure PM2

```bash
# Start backend with PM2
cd /var/www/taskflow-app/backend
pm2 start server.js --name taskflow-backend

# Save PM2 configuration
pm2 save

# Set PM2 to start on system boot
pm2 startup
# Follow the command output instructions
```

### 4. Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/taskflow
```

**Add this configuration:**

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend
    location / {
        root /var/www/taskflow-app/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    # Backend API
    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # WebSocket
    location /socket.io {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

**Enable the site:**

```bash
sudo ln -s /etc/nginx/sites-available/taskflow /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 5. Set Up SSL with Let's Encrypt

```bash
# Install Certbot
sudo apt install certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d your-domain.com

# Auto-renewal is set up automatically
```

### 6. Configure Firewall

```bash
sudo ufw allow 'Nginx Full'
sudo ufw allow OpenSSH
sudo ufw enable
```

## 📱 Installing on Different Platforms

### Web (All Platforms)
Just visit `https://your-domain.com` in any browser!

### iOS/Android (PWA)
1. Open the app in Safari (iOS) or Chrome (Android)
2. Tap the share/menu button
3. Select "Add to Home Screen"
4. The app will install like a native app!

### Mac/Windows Desktop
1. Open the app in Chrome or Edge
2. Look for the install icon in the address bar
3. Click "Install"
4. The app will be installed as a desktop application

## 📦 Building Native Apps (Optional)

If you want true native apps instead of PWA:

### Using React Native (Recommended)

```bash
# Install React Native CLI
npm install -g react-native-cli

# Create new React Native project
npx react-native init TaskFlowMobile
cd TaskFlowMobile

# Copy your API logic and rebuild UI for mobile
# This requires additional setup - see React Native docs
```

### Using Electron (Desktop)

```bash
# Install Electron
npm install -g electron

# Use Electron Builder
# See: https://www.electron.build/
```

## 🔧 Configuration

### Environment Variables

**Backend (.env)**
- `PORT`: Server port (default: 5000)
- `DB_HOST`: PostgreSQL host
- `DB_PORT`: PostgreSQL port
- `DB_NAME`: Database name
- `DB_USER`: Database user
- `DB_PASSWORD`: Database password
- `JWT_SECRET`: Secret key for JWT tokens
- `CORS_ORIGINS`: Allowed origins (comma-separated)

**Frontend (.env)**
- `VITE_API_URL`: Backend API URL
- `VITE_SOCKET_URL`: WebSocket server URL

## 🧪 Testing

```bash
# Backend
cd backend
npm test

# Frontend
cd frontend
npm test
```

## 📚 API Documentation

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login user

### Workspaces
- `GET /api/workspaces` - Get all workspaces
- `POST /api/workspaces` - Create workspace
- `GET /api/workspaces/:id` - Get workspace by ID
- `GET /api/workspaces/:id/members` - Get workspace members
- `POST /api/workspaces/:id/invite` - Invite member

### Tasks
- `GET /api/tasks/workspace/:workspaceId` - Get tasks for workspace
- `POST /api/tasks` - Create task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task
- `GET /api/tasks/:id/comments` - Get task comments
- `POST /api/tasks/:id/comments` - Add comment

## 🔄 Updating the Application

```bash
cd /var/www/taskflow-app

# Pull latest changes
git pull origin main

# Update backend
cd backend
npm install
pm2 restart taskflow-backend

# Update frontend
cd ../frontend
npm install
npm run build

# Reload Nginx
sudo systemctl reload nginx
```

## 🐛 Troubleshooting

### Database Connection Issues
- Check PostgreSQL is running: `sudo systemctl status postgresql`
- Verify credentials in `.env` file
- Ensure database exists: `sudo -u postgres psql -l`

### Port Already in Use
```bash
# Find process using port 5000
sudo lsof -i :5000
# Kill the process
sudo kill -9 <PID>
```

### WebSocket Connection Failed
- Check firewall settings
- Ensure Nginx is properly configured for WebSocket
- Verify CORS_ORIGINS includes your frontend URL

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

MIT License - see LICENSE file for details

## 🆘 Support

For issues and questions:
- Open an issue on GitHub
- Email: support@taskflow.com

## 🎉 Acknowledgments

Built with modern web technologies and love for productivity!
