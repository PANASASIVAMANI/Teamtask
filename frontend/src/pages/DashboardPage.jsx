import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { AlertTriangle, CheckCircle2, Clock, FolderKanban, ListTodo } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../lib/api';

function StatCard({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: `var(--${tone}-light)`, color: `var(--${tone})` }}>
        <Icon size={22} />
      </div>
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value ?? 0}</div>
        {sub && <div className="stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

function TaskList({ title, tasks, empty }) {
  return (
    <div className="card">
      <div className="card-header">
        <div className="card-title">{title}</div>
      </div>
      {(tasks || []).length === 0 ? (
        <div className="table-empty">{empty}</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {tasks.map((task) => (
            <div className="task-item" key={task._id}>
              <div className="task-left">
                <div className="task-title">{task.title}</div>
                <div className="task-meta">
                  {task.project && <span className="task-due"><FolderKanban size={12} />{task.project.name}</span>}
                  {task.dueDate && <span className="task-due"><Clock size={12} />{format(new Date(task.dueDate), 'MMM d, yyyy')}</span>}
                </div>
              </div>
              <span className={`badge ${task.priority === 'High' ? 'badge-high' : task.priority === 'Low' ? 'badge-low' : 'badge-medium'}`}>{task.priority}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard').then((res) => res.data.data),
  });

  if (isLoading) return <div className="loading-inline"><div className="spinner" /></div>;

  const summary = data?.summary || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Dashboard</h2>
          <p>Your project and task overview</p>
        </div>
        <Link className="btn btn-primary" to="/projects">Open Projects</Link>
      </div>

      <div className="stats-grid">
        <StatCard icon={FolderKanban} label="Projects" value={summary.totalProjects} tone="accent" />
        <StatCard icon={ListTodo} label="Total Tasks" value={summary.totalTasks} tone="info" sub={`${summary.completionRate || 0}% complete`} />
        <StatCard icon={CheckCircle2} label="Done" value={summary.doneCount} tone="success" />
        <StatCard icon={AlertTriangle} label="Overdue" value={summary.overdueCount} tone="danger" />
      </div>

      <div className="charts-grid">
        <TaskList title="Upcoming Tasks" tasks={data?.upcomingTasks} empty="No upcoming tasks this week." />
        <TaskList title="Overdue Tasks" tasks={data?.overdueTasks} empty="Nothing overdue." />
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title">Projects Progress</div>
            <div className="card-subtitle">Completed tasks by project</div>
          </div>
        </div>
        {(data?.tasksByProject || []).length === 0 ? (
          <div className="empty-state">
            <h3>No projects yet</h3>
            <p>Create a project to start tracking team work.</p>
            <Link className="btn btn-primary" to="/projects">Create Project</Link>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: '1rem' }}>
            {data.tasksByProject.map((project) => {
              const pct = project.total ? Math.round((project.done / project.total) * 100) : 0;
              return (
                <div key={project._id}>
                  <div className="flex-center" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="fw-600">{project.name}</span>
                    <span className="text-muted fs-sm">{project.done}/{project.total} done</span>
                  </div>
                  <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: project.color }} /></div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
