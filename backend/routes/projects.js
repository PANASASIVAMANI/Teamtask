const express = require('express');
const { body, validationResult } = require('express-validator');
const Project = require('../models/Project');
const Task = require('../models/Task');
const User = require('../models/User');
const { protect } = require('../middleware/auth');
const { requireProjectAdmin, requireProjectMember } = require('../middleware/roles');

const router = express.Router();

// All routes require auth
router.use(protect);

// @GET /api/projects — Get all projects user is part of
router.get('/', async (req, res, next) => {
  try {
    const projects = await Project.find({ 'members.user': req.user._id })
      .populate('members.user', 'name email')
      .populate('createdBy', 'name email')
      .sort({ updatedAt: -1 });

    // Attach task counts
    const projectsWithCounts = await Promise.all(
      projects.map(async (p) => {
        const taskCount = await Task.countDocuments({ project: p._id });
        const completedCount = await Task.countDocuments({ project: p._id, status: 'Done' });
        const myRole = p.members.find(m => m.user._id.toString() === req.user._id.toString())?.role;
        return { ...p.toJSON(), taskCount, completedCount, myRole };
      })
    );

    res.json({ success: true, data: projectsWithCounts });
  } catch (err) {
    next(err);
  }
});

// @POST /api/projects — Create a project
router.post(
  '/',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2–100 characters'),
    body('description').optional().trim().isLength({ max: 500 }),
    body('color').optional().isHexColor().withMessage('Invalid color'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

      const { name, description, color } = req.body;

      const project = await Project.create({
        name,
        description,
        color: color || '#6366f1',
        createdBy: req.user._id,
        members: [{ user: req.user._id, role: 'Admin' }],
      });

      await project.populate('members.user', 'name email');
      await project.populate('createdBy', 'name email');

      res.status(201).json({ success: true, message: 'Project created', data: project });
    } catch (err) {
      next(err);
    }
  }
);

// @GET /api/projects/:projectId — Get single project
router.get('/:projectId', requireProjectMember, async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId)
      .populate('members.user', 'name email')
      .populate('createdBy', 'name email');

    const tasks = await Task.find({ project: req.params.projectId })
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email')
      .sort({ createdAt: -1 });

    const myRole = project.members.find(m => m.user._id.toString() === req.user._id.toString())?.role;

    res.json({ success: true, data: { ...project.toJSON(), tasks, myRole } });
  } catch (err) {
    next(err);
  }
});

// @PUT /api/projects/:projectId — Update project (Admin only)
router.put(
  '/:projectId',
  requireProjectAdmin,
  [
    body('name').optional().trim().isLength({ min: 2, max: 100 }),
    body('description').optional().trim().isLength({ max: 500 }),
    body('color').optional().isHexColor(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) return res.status(400).json({ success: false, errors: errors.array() });

      const { name, description, color } = req.body;
      const update = {};
      if (name) update.name = name;
      if (description !== undefined) update.description = description;
      if (color) update.color = color;
      update.updatedAt = Date.now();

      const project = await Project.findByIdAndUpdate(req.params.projectId, update, { new: true, runValidators: true })
        .populate('members.user', 'name email')
        .populate('createdBy', 'name email');

      res.json({ success: true, message: 'Project updated', data: project });
    } catch (err) {
      next(err);
    }
  }
);

// @DELETE /api/projects/:projectId — Delete project (Admin only)
router.delete('/:projectId', requireProjectAdmin, async (req, res, next) => {
  try {
    await Task.deleteMany({ project: req.params.projectId });
    await Project.findByIdAndDelete(req.params.projectId);
    res.json({ success: true, message: 'Project and all associated tasks deleted' });
  } catch (err) {
    next(err);
  }
});

// @POST /api/projects/:projectId/members — Add member (Admin only)
router.post('/:projectId/members', requireProjectAdmin, async (req, res, next) => {
  try {
    const { email, role } = req.body;

    if (!email) return res.status(400).json({ success: false, message: 'Email is required' });

    const userToAdd = await User.findOne({ email: email.toLowerCase().trim() });
    if (!userToAdd) return res.status(404).json({ success: false, message: 'User not found with that email' });

    const project = req.project;
    const alreadyMember = project.members.some(m => m.user.toString() === userToAdd._id.toString());
    if (alreadyMember) return res.status(409).json({ success: false, message: 'User is already a member' });

    project.members.push({ user: userToAdd._id, role: role || 'Member' });
    await project.save();
    await project.populate('members.user', 'name email');

    res.json({ success: true, message: 'Member added', data: project });
  } catch (err) {
    next(err);
  }
});

// @DELETE /api/projects/:projectId/members/:userId — Remove member (Admin only)
router.delete('/:projectId/members/:userId', requireProjectAdmin, async (req, res, next) => {
  try {
    const project = req.project;

    if (project.createdBy.toString() === req.params.userId) {
      return res.status(400).json({ success: false, message: 'Cannot remove the project creator' });
    }

    project.members = project.members.filter(m => m.user.toString() !== req.params.userId);
    await project.save();
    await project.populate('members.user', 'name email');

    // Unassign tasks from removed user
    await Task.updateMany(
      { project: project._id, assignedTo: req.params.userId },
      { assignedTo: null }
    );

    res.json({ success: true, message: 'Member removed', data: project });
  } catch (err) {
    next(err);
  }
});

// @PUT /api/projects/:projectId/members/:userId/role — Update member role (Admin only)
router.put('/:projectId/members/:userId/role', requireProjectAdmin, async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['Admin', 'Member'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be Admin or Member' });
    }

    const project = req.project;
    const member = project.members.find(m => m.user.toString() === req.params.userId);
    if (!member) return res.status(404).json({ success: false, message: 'Member not found' });

    member.role = role;
    await project.save();
    await project.populate('members.user', 'name email');

    res.json({ success: true, message: 'Role updated', data: project });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
