import { io } from 'socket.io-client';

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';

class SocketService {
  constructor() {
    this.socket = null;
    this.listeners = new Map();
  }

  connect() {
    if (this.socket?.connected) return;

    this.socket = io(SOCKET_URL, {
      autoConnect: true,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
    });

    this.socket.on('connect', () => {
      console.log('✅ Connected to WebSocket server');
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Disconnected from WebSocket server');
    });

    this.socket.on('connect_error', (error) => {
      console.error('WebSocket connection error:', error);
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  joinWorkspace(workspaceId) {
    if (this.socket?.connected) {
      this.socket.emit('join_workspace', workspaceId);
    }
  }

  leaveWorkspace(workspaceId) {
    if (this.socket?.connected) {
      this.socket.emit('leave_workspace', workspaceId);
    }
  }

  on(event, callback) {
    if (this.socket) {
      this.socket.on(event, callback);
      
      // Store listener for cleanup
      if (!this.listeners.has(event)) {
        this.listeners.set(event, []);
      }
      this.listeners.get(event).push(callback);
    }
  }

  off(event, callback) {
    if (this.socket) {
      this.socket.off(event, callback);
      
      // Remove from listeners
      if (this.listeners.has(event)) {
        const callbacks = this.listeners.get(event);
        const index = callbacks.indexOf(callback);
        if (index > -1) {
          callbacks.splice(index, 1);
        }
      }
    }
  }

  emit(event, data) {
    if (this.socket?.connected) {
      this.socket.emit(event, data);
    }
  }

  // Task events
  emitTaskCreated(workspaceId, task) {
    this.emit('task_created', { workspaceId, task });
  }

  emitTaskUpdated(workspaceId, task) {
    this.emit('task_updated', { workspaceId, task });
  }

  emitTaskDeleted(workspaceId, taskId) {
    this.emit('task_deleted', { workspaceId, taskId });
  }

  emitCommentAdded(workspaceId, taskId, comment) {
    this.emit('comment_added', { workspaceId, taskId, comment });
  }

  emitUserTyping(workspaceId, taskId, username) {
    this.emit('user_typing', { workspaceId, taskId, username });
  }
}

const socketService = new SocketService();
export default socketService;
