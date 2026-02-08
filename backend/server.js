const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const workspaceRoutes = require('./routes/workspaces');
const taskRoutes = require('./routes/tasks');

const app = express();
const server = http.createServer(app);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    methods: ['GET', 'POST'],
  },
});

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.',
});
app.use('/api/', limiter);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/workspaces', workspaceRoutes);
app.use('/api/tasks', taskRoutes);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Socket.IO connection handling
const workspaceRooms = new Map();

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Join workspace room
  socket.on('join_workspace', (workspaceId) => {
    socket.join(`workspace_${workspaceId}`);
    console.log(`Socket ${socket.id} joined workspace ${workspaceId}`);
    
    if (!workspaceRooms.has(workspaceId)) {
      workspaceRooms.set(workspaceId, new Set());
    }
    workspaceRooms.get(workspaceId).add(socket.id);
  });

  // Leave workspace room
  socket.on('leave_workspace', (workspaceId) => {
    socket.leave(`workspace_${workspaceId}`);
    console.log(`Socket ${socket.id} left workspace ${workspaceId}`);
    
    if (workspaceRooms.has(workspaceId)) {
      workspaceRooms.get(workspaceId).delete(socket.id);
    }
  });

  // Task created
  socket.on('task_created', (data) => {
    const { workspaceId, task } = data;
    socket.to(`workspace_${workspaceId}`).emit('task_created', task);
  });

  // Task updated
  socket.on('task_updated', (data) => {
    const { workspaceId, task } = data;
    socket.to(`workspace_${workspaceId}`).emit('task_updated', task);
  });

  // Task deleted
  socket.on('task_deleted', (data) => {
    const { workspaceId, taskId } = data;
    socket.to(`workspace_${workspaceId}`).emit('task_deleted', { taskId });
  });

  // Comment added
  socket.on('comment_added', (data) => {
    const { workspaceId, taskId, comment } = data;
    socket.to(`workspace_${workspaceId}`).emit('comment_added', { taskId, comment });
  });

  // User typing indicator
  socket.on('user_typing', (data) => {
    const { workspaceId, taskId, username } = data;
    socket.to(`workspace_${workspaceId}`).emit('user_typing', { taskId, username });
  });

  // Disconnect
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
    
    // Clean up workspace rooms
    workspaceRooms.forEach((users, workspaceId) => {
      users.delete(socket.id);
      if (users.size === 0) {
        workspaceRooms.delete(workspaceId);
      }
    });
  });
});

// Start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📡 WebSocket server ready for real-time updates`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  console.log('SIGTERM received, closing server...');
  server.close(() => {
    console.log('Server closed');
    process.exit(0);
  });
});

module.exports = { app, server, io };
