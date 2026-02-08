import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useAuthStore = create(
  persist(
    (set) => ({
      user: null,
      token: null,
      isAuthenticated: false,
      
      setAuth: (user, token) => set({ user, token, isAuthenticated: true }),
      
      logout: () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false });
      },
    }),
    {
      name: 'auth-storage',
    }
  )
);

export const useWorkspaceStore = create((set, get) => ({
  workspaces: [],
  currentWorkspace: null,
  members: [],
  
  setWorkspaces: (workspaces) => set({ workspaces }),
  
  setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
  
  addWorkspace: (workspace) => set((state) => ({
    workspaces: [...state.workspaces, workspace],
  })),
  
  setMembers: (members) => set({ members }),
  
  addMember: (member) => set((state) => ({
    members: [...state.members, member],
  })),
}));

export const useTaskStore = create((set, get) => ({
  tasks: [],
  selectedTask: null,
  filter: 'all', // all, todo, in_progress, review, done
  
  setTasks: (tasks) => set({ tasks }),
  
  addTask: (task) => set((state) => ({
    tasks: [...state.tasks, task],
  })),
  
  updateTask: (updatedTask) => set((state) => ({
    tasks: state.tasks.map((task) =>
      task.id === updatedTask.id ? { ...task, ...updatedTask } : task
    ),
    selectedTask: state.selectedTask?.id === updatedTask.id 
      ? { ...state.selectedTask, ...updatedTask }
      : state.selectedTask,
  })),
  
  deleteTask: (taskId) => set((state) => ({
    tasks: state.tasks.filter((task) => task.id !== taskId),
    selectedTask: state.selectedTask?.id === taskId ? null : state.selectedTask,
  })),
  
  setSelectedTask: (task) => set({ selectedTask: task }),
  
  setFilter: (filter) => set({ filter }),
  
  getFilteredTasks: () => {
    const { tasks, filter } = get();
    if (filter === 'all') return tasks;
    return tasks.filter((task) => task.status === filter);
  },
}));
