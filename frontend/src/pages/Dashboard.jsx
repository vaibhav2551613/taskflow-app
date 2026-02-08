import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore, useWorkspaceStore, useTaskStore } from '../store';
import { workspaceAPI, taskAPI } from '../services/api';
import socketService from '../services/socket';
import toast from 'react-hot-toast';
import { 
  Plus, LogOut, Users, Search, Filter,
  CheckCircle2, Circle, Clock, AlertCircle
} from 'lucide-react';
import TaskModal from '../components/TaskModal';
import CreateWorkspaceModal from '../components/CreateWorkspaceModal';
import WorkspaceMembers from '../components/WorkspaceMembers';
import TaskCard from '../components/TaskCard';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const { workspaces, currentWorkspace, setWorkspaces, setCurrentWorkspace } = useWorkspaceStore();
  const { tasks, setTasks, addTask, updateTask, deleteTask, filter, setFilter } = useTaskStore();
  
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [showWorkspaceModal, setShowWorkspaceModal] = useState(false);
  const [showMembersModal, setShowMembersModal] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadWorkspaces();
    socketService.connect();
    
    return () => {
      if (currentWorkspace) {
        socketService.leaveWorkspace(currentWorkspace.id);
      }
      socketService.disconnect();
    };
  }, []);

  useEffect(() => {
    if (currentWorkspace) {
      loadTasks();
      setupSocketListeners();
      socketService.joinWorkspace(currentWorkspace.id);
    }
  }, [currentWorkspace]);

  const loadWorkspaces = async () => {
    try {
      const response = await workspaceAPI.getAll();
      setWorkspaces(response.data.workspaces);
      
      if (response.data.workspaces.length > 0) {
        setCurrentWorkspace(response.data.workspaces[0]);
      }
    } catch (error) {
      toast.error('Failed to load workspaces');
    } finally {
      setLoading(false);
    }
  };

  const loadTasks = async () => {
    if (!currentWorkspace) return;
    
    try {
      const response = await taskAPI.getByWorkspace(currentWorkspace.id);
      setTasks(response.data.tasks);
    } catch (error) {
      toast.error('Failed to load tasks');
    }
  };

  const setupSocketListeners = () => {
    socketService.on('task_created', (task) => {
      addTask(task);
      toast.success('New task added');
    });

    socketService.on('task_updated', (task) => {
      updateTask(task);
    });

    socketService.on('task_deleted', ({ taskId }) => {
      deleteTask(taskId);
      toast('Task deleted');
    });
  };

  const handleCreateTask = () => {
    setEditingTask(null);
    setShowTaskModal(true);
  };

  const handleEditTask = (task) => {
    setEditingTask(task);
    setShowTaskModal(true);
  };

  const handleLogout = () => {
    logout();
    socketService.disconnect();
    navigate('/login');
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'done':
        return <CheckCircle2 className="w-4 h-4" />;
      case 'in_progress':
        return <Clock className="w-4 h-4" />;
      case 'review':
        return <AlertCircle className="w-4 h-4" />;
      default:
        return <Circle className="w-4 h-4" />;
    }
  };

  const getStatusCount = (status) => {
    return tasks.filter(task => task.status === status).length;
  };

  const filteredTasks = tasks.filter(task => {
    const matchesFilter = filter === 'all' || task.status === filter;
    const matchesSearch = task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         task.description?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const filterOptions = [
    { value: 'all', label: 'All Tasks', count: tasks.length },
    { value: 'todo', label: 'To Do', count: getStatusCount('todo') },
    { value: 'in_progress', label: 'In Progress', count: getStatusCount('in_progress') },
    { value: 'review', label: 'Review', count: getStatusCount('review') },
    { value: 'done', label: 'Done', count: getStatusCount('done') },
  ];

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  if (workspaces.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Welcome to TaskFlow!</h2>
          <p className="text-gray-600 mb-6">Create your first workspace to get started</p>
          <button onClick={() => setShowWorkspaceModal(true)} className="btn-primary">
            <Plus className="w-5 h-5 inline mr-2" />
            Create Workspace
          </button>
        </div>
        
        <CreateWorkspaceModal
          isOpen={showWorkspaceModal}
          onClose={() => setShowWorkspaceModal(false)}
          onCreated={loadWorkspaces}
        />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <h1 className="text-2xl font-bold text-gray-900">TaskFlow</h1>
              
              {workspaces.length > 0 && (
                <div className="flex items-center gap-2">
                  <select
                    value={currentWorkspace?.id || ''}
                    onChange={(e) => {
                      const workspace = workspaces.find(w => w.id === parseInt(e.target.value));
                      setCurrentWorkspace(workspace);
                    }}
                    className="input py-2"
                  >
                    {workspaces.map(workspace => (
                      <option key={workspace.id} value={workspace.id}>
                        {workspace.name}
                      </option>
                    ))}
                  </select>
                  <button 
                    onClick={() => setShowWorkspaceModal(true)}
                    className="btn-primary px-3 py-2"
                    title="Create new workspace"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center space-x-4">
              <button 
                onClick={() => setShowMembersModal(true)}
                className="btn-secondary flex items-center"
              >
                <Users className="w-4 h-4 mr-2" />
                Members
              </button>
              <span className="text-sm text-gray-600">
                {user?.fullName || user?.username}
              </span>
              <button onClick={handleLogout} className="btn-secondary flex items-center">
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters and Search */}
        <div className="mb-6 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center">
          <div className="flex flex-wrap gap-2">
            {filterOptions.map(option => (
              <button
                key={option.value}
                onClick={() => setFilter(option.value)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === option.value
                    ? 'bg-primary-600 text-white'
                    : 'bg-white text-gray-700 hover:bg-gray-50 border border-gray-200'
                }`}
              >
                {option.label} ({option.count})
              </button>
            ))}
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input
                type="text"
                placeholder="Search tasks..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="input pl-10"
              />
            </div>
            <button onClick={handleCreateTask} className="btn-primary whitespace-nowrap">
              <Plus className="w-5 h-5 inline mr-2" />
              New Task
            </button>
          </div>
        </div>

        {/* Tasks Grid */}
        {filteredTasks.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">
              {searchQuery ? 'No tasks found matching your search' : 'No tasks yet. Create one to get started!'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredTasks.map(task => (
              <TaskCard
                key={task.id}
                task={task}
                onEdit={handleEditTask}
                workspaceId={currentWorkspace.id}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <TaskModal
        isOpen={showTaskModal}
        onClose={() => setShowTaskModal(false)}
        task={editingTask}
        workspaceId={currentWorkspace?.id}
        onTaskCreated={loadTasks}
      />
      
      <CreateWorkspaceModal
        isOpen={showWorkspaceModal}
        onClose={() => setShowWorkspaceModal(false)}
        onCreated={loadWorkspaces}
      />

      <WorkspaceMembers
        isOpen={showMembersModal}
        onClose={() => setShowMembersModal(false)}
        workspaceId={currentWorkspace?.id}
      />
    </div>
  );
}
