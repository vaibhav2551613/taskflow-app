#!/bin/bash

# TaskFlow Deployment Script
# This script automates the deployment of TaskFlow on a Linux VPS

set -e  # Exit on any error

echo "🚀 TaskFlow Deployment Script"
echo "================================"
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to print colored output
print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "ℹ️  $1"
}

# Check if running as root
if [ "$EUID" -eq 0 ]; then 
    print_error "Please do not run as root. Run as a regular user with sudo privileges."
    exit 1
fi

# Check if required commands exist
check_command() {
    if ! command -v $1 &> /dev/null; then
        return 1
    fi
    return 0
}

# Step 1: Check prerequisites
echo "Step 1: Checking prerequisites..."
echo "================================"

MISSING_DEPS=0

if ! check_command node; then
    print_warning "Node.js not found"
    MISSING_DEPS=1
fi

if ! check_command psql; then
    print_warning "PostgreSQL not found"
    MISSING_DEPS=1
fi

if ! check_command nginx; then
    print_warning "Nginx not found"
    MISSING_DEPS=1
fi

if [ $MISSING_DEPS -eq 1 ]; then
    print_info "Installing missing dependencies..."
    
    # Update package list
    sudo apt update
    
    # Install Node.js
    if ! check_command node; then
        print_info "Installing Node.js..."
        curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
        sudo apt install -y nodejs
        print_success "Node.js installed"
    fi
    
    # Install PostgreSQL
    if ! check_command psql; then
        print_info "Installing PostgreSQL..."
        sudo apt install -y postgresql postgresql-contrib
        sudo systemctl start postgresql
        sudo systemctl enable postgresql
        print_success "PostgreSQL installed"
    fi
    
    # Install Nginx
    if ! check_command nginx; then
        print_info "Installing Nginx..."
        sudo apt install -y nginx
        sudo systemctl start nginx
        sudo systemctl enable nginx
        print_success "Nginx installed"
    fi
    
    # Install PM2
    if ! check_command pm2; then
        print_info "Installing PM2..."
        sudo npm install -g pm2
        print_success "PM2 installed"
    fi
else
    print_success "All prerequisites are installed"
fi

echo ""

# Step 2: Get configuration from user
echo "Step 2: Configuration"
echo "================================"

read -p "Enter your domain name (or IP address): " DOMAIN_NAME
read -sp "Enter PostgreSQL password for taskflow_user: " DB_PASSWORD
echo ""
read -p "Do you want to set up SSL/HTTPS? (y/n): " SETUP_SSL

# Generate JWT secret
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")

print_success "Configuration collected"
echo ""

# Step 3: Set up PostgreSQL database
echo "Step 3: Setting up PostgreSQL database"
echo "================================"

print_info "Creating database and user..."

sudo -u postgres psql -c "CREATE DATABASE taskflow_db;" 2>/dev/null || print_warning "Database might already exist"
sudo -u postgres psql -c "CREATE USER taskflow_user WITH PASSWORD '$DB_PASSWORD';" 2>/dev/null || print_warning "User might already exist"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE taskflow_db TO taskflow_user;"

print_success "Database configured"
echo ""

# Step 4: Set up application directory
echo "Step 4: Setting up application"
echo "================================"

APP_DIR="/var/www/taskflow-app"

if [ ! -d "$APP_DIR" ]; then
    print_error "Application directory not found at $APP_DIR"
    print_info "Please ensure you've cloned the repository to $APP_DIR"
    exit 1
fi

cd $APP_DIR

# Step 5: Configure backend
echo "Step 5: Configuring backend"
echo "================================"

cd backend

# Create .env file
cat > .env << EOF
PORT=5000
NODE_ENV=production
DB_HOST=localhost
DB_PORT=5432
DB_NAME=taskflow_db
DB_USER=taskflow_user
DB_PASSWORD=$DB_PASSWORD
JWT_SECRET=$JWT_SECRET
JWT_EXPIRE=7d
CORS_ORIGINS=http://$DOMAIN_NAME,https://$DOMAIN_NAME
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
EOF

print_success "Backend .env file created"

# Install dependencies
print_info "Installing backend dependencies..."
npm install --production

# Initialize database
print_info "Initializing database..."
node scripts/init-db.js

print_success "Backend configured"
echo ""

# Step 6: Configure frontend
echo "Step 6: Configuring frontend"
echo "================================"

cd ../frontend

# Create .env file
cat > .env << EOF
VITE_API_URL=https://$DOMAIN_NAME/api
VITE_SOCKET_URL=https://$DOMAIN_NAME
EOF

print_success "Frontend .env file created"

# Install dependencies
print_info "Installing frontend dependencies..."
npm install

# Build frontend
print_info "Building frontend..."
npm run build

print_success "Frontend built"
echo ""

# Step 7: Set up PM2
echo "Step 7: Setting up PM2"
echo "================================"

cd ../backend

# Stop existing process if running
pm2 delete taskflow-backend 2>/dev/null || true

# Start backend
pm2 start server.js --name taskflow-backend

# Save PM2 configuration
pm2 save

# Set up PM2 to start on boot
sudo env PATH=$PATH:/usr/bin /usr/lib/node_modules/pm2/bin/pm2 startup systemd -u $USER --hp /home/$USER

print_success "PM2 configured"
echo ""

# Step 8: Configure Nginx
echo "Step 8: Configuring Nginx"
echo "================================"

# Create Nginx configuration
sudo tee /etc/nginx/sites-available/taskflow > /dev/null << EOF
server {
    listen 80;
    server_name $DOMAIN_NAME;

    location / {
        root /var/www/taskflow-app/frontend/dist;
        try_files \$uri \$uri/ /index.html;
    }

    location /api {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }

    location /socket.io {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

# Enable site
sudo ln -sf /etc/nginx/sites-available/taskflow /etc/nginx/sites-enabled/

# Test Nginx configuration
if sudo nginx -t; then
    print_success "Nginx configuration valid"
    sudo systemctl reload nginx
else
    print_error "Nginx configuration invalid"
    exit 1
fi

echo ""

# Step 9: Set up SSL (if requested)
if [ "$SETUP_SSL" = "y" ] || [ "$SETUP_SSL" = "Y" ]; then
    echo "Step 9: Setting up SSL/HTTPS"
    echo "================================"
    
    # Install Certbot if not present
    if ! check_command certbot; then
        print_info "Installing Certbot..."
        sudo apt install -y certbot python3-certbot-nginx
    fi
    
    # Get SSL certificate
    print_info "Obtaining SSL certificate..."
    sudo certbot --nginx -d $DOMAIN_NAME --non-interactive --agree-tos --register-unsafely-without-email
    
    print_success "SSL configured"
    echo ""
fi

# Step 10: Configure firewall
echo "Step 10: Configuring firewall"
echo "================================"

if check_command ufw; then
    sudo ufw allow 'Nginx Full'
    sudo ufw allow OpenSSH
    
    # Enable firewall if not already enabled
    sudo ufw --force enable
    
    print_success "Firewall configured"
else
    print_warning "UFW not found, skipping firewall configuration"
fi

echo ""

# Final summary
echo "================================"
echo "🎉 Deployment Complete!"
echo "================================"
echo ""
print_success "TaskFlow is now running!"
echo ""
echo "📍 Access your application at:"
if [ "$SETUP_SSL" = "y" ] || [ "$SETUP_SSL" = "Y" ]; then
    echo "   https://$DOMAIN_NAME"
else
    echo "   http://$DOMAIN_NAME"
fi
echo ""
echo "📊 Useful commands:"
echo "   View logs:        pm2 logs taskflow-backend"
echo "   Restart backend:  pm2 restart taskflow-backend"
echo "   Check status:     pm2 status"
echo ""
echo "📱 To install on mobile devices:"
echo "   iPhone/iPad: Open in Safari → Share → Add to Home Screen"
echo "   Android: Open in Chrome → Menu → Add to Home screen"
echo ""
print_warning "Don't forget to save these credentials:"
echo "   Database password: $DB_PASSWORD"
echo "   JWT Secret: $JWT_SECRET"
echo ""
