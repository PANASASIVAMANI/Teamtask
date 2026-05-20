import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { Calendar, FolderKanban } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import api from '../lib/api';

const STATUS_COLS = ['To Do', 'In Progress', 'Done'];

export default function TasksPage() {
  const qc = useQueryClient();
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');

  const { data: projects } = useQuery({ queryKey: ['projects'], queryFn: () => api.get('/projects').then(r => r.data.data) });

  const { data: dashboard } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard').then(r => r.data.data),
  });

  const myTasks = (dashboard?.myTasks || []).filter(t => {
    if (statusFilter && t.status !== statusFilter) return false;
    if (priorityFilter && t.priority !== priorityFilter) return false;
    return true;
  });

  const updateStatus = async (taskId, status) => {
    try {
      await api.put(`/tasks/${taskId}`, { status });
      qc.invalidateQueries(['dashboard']);
      toast.success('Status updated');
    } catch (err) { toast.error('Failed to update status'); }
  };

  const statusBadge = (s) => {
    const map = { 'To Do': 'badge-todo', 'In Progress': 'badge-inprogress', 'Done': 'badge-done' };
    return <span className={`badge ${map[s]}`}>{s}</span>;
  };
  const priorityBadge = (p) => {
    const map = { High: 'badge-high', Medium: 'badge-medium', Low: 'badge-low' };
    return <span className={`badge ${map[p]}`}>{p}</span>;
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>My Tasks</h2>
          <p>All tasks assigned to you across projects</p>
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <select className="form-select" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUS_COLS.map(s => <option key={s}>{s}</option>)}
        </select>
        <select className="form-select" value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)}>
          <option value="">All Priorities</option>
          <option>High</option><option>Medium</option><option>Low</option>
        </select>
        <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{myTasks.length} task{myTasks.length !== 1 ? 's' : ''}</span>
      </div>

      {myTasks.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon">✅</div>
          <h3>No tasks assigned to you</h3>
          <p>When a project admin assigns tasks to you, they'll appear here.</p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          {myTasks.map(task => {
            const isOverdue = task.status !== 'Done' && new Date(task.dueDate) < new Date();
            return (
              <div key={task._id} className="task-item">
                <div className="task-left">
                  <div className="task-title">{task.title}</div>
                  <div className="task-meta">
                    {priorityBadge(task.priority)}
                    {statusBadge(task.status)}
                    {task.project && (
                      <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 3 }}>
                        <FolderKanban size={11} />{task.project.name}
                      </span>
                    )}
                    <span className={`task-due ${isOverdue ? 'overdue' : ''}`}>
                      <Calendar size={11} />{format(new Date(task.dueDate), 'MMM d, yyyy')}
                    </span>
                    {isOverdue && <span className="badge badge-high">Overdue</span>}
                  </div>
                </div>
                <div className="task-right">
                  <select className="form-select" style={{ padding: '0.35rem 0.65rem', fontSize: '0.8rem', width: 'auto' }}
                    value={task.status} onChange={e => updateStatus(task._id, e.target.value)}>
                    {STATUS_COLS.map(s => <option key={s}>{s}</option>)}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
