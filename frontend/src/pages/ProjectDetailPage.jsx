import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2, Edit2, UserPlus, UserMinus, Calendar } from 'lucide-react';
import { format, isPast } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../lib/api';

const STATUS_COLS = ['To Do', 'In Progress', 'Done'];
const PRIORITY_COLORS = { High: 'var(--danger)', Medium: 'var(--warning)', Low: 'var(--success)' };

function TaskModal({ projectId, members, task, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!task;
  const [form, setForm] = useState({
    title: task?.title || '',
    description: task?.description || '',
    dueDate: task?.dueDate ? task.dueDate.slice(0, 10) : '',
    priority: task?.priority || 'Medium',
    status: task?.status || 'To Do',
    assignedTo: task?.assignedTo?._id || '',
  });
  const [loading, setLoading] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form, project: projectId, assignedTo: form.assignedTo || null };
      if (isEdit) {
        await api.put(`/tasks/${task._id}`, payload);
        toast.success('Task updated');
      } else {
        await api.post('/tasks', payload);
        toast.success('Task created!');
      }
      qc.invalidateQueries(['project', projectId]);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">{isEdit ? 'Edit Task' : 'New Task'}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={save}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Title *</label>
              <input className="form-input" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required placeholder="Task title" />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-input form-textarea" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Task details..." />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Due Date *</label>
                <input type="date" className="form-input" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Priority</label>
                <select className="form-select" value={form.priority} onChange={e => setForm({ ...form, priority: e.target.value })}>
                  <option>Low</option><option>Medium</option><option>High</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value })}>
                  {STATUS_COLS.map(s => <option key={s}>{s}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Assign To</label>
                <select className="form-select" value={form.assignedTo} onChange={e => setForm({ ...form, assignedTo: e.target.value })}>
                  <option value="">Unassigned</option>
                  {members?.map(m => <option key={m.user._id} value={m.user._id}>{m.user.name}</option>)}
                </select>
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving…' : isEdit ? 'Update' : 'Create Task'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

function AddMemberModal({ projectId, onClose }) {
  const qc = useQueryClient();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('Member');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post(`/projects/${projectId}/members`, { email, role });
      toast.success('Member added!');
      qc.invalidateQueries(['project', projectId]);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to add member');
    } finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">Add Member</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>✕</button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Member Email *</label>
              <input type="email" className="form-input" value={email} onChange={e => setEmail(e.target.value)} required placeholder="member@example.com" />
              <div className="form-error" style={{ color: 'var(--text-muted)', marginTop: 4 }}>The user must already have an account</div>
            </div>
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" value={role} onChange={e => setRole(e.target.value)}>
                <option>Member</option><option>Admin</option>
              </select>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Adding…' : 'Add Member'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [tab, setTab] = useState('kanban');
  const [taskModal, setTaskModal] = useState(null);
  const [memberModal, setMemberModal] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => api.get(`/projects/${projectId}`).then(r => r.data.data),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/tasks/${id}`),
    onSuccess: () => { qc.invalidateQueries(['project', projectId]); toast.success('Task deleted'); },
    onError: () => toast.error('Failed to delete task'),
  });

  const removeMember = async (userId) => {
    if (!confirm('Remove this member from the project?')) return;
    try {
      await api.delete(`/projects/${projectId}/members/${userId}`);
      qc.invalidateQueries(['project', projectId]);
      toast.success('Member removed');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed'); }
  };

  const updateStatus = async (taskId, status) => {
    try {
      await api.put(`/tasks/${taskId}`, { status });
      qc.invalidateQueries(['project', projectId]);
    } catch (err) { toast.error('Failed to update status'); }
  };

  if (isLoading) return <div style={{ textAlign: 'center', padding: '3rem' }}><div className="spinner" style={{ margin: 'auto' }} /></div>;
  if (!data) return <div className="empty-state"><p>Project not found.</p><button className="btn btn-secondary" onClick={() => navigate('/projects')}>Back</button></div>;

  const isAdmin = data.myRole === 'Admin';
  const tasks = data.tasks || [];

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
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="btn btn-ghost btn-icon" onClick={() => navigate('/projects')}><ArrowLeft size={18} /></button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: data.color }} />
              <h2 style={{ margin: 0 }}>{data.name}</h2>
              <span className={`badge ${isAdmin ? 'badge-admin' : 'badge-member'}`}>{data.myRole}</span>
            </div>
            {data.description && <p style={{ marginTop: 2 }}>{data.description}</p>}
          </div>
        </div>
        {isAdmin && (
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setMemberModal(true)}><UserPlus size={14} /> Add Member</button>
            <button id="new-task-btn" className="btn btn-primary btn-sm" onClick={() => setTaskModal('new')}><Plus size={14} /> New Task</button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="tabs">
        {['kanban', 'list', 'members'].map(t => (
          <button key={t} className={`tab ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* Kanban */}
      {tab === 'kanban' && (
        <div className="kanban-board">
          {STATUS_COLS.map(status => {
            const colTasks = tasks.filter(t => t.status === status);
            const colColors = { 'To Do': '#64748b', 'In Progress': '#3b82f6', 'Done': '#22c55e' };
            return (
              <div key={status} className="kanban-col">
                <div className="kanban-col-header">
                  <div className="kanban-col-title">
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: colColors[status] }} />
                    {status}
                  </div>
                  <span className="kanban-count">{colTasks.length}</span>
                </div>
                {colTasks.length === 0 && <div style={{ color: 'var(--text-muted)', fontSize: '0.8rem', textAlign: 'center', padding: '1rem' }}>No tasks</div>}
                {colTasks.map(t => (
                  <div key={t._id} className="kanban-task">
                    <div className="kanban-task-title">{t.title}</div>
                    {t.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginBottom: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{t.description}</div>}
                    <div className="kanban-task-footer">
                      <div style={{ display: 'flex', gap: 4 }}>
                        {priorityBadge(t.priority)}
                        {t.dueDate && <span className={`task-due ${!t.isOverdue ? '' : 'overdue'}`} style={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 2 }}><Calendar size={11} />{format(new Date(t.dueDate), 'MMM d')}</span>}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {t.assignedTo && <div className="avatar avatar-sm" title={t.assignedTo.name}>{t.assignedTo.name?.slice(0, 2).toUpperCase()}</div>}
                        {isAdmin && (
                          <>
                            <button className="btn btn-ghost btn-icon" style={{ width: 26, height: 26 }} onClick={() => setTaskModal(t)}><Edit2 size={12} /></button>
                            <button className="btn btn-ghost btn-icon" style={{ width: 26, height: 26, color: 'var(--danger)' }} onClick={() => { if (confirm('Delete this task?')) deleteMutation.mutate(t._id); }}><Trash2 size={12} /></button>
                          </>
                        )}
                        {!isAdmin && (
                          <select className="form-select" style={{ padding: '2px 6px', fontSize: '0.75rem', width: 'auto' }}
                            value={t.status} onChange={e => updateStatus(t._id, e.target.value)}>
                            {STATUS_COLS.map(s => <option key={s}>{s}</option>)}
                          </select>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      )}

      {/* List view */}
      {tab === 'list' && (
        <div className="card" style={{ padding: 0 }}>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Task</th><th>Status</th><th>Priority</th><th>Due Date</th><th>Assigned To</th>
                  {isAdmin && <th>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {tasks.length === 0 ? (
                  <tr><td colSpan={isAdmin ? 6 : 5} className="table-empty">No tasks in this project yet.</td></tr>
                ) : tasks.map(t => (
                  <tr key={t._id}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{t.title}</div>
                      {t.description && <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{t.description.slice(0, 60)}{t.description.length > 60 ? '…' : ''}</div>}
                    </td>
                    <td>{statusBadge(t.status)}</td>
                    <td>{priorityBadge(t.priority)}</td>
                    <td>
                      <span className={t.isOverdue ? 'text-danger' : ''} style={{ fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: 4 }}>
                        <Calendar size={13} />{format(new Date(t.dueDate), 'MMM d, yyyy')}
                      </span>
                    </td>
                    <td>
                      {t.assignedTo ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <div className="avatar avatar-sm">{t.assignedTo.name?.slice(0, 2).toUpperCase()}</div>
                          <span style={{ fontSize: '0.85rem' }}>{t.assignedTo.name}</span>
                        </div>
                      ) : <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>Unassigned</span>}
                    </td>
                    {isAdmin && (
                      <td>
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button className="btn btn-ghost btn-icon btn-sm" onClick={() => setTaskModal(t)}><Edit2 size={14} /></button>
                          <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }} onClick={() => { if (confirm('Delete?')) deleteMutation.mutate(t._id); }}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Members tab */}
      {tab === 'members' && (
        <div className="card">
          <div className="card-header">
            <div className="card-title">Team Members ({data.members?.length})</div>
            {isAdmin && <button className="btn btn-primary btn-sm" onClick={() => setMemberModal(true)}><UserPlus size={14} /> Add</button>}
          </div>
          {data.members?.map(m => (
            <div key={m.user._id} className="member-item">
              <div className="avatar">{m.user.name?.slice(0, 2).toUpperCase()}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 500, fontSize: '0.9rem' }}>{m.user.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.user.email}</div>
              </div>
              <span className={`badge ${m.role === 'Admin' ? 'badge-admin' : 'badge-member'}`}>{m.role}</span>
              {isAdmin && m.user._id !== data.createdBy?._id && (
                <button className="btn btn-ghost btn-icon btn-sm" style={{ color: 'var(--danger)' }} onClick={() => removeMember(m.user._id)}><UserMinus size={15} /></button>
              )}
            </div>
          ))}
        </div>
      )}

      {taskModal && (
        <TaskModal projectId={projectId} members={data.members} task={taskModal === 'new' ? null : taskModal} onClose={() => setTaskModal(null)} />
      )}
      {memberModal && <AddMemberModal projectId={projectId} onClose={() => setMemberModal(false)} />}
    </div>
  );
}
