'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { dashboardAPI } from '@/lib/api';
import { DashboardOverview } from '@/types';
import { useAuth } from '@/context/AuthContext';

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<DashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = async (showLoader = false) => {
    try {
      if (showLoader) {
        setLoading(true);
      }

      const response = await dashboardAPI.getOverview();
      setOverview(response.data.data);
      setError('');
    } catch (err: any) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        'Failed to load dashboard'
      );
      console.error(err);
    } finally {
      if (showLoader) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    loadOverview(true);

    const refreshInterval = window.setInterval(() => {
      loadOverview(false);
    }, 15000);

    const handleFocus = () => {
      loadOverview(false);
    };

    window.addEventListener('focus', handleFocus);

    return () => {
      window.clearInterval(refreshInterval);
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container-app py-8">
        <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
          {error}
        </div>
      </div>
    );
  }

  if (!overview) {
    return null;
  }

  const isAdmin = user?.role === 'ADMIN';

  return (
    <div className="container-app py-8 space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-2">
            {isAdmin
              ? 'Track every project, task, and team update from one place.'
              : 'Keep up with your assigned work and recent project activity.'}
          </p>
        </div>
        <button onClick={() => loadOverview(true)} className="btn-secondary btn-sm">
          Refresh
        </button>
      </div>

      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-bold text-gray-900 mb-4">Quick Actions</h2>
        <div className="flex flex-wrap gap-4">
          <Link href="/projects" className="btn-primary">
            View All Projects
          </Link>
          {isAdmin && (
            <Link href="/projects/new" className="btn-primary">
              Create New Project
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Total Projects</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{overview.stats.totalProjects}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Open Projects</p>
          <p className="text-3xl font-bold text-blue-600 mt-2">{overview.stats.openProjects}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Closed Projects</p>
          <p className="text-3xl font-bold text-gray-700 mt-2">{overview.stats.closedProjects}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Total Tasks</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{overview.stats.totalTasks}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Completed</p>
          <p className="text-3xl font-bold text-green-600 mt-2">{overview.stats.completedTasks}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">In Progress</p>
          <p className="text-3xl font-bold text-amber-600 mt-2">{overview.stats.inProgressTasks}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">To Do</p>
          <p className="text-3xl font-bold text-gray-600 mt-2">{overview.stats.todoTasks}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Overdue</p>
          <p className="text-3xl font-bold text-red-600 mt-2">{overview.stats.overdueTasks}</p>
        </div>
        <div className="card">
          <p className="text-gray-600 text-sm font-medium">Assigned to You</p>
          <p className="text-3xl font-bold text-purple-600 mt-2">{overview.stats.assignedToYou}</p>
        </div>
      </div>

      {isAdmin && overview.managedProjects.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Managed Projects</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {overview.managedProjects.map((project) => (
              <Link key={project.id} href={`/projects/${project.id}`}>
                <div className="card hover:shadow-md transition-shadow cursor-pointer h-full">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-gray-900">{project.name}</h3>
                      <p className="text-sm text-gray-600 mt-2">
                        {project.completedTasks}/{project.totalTasks} tasks completed
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        {project.memberCount} team members
                      </p>
                    </div>
                    <span className={`badge ${project.status === 'CLOSED' ? 'badge-info' : 'badge-warning'}`}>
                      {project.status}
                    </span>
                  </div>
                  {project.status === 'CLOSED' && project.closedAt && (
                    <p className="text-xs text-gray-500 mt-4">
                      Closed on {new Date(project.closedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {overview.assignedTasks.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Tasks Assigned to You</h2>
          <div className="space-y-3">
            {overview.assignedTasks.map((task) => (
              <Link key={task.id} href={`/tasks/${task.id}`}>
                <div className="card hover:shadow-md transition-shadow cursor-pointer">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-gray-900">{task.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {task.projectName} | {task.priority}
                      </p>
                    </div>
                    <div className={`badge ${
                      task.status === 'DONE' ? 'badge-success' :
                      task.status === 'IN_PROGRESS' ? 'badge-warning' :
                      'badge-info'
                    }`}>
                      {task.status}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {overview.recentTasks.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">
            {isAdmin ? 'Managed Tasks' : 'Recent Project Tasks'}
          </h2>
          <div className="space-y-3">
            {overview.recentTasks.map((task) => (
              <Link key={task.id} href={`/tasks/${task.id}`}>
                <div className="card hover:shadow-md transition-shadow cursor-pointer">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-gray-900">{task.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {task.projectName} | Created by {task.creator}
                      </p>
                      <p className="text-sm text-gray-600 mt-1">
                        Assigned to {task.assignees.length > 0 ? task.assignees.join(', ') : 'Nobody yet'}
                      </p>
                    </div>
                    <div className={`badge ${
                      task.status === 'DONE' ? 'badge-success' :
                      task.status === 'IN_PROGRESS' ? 'badge-warning' :
                      'badge-info'
                    }`}>
                      {task.status}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {overview.recentActivity.length > 0 && (
        <div>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">Recent Updates</h2>
          <div className="space-y-3">
            {overview.recentActivity.map((entry) => {
              const href = entry.taskId ? `/tasks/${entry.taskId}` : `/projects/${entry.projectId}`;

              return (
                <Link key={`${entry.type}-${entry.id}`} href={href}>
                  <div className="card hover:shadow-md transition-shadow cursor-pointer">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-gray-900">
                            {entry.taskTitle || entry.projectName}
                          </h3>
                          <span className="badge-info text-xs">{entry.type.replace('_', ' ')}</span>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">
                          {entry.projectName}
                          {entry.taskTitle ? ` | Task: ${entry.taskTitle}` : ' | Project comment'}
                        </p>
                        <p className="text-sm text-gray-700 mt-2">
                          <span className="font-medium text-gray-900">{entry.author}</span>
                          {' '}
                          {entry.type === 'TASK_STATUS' ? 'updated status:' : 'commented:'}
                          {' '}
                          {entry.message}
                        </p>
                      </div>
                      <p className="text-xs text-gray-500 whitespace-nowrap">
                        {new Date(entry.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
