import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { Edit2, Plus, Trash2, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../lib/api';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#3b82f6', '#8b5cf6'];

function ProjectModal({ project, onClose }) {
  const qc = useQueryClient();
  const isEdit = !!project;
  const [form, setForm] = useState({
    name: project?.name || '',
    description: project?.description || '',
    color: project?.color || COLORS[0],
  });
  const [loading, setLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/projects/${project._id}`, form);
        toast.success('Project updated');
      } else {
        await api.post('/projects', form);
        toast.success('Project created');
      }
      qc.invalidateQueries(['projects']);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save project');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal">
        <div className="modal-header">
          <div className="modal-title">{isEdit ? 'Edit Project' : 'New Project'}</div>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>x</button>
        </div>
        <form onSubmit={submit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Name *</label>
              <input className="form-input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <textarea className="form-input form-textarea" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label">Color</label>
              <div className="swatches">
                {COLORS.map((color) => (
                  <button key={color} type="button" className={`swatch ${form.color === color ? 'active' : ''}`} style={{ background: color }} onClick={() => setForm({ ...form, color })} aria-label={color} />
                ))}
              </div>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Saving...' : 'Save'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function ProjectsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [modal, setModal] = useState(null);
  const { data: projects = [], isLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: () => api.get('/projects').then((res) => res.data.data),
  });

  const remove = useMutation({
    mutationFn: (id) => api.delete(`/projects/${id}`),
    onSuccess: () => {
      qc.invalidateQueries(['projects']);
      toast.success('Project deleted');
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to delete project'),
  });

  const deleteProject = (event, project) => {
    event.stopPropagation();
    if (confirm(`Delete "${project.name}" and all its tasks?`)) remove.mutate(project._id);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h2>Projects</h2>
          <p>Manage your collaborative workspaces</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({})}><Plus size={16} /> New Project</button>
      </div>

      {isLoading ? <div className="loading-inline"><div className="spinner" /></div> : projects.length === 0 ? (
        <div className="empty-state">
          <h3>No projects yet</h3>
          <p>Create your first project and invite your team.</p>
          <button className="btn btn-primary" onClick={() => setModal({})}>Create Project</button>
        </div>
      ) : (
        <div className="projects-grid">
          {projects.map((project) => {
            const pct = project.taskCount ? Math.round((project.completedCount / project.taskCount) * 100) : 0;
            return (
              <div key={project._id} className="project-card" style={{ '--project-color': project.color }} onClick={() => navigate(`/projects/${project._id}`)}>
                <div className="project-card-header">
                  <div>
                    <div className="project-name">{project.name}</div>
                    {project.description && <div className="project-desc">{project.description}</div>}
                  </div>
                  {project.myRole === 'Admin' && (
                    <div className="flex gap-2" onClick={(event) => event.stopPropagation()}>
                      <button className="btn btn-ghost btn-icon btn-sm" title="Edit" onClick={() => setModal(project)}><Edit2 size={14} /></button>
                      <button className="btn btn-ghost btn-icon btn-sm text-danger" title="Delete" onClick={(event) => deleteProject(event, project)}><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
                <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%`, background: project.color }} /></div>
                <div className="project-meta">
                  <span className="project-stat">{project.taskCount} tasks ({pct}%)</span>
                  <span className="project-stat"><Users size={13} />{project.members?.length || 0} members</span>
                  <span className={`badge ${project.myRole === 'Admin' ? 'badge-admin' : 'badge-member'}`}>{project.myRole}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: '1rem' }}>
        <Link to="/tasks" className="text-muted fs-sm">View my assigned tasks</Link>
      </div>
      {modal && <ProjectModal project={modal._id ? modal : null} onClose={() => setModal(null)} />}
    </div>
  );
}
