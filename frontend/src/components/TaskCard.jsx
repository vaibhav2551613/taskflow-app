import { useState } from 'react';
import { taskAPI } from '../services/api';
import { useTaskStore } from '../store';
import socketService from '../services/socket';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { 
  Clock, User, Trash2, Edit, MessageCircle,
  CheckCircle2, Circle, AlertCircle
} from 'lucide-react';

const priorityColors = {
  low: 'bg-gray-100 text-gray-700',
  medium: 'bg-blue-100 text-blue-700',
  high: 'bg-orange-100 text-orange-700',
  urgent: 'bg-red-100 text-red-700',
};

const statusColors = {
  todo: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-700',
  review: 'bg-yellow-100 text-yellow-700',
  done: 'bg-green-100 text-green-700',
};

export default function TaskCard({ task, onEdit, workspaceId }) {
  const { updateTask, deleteTask: deleteTaskFromStore } = useTaskStore();
  const [loading, setLoading] = useState(false);

  const handleStatusChange = async (newStatus) => {
    setLoading(true);
    try {
      const response = await taskAPI.update(task.id, { status: newStatus });
      updateTask(response.data.task);
      socketService.emitTaskUpdated(workspaceId, response.data.task);
      toast.success('Task updated');
    } catch (error) {
      toast.error('Failed to update task');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this task?')) return;

    try {
      await taskAPI.delete(task.id);
      deleteTaskFromStore(task.id);
      socketService.emitTaskDeleted(workspaceId, task.id);
      toast.success('Task deleted');
    } catch (error) {
      toast.error('Failed to delete task');
    }
  };

  const getStatusIcon = () => {
    switch (task.status) {
      case 'done':
        return <CheckCircle2 className="w-5 h-5 text-green-600" />;
      case 'in_progress':
        return <Clock className="w-5 h-5 text-blue-600" />;
      case 'review':
        return <AlertCircle className="w-5 h-5 text-yellow-600" />;
      default:
        return <Circle className="w-5 h-5 text-gray-400" />;
    }
  };

  return (
    <div className="card hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          {getStatusIcon()}
          <h3 className="font-semibold text-gray-900 line-clamp-2">{task.title}</h3>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => onEdit(task)}
            className="p-1 hover:bg-gray-100 rounded"
            title="Edit task"
          >
            <Edit className="w-4 h-4 text-gray-600" />
          </button>
          <button
            onClick={handleDelete}
            className="p-1 hover:bg-red-50 rounded"
            title="Delete task"
          >
            <Trash2 className="w-4 h-4 text-red-600" />
          </button>
        </div>
      </div>

      {task.description && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{task.description}</p>
      )}

      <div className="flex flex-wrap gap-2 mb-3">
        <span className={`px-2 py-1 rounded text-xs font-medium ${statusColors[task.status]}`}>
          {task.status.replace('_', ' ')}
        </span>
        <span className={`px-2 py-1 rounded text-xs font-medium ${priorityColors[task.priority]}`}>
          {task.priority}
        </span>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-3">
          {task.assignee_username && (
            <div className="flex items-center gap-1">
              <User className="w-3 h-3" />
              <span>{task.assignee_username}</span>
            </div>
          )}
          {task.comment_count > 0 && (
            <div className="flex items-center gap-1">
              <MessageCircle className="w-3 h-3" />
              <span>{task.comment_count}</span>
            </div>
          )}
        </div>
        {task.due_date && (
          <div className="flex items-center gap-1">
            <Clock className="w-3 h-3" />
            <span>{format(new Date(task.due_date), 'MMM d')}</span>
          </div>
        )}
      </div>

      {!loading && task.status !== 'done' && (
        <div className="mt-3 pt-3 border-t border-gray-200">
          <select
            value={task.status}
            onChange={(e) => handleStatusChange(e.target.value)}
            className="w-full text-sm py-1 px-2 border border-gray-300 rounded"
          >
            <option value="todo">To Do</option>
            <option value="in_progress">In Progress</option>
            <option value="review">Review</option>
            <option value="done">Done</option>
          </select>
        </div>
      )}
    </div>
  );
}
