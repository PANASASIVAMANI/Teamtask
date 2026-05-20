const Project = require('../models/Project');

// Middleware: check if user is a member of the project
const requireProjectMember = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId || req.body.project);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const member = project.members.find(m => m.user.toString() === req.user._id.toString());
    if (!member) {
      return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this project.' });
    }

    req.project = project;
    req.projectRole = member.role;
    next();
  } catch (err) {
    next(err);
  }
};

// Middleware: check if user is admin of the project
const requireProjectAdmin = async (req, res, next) => {
  try {
    const project = await Project.findById(req.params.projectId || req.body.project);
    if (!project) {
      return res.status(404).json({ success: false, message: 'Project not found' });
    }

    const member = project.members.find(m => m.user.toString() === req.user._id.toString());
    if (!member) {
      return res.status(403).json({ success: false, message: 'Access denied. You are not a member of this project.' });
    }

    if (member.role !== 'Admin') {
      return res.status(403).json({ success: false, message: 'Access denied. Admin role required.' });
    }

    req.project = project;
    req.projectRole = 'Admin';
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = { requireProjectMember, requireProjectAdmin };
