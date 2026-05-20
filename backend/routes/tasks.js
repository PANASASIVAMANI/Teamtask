const express = require('express');
const { body, validationResult } = require('express-validator');
const Task = require('../models/Task');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

// Helper: check project membership inline
const getProjectAndRole = async (projectId, userId) => {
  const project = await Project.findById(projectId);
  if (!project) return { project: null, role: null };
  const member = project.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  return { project, role: member ? member.role : null };
};

// @GET /api/tasks?project=:id
router.get('/', async (req, res, next) => {
  try {
    const { project: projectId, status, priority, assignedTo } = req.query;
    if (!projectId) {
      return res.status(400).json({ success: false, message: 'Project ID is required' });
    }

    const { project, role } = await getProjectAndRole(projectId, req.user._id);
    if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
    if (!role) return res.status(403).json({ success: false, message: 'Not a project member' });

    const filter = { project: projectId };
    if (role === 'Member') {
      filter.assignedTo = req.user._id;
    } else {
      if (assignedTo) filter.assignedTo = assignedTo;
    }
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    const tasks = await Task.find(filter)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, data: tasks, role });
  } catch (err) {
    next(err);
  }
});

// @POST /api/tasks — Create task (Admin only)
router.post(
  '/',
  [
    body('title').trim().isLength({ min: 2, max: 150 }).withMessage('Title must be 2–150 characters'),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('dueDate').isISO8601().withMessage('Valid due date required'),
    body('priority').optional().isIn(['Low', 'Medium', 'High']),
    body('project').isMongoId().withMessage('Valid project ID required'),
    body('assignedTo').optional({ nullable: true }).isMongoId(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { title, description, dueDate, priority, project: projectId, assignedTo, status } = req.body;

      const { project, role } = await getProjectAndRole(projectId, req.user._id);
      if (!project) return res.status(404).json({ success: false, message: 'Project not found' });
      if (!role) return res.status(403).json({ success: false, message: 'Not a project member' });
      if (role !== 'Admin') return res.status(403).json({ success: false, message: 'Admin role required to create tasks' });

      if (assignedTo) {
        const isMember = project.members.some((m) => m.user.toString() === assignedTo);
        if (!isMember) {
          return res.status(400).json({ success: false, message: 'Assignee is not a project member' });
        }
      }

      const task = await Task.create({
        title,
        description,
        dueDate,
        priority: priority || 'Medium',
        project: projectId,
        assignedTo: assignedTo || null,
        status: status || 'To Do',
        createdBy: req.user._id,
      });

      await task.populate('assignedTo', 'name email');
      await task.populate('createdBy', 'name email');

      res.status(201).json({ success: true, message: 'Task created', data: task });
    } catch (err) {
      next(err);
    }
  }
);

// @GET /api/tasks/:taskId
router.get('/:taskId', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId)
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .populate('project', 'name color');

    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const { role } = await getProjectAndRole(task.project._id, req.user._id);
    if (!role) return res.status(403).json({ success: false, message: 'Access denied' });

    if (role === 'Member' && task.assignedTo?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    res.json({ success: true, data: task, role });
  } catch (err) {
    next(err);
  }
});

// @PUT /api/tasks/:taskId
router.put(
  '/:taskId',
  [
    body('title').optional().trim().isLength({ min: 2, max: 150 }),
    body('description').optional().trim().isLength({ max: 1000 }),
    body('dueDate').optional().isISO8601(),
    body('priority').optional().isIn(['Low', 'Medium', 'High']),
    body('status').optional().isIn(['To Do', 'In Progress', 'Done']),
    body('assignedTo').optional({ nullable: true }).isMongoId(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const task = await Task.findById(req.params.taskId);
      if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

      const { project, role } = await getProjectAndRole(task.project, req.user._id);
      if (!role) return res.status(403).json({ success: false, message: 'Access denied' });

      if (role === 'Member') {
        if (task.assignedTo?.toString() !== req.user._id.toString()) {
          return res.status(403).json({ success: false, message: 'You can only update tasks assigned to you' });
        }
        const attemptedFields = Object.keys(req.body);
        const invalidFields = attemptedFields.filter((f) => f !== 'status');
        if (invalidFields.length > 0) {
          return res.status(403).json({ success: false, message: 'Members can only update task status' });
        }
      }

      const updates = { ...req.body, updatedAt: Date.now() };

      if (updates.assignedTo && role === 'Admin' && project) {
        const isMember = project.members.some((m) => m.user.toString() === updates.assignedTo);
        if (!isMember) {
          return res.status(400).json({ success: false, message: 'Assignee is not a project member' });
        }
      }

      const updatedTask = await Task.findByIdAndUpdate(req.params.taskId, updates, {
        new: true, runValidators: true,
      })
        .populate('assignedTo', 'name email')
        .populate('createdBy', 'name email');

      res.json({ success: true, message: 'Task updated', data: updatedTask });
    } catch (err) {
      next(err);
    }
  }
);

// @DELETE /api/tasks/:taskId — Admin only
router.delete('/:taskId', async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.taskId);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    const { role } = await getProjectAndRole(task.project, req.user._id);
    if (!role) return res.status(403).json({ success: false, message: 'Access denied' });
    if (role !== 'Admin') return res.status(403).json({ success: false, message: 'Admin role required' });

    await Task.findByIdAndDelete(req.params.taskId);
    res.json({ success: true, message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
