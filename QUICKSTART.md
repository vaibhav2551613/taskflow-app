# TaskFlow - Quick Start Guide

## 🚀 Get Running in 5 Minutes

### Option 1: Using Docker (Easiest - Recommended)

**Prerequisites:** Docker and Docker Compose installed

```bash
# 1. Clone the repository
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app

# 2. Set environment variables
cp .env.example .env
# Edit .env and set your passwords and secrets

# 3. Start everything with Docker
docker-compose up -d

# 4. Initialize the database
docker exec taskflow-backend node scripts/init-db.js

# 5. Open your browser
# Visit: http://localhost
```

That's it! The app is running. Create an account and start managing tasks.

### Option 2: Manual Setup (Full Control)

#### What You Need From Your VPS:
1. **PostgreSQL database credentials**
2. **A domain name** (optional but recommended)
3. **SSH access** to your VPS

---

## Step-by-Step Setup

### STEP 1: Prepare Your VPS

SSH into your VPS and run:

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 18
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt install -y nodejs

# Install PostgreSQL
sudo apt install -y postgresql postgresql-contrib

# Install process manager
sudo npm install -g pm2

# Install Nginx
sudo apt install -y nginx
```

### STEP 2: Set Up PostgreSQL Database

```bash
# Switch to postgres user
sudo -u postgres psql

# In PostgreSQL shell, run these commands:
CREATE DATABASE taskflow_db;
CREATE USER taskflow_user WITH PASSWORD 'YOUR_SECURE_PASSWORD_HERE';
GRANT ALL PRIVILEGES ON DATABASE taskflow_db TO taskflow_user;
\q
```

**✅ What I need from you:**
- Remember the password you set above - you'll need it later

### STEP 3: Clone and Set Up the Application

```bash
# Go to web directory
cd /var/www

# Clone the repository
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app
```

### STEP 4: Configure Backend

```bash
cd backend

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit the .env file
nano .env
```

**✅ What I need from you:**

Update these values in the `.env` file:

```env
DB_PASSWORD=YOUR_DATABASE_PASSWORD_FROM_STEP2
JWT_SECRET=GENERATE_A_RANDOM_STRING_HERE
CORS_ORIGINS=http://your-domain.com,https://your-domain.com
```

**To generate a random JWT secret:**
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Save and exit (Ctrl+X, then Y, then Enter)

### STEP 5: Initialize the Database

```bash
# Run database initialization
npm run init-db
```

You should see "✅ Database tables created successfully!"

### STEP 6: Start the Backend

```bash
# Start with PM2
pm2 start server.js --name taskflow-backend

# Make it start on server reboot
pm2 save
pm2 startup
# Follow the command it gives you
```

### STEP 7: Configure Frontend

```bash
cd ../frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env

# Edit it
nano .env
```

**✅ What I need from you:**

Update with your domain:

```env
VITE_API_URL=https://your-domain.com/api
VITE_SOCKET_URL=https://your-domain.com
```

**Build the frontend:**

```bash
npm run build
```

### STEP 8: Configure Nginx

```bash
sudo nano /etc/nginx/sites-available/taskflow
```

Paste this configuration (replace `your-domain.com` with your actual domain):

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        root /var/www/taskflow-app/frontend/dist;
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /socket.io {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

**Enable the site:**

```bash
# Create symbolic link
sudo ln -s /etc/nginx/sites-available/taskflow /etc/nginx/sites-enabled/

# Test configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### STEP 9: Set Up SSL (HTTPS)

```bash
# Install Certbot
sudo apt install -y certbot python3-certbot-nginx

# Get SSL certificate
sudo certbot --nginx -d your-domain.com
```

**✅ What I need from you:**
- Your email address (Certbot will ask)
- Agree to terms of service

### STEP 10: Configure Firewall

```bash
sudo ufw allow 'Nginx Full'
sudo ufw allow OpenSSH
sudo ufw enable
```

---

## 🎉 You're Done!

Visit `https://your-domain.com` and you should see TaskFlow!

1. **Create an account** (first user to register)
2. **Create a workspace** (like "My Team")
3. **Create your first task**
4. **Invite team members** by their email

---

## 📱 Install on Your Devices

### On iPhone/iPad:
1. Open Safari and go to your domain
2. Tap the Share button
3. Select "Add to Home Screen"
4. Tap "Add"

### On Android:
1. Open Chrome and go to your domain
2. Tap the menu (three dots)
3. Select "Add to Home screen"
4. Tap "Add"

### On Mac/Windows:
1. Open Chrome or Edge and go to your domain
2. Look for the install icon in the address bar
3. Click "Install"

---

## 🔧 Maintenance Commands

### Check if everything is running:
```bash
pm2 status
sudo systemctl status postgresql
sudo systemctl status nginx
```

### View backend logs:
```bash
pm2 logs taskflow-backend
```

### Restart backend:
```bash
pm2 restart taskflow-backend
```

### Update the application:
```bash
cd /var/www/taskflow-app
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

---

## ❓ Common Issues

### "Can't connect to database"
```bash
# Check if PostgreSQL is running
sudo systemctl status postgresql

# If not, start it
sudo systemctl start postgresql
```

### "Port 5000 already in use"
```bash
# Find what's using it
sudo lsof -i :5000

# Kill the process (use the PID from above)
sudo kill -9 <PID>
```

### "502 Bad Gateway"
```bash
# Check if backend is running
pm2 status

# If not, start it
cd /var/www/taskflow-app/backend
pm2 start server.js --name taskflow-backend
```

---

## 📧 Need Help?

If you're stuck, check:
1. Backend logs: `pm2 logs taskflow-backend`
2. Nginx logs: `sudo tail -f /var/log/nginx/error.log`
3. PostgreSQL logs: `sudo tail -f /var/log/postgresql/postgresql-*.log`

---

## 🎯 What You'll Need to Provide Me

When setting this up, you'll need to:

1. ✅ **Database password** - Set when creating PostgreSQL user
2. ✅ **JWT Secret** - Generate a random string (I showed you how)
3. ✅ **Domain name** - Your website URL (or use IP address for testing)
4. ✅ **Email for SSL** - For Let's Encrypt certificate

That's it! Everything else is automatic.
