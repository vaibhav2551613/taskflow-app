# TaskFlow Deployment Checklist

Use this checklist to ensure you have everything ready before deploying TaskFlow.

## ✅ Pre-Deployment Checklist

### 1. VPS/Server Requirements
- [ ] Linux server (Ubuntu 20.04+ or Debian 11+ recommended)
- [ ] At least 1GB RAM (2GB+ recommended)
- [ ] At least 10GB storage
- [ ] Root or sudo access
- [ ] SSH access configured

### 2. Domain & DNS (Optional but Recommended)
- [ ] Domain name registered
- [ ] DNS A record pointing to your VPS IP address
- [ ] DNS propagation complete (check with `nslookup your-domain.com`)

### 3. Information You Need
- [ ] VPS IP address
- [ ] Domain name (or use IP for testing)
- [ ] Email address (for SSL certificate)
- [ ] Decide on PostgreSQL password (write it down!)

## 📦 Installation Methods

Choose ONE of these methods:

### Method A: Automated Script (Easiest - Recommended)
```bash
# 1. Clone repository
cd /var/www
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app

# 2. Run deployment script
./deploy.sh
```

**Time required:** ~10 minutes

### Method B: Docker Compose (Also Easy)
```bash
# 1. Install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER

# 2. Install Docker Compose
sudo apt install docker-compose

# 3. Clone and start
git clone https://github.com/yourusername/taskflow-app.git
cd taskflow-app
cp .env.example .env
# Edit .env with your settings
docker-compose up -d
```

**Time required:** ~5 minutes

### Method C: Manual Installation (Full Control)
Follow the [QUICKSTART.md](QUICKSTART.md) guide

**Time required:** ~20 minutes

## 🔍 Post-Deployment Verification

After deployment, verify everything is working:

### 1. Check Services
```bash
# Backend is running
pm2 status

# Database is running
sudo systemctl status postgresql

# Nginx is running
sudo systemctl status nginx
```

### 2. Test the Application
- [ ] Open browser and visit your domain
- [ ] You see the TaskFlow login page
- [ ] You can register a new account
- [ ] You can create a workspace
- [ ] You can create a task
- [ ] Real-time updates work (open in two browser tabs)

### 3. Test on Different Devices
- [ ] Works on desktop browser
- [ ] Works on mobile browser
- [ ] Can install as PWA on phone
- [ ] Can install as PWA on desktop

### 4. Security Checks
- [ ] HTTPS is working (if SSL configured)
- [ ] Passwords are required for registration
- [ ] Can't access other users' workspaces
- [ ] API returns 401 without authentication

## 🐛 Troubleshooting

If something doesn't work, check these in order:

### 1. Backend Not Starting
```bash
# Check logs
pm2 logs taskflow-backend

# Common issues:
# - Database connection failed → Check PostgreSQL is running
# - Port in use → Kill process on port 5000
# - Missing .env → Copy from .env.example
```

### 2. Frontend Shows 502 Bad Gateway
```bash
# Check backend is running
pm2 status

# Check Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### 3. Database Connection Errors
```bash
# Check PostgreSQL is running
sudo systemctl status postgresql

# Check database exists
sudo -u postgres psql -l | grep taskflow

# Check credentials in backend/.env
cat backend/.env | grep DB_
```

### 4. Can't Access Website
```bash
# Check firewall
sudo ufw status

# Make sure ports are open
sudo ufw allow 'Nginx Full'

# Check DNS (if using domain)
nslookup your-domain.com
```

## 📝 Important Files & Locations

Know where everything is:

```
/var/www/taskflow-app/          # Application root
├── backend/
│   ├── .env                     # Backend configuration ⚠️ SENSITIVE
│   ├── server.js                # Main server file
│   └── scripts/init-db.js       # Database setup script
├── frontend/
│   ├── .env                     # Frontend configuration
│   └── dist/                    # Built frontend files
├── README.md                    # Full documentation
├── QUICKSTART.md                # Quick start guide
└── deploy.sh                    # Automated deployment script

/etc/nginx/sites-available/taskflow  # Nginx configuration
~/.pm2/logs/                          # PM2 logs
/var/log/nginx/                       # Nginx logs
/var/log/postgresql/                  # PostgreSQL logs
```

## 🔐 Security Recommendations

Before going to production:

- [ ] Change default PostgreSQL password
- [ ] Use a strong JWT secret (automatically generated)
- [ ] Enable HTTPS/SSL (use Let's Encrypt)
- [ ] Set up firewall (UFW)
- [ ] Keep system updated: `sudo apt update && sudo apt upgrade`
- [ ] Set up regular backups of database
- [ ] Use strong passwords for user accounts
- [ ] Consider setting up fail2ban for SSH protection

## 💾 Backup Strategy

Set up automated backups:

```bash
# Create backup script
sudo nano /usr/local/bin/backup-taskflow.sh
```

```bash
#!/bin/bash
BACKUP_DIR="/var/backups/taskflow"
DATE=$(date +%Y%m%d_%H%M%S)

mkdir -p $BACKUP_DIR

# Backup database
sudo -u postgres pg_dump taskflow_db > $BACKUP_DIR/db_$DATE.sql

# Backup uploaded files (if any)
# tar -czf $BACKUP_DIR/files_$DATE.tar.gz /path/to/uploads

# Keep only last 7 days
find $BACKUP_DIR -name "*.sql" -mtime +7 -delete
```

```bash
# Make executable
sudo chmod +x /usr/local/bin/backup-taskflow.sh

# Add to crontab (daily at 2 AM)
sudo crontab -e
# Add: 0 2 * * * /usr/local/bin/backup-taskflow.sh
```

## 🔄 Update Procedure

When you need to update TaskFlow:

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

## 📊 Monitoring

Keep an eye on your application:

```bash
# View backend logs in real-time
pm2 logs taskflow-backend

# View Nginx access logs
sudo tail -f /var/log/nginx/access.log

# View Nginx error logs
sudo tail -f /var/log/nginx/error.log

# Check system resources
htop  # or just 'top'

# Check disk usage
df -h
```

## 🎯 Next Steps After Deployment

1. **Create your account** - First user to register
2. **Create your first workspace**
3. **Invite your team members** (they need to register first)
4. **Set up your workflow** (define task statuses that work for you)
5. **Install on your devices** (phone, desktop)
6. **Set up backups** (see Backup Strategy above)

## 📞 Getting Help

If you're stuck:

1. Check the logs (see Troubleshooting above)
2. Review the README.md for detailed information
3. Check the GitHub issues for similar problems
4. Create a new issue with:
   - Error messages (from logs)
   - Steps you followed
   - Your system information (OS, versions)

## ✨ Customization Ideas

Once everything is working, you might want to:

- [ ] Add your company logo
- [ ] Customize colors/theme
- [ ] Add more task statuses
- [ ] Set up email notifications
- [ ] Add file attachments to tasks
- [ ] Integrate with Slack/Discord
- [ ] Add time tracking
- [ ] Add task templates

These features aren't built-in but can be added to the codebase!

---

## Quick Reference

**Start/Stop Services:**
```bash
pm2 restart taskflow-backend    # Restart backend
pm2 stop taskflow-backend       # Stop backend
pm2 start taskflow-backend      # Start backend
sudo systemctl restart nginx    # Restart web server
sudo systemctl restart postgresql  # Restart database
```

**View Status:**
```bash
pm2 status                      # Backend status
sudo systemctl status nginx     # Nginx status
sudo systemctl status postgresql  # Database status
```

**Common Locations:**
```bash
cd /var/www/taskflow-app       # Application directory
sudo nano /etc/nginx/sites-available/taskflow  # Nginx config
pm2 logs taskflow-backend      # View backend logs
```

---

Good luck with your deployment! 🚀
