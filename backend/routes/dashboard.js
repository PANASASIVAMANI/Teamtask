const express = require('express');
const Task = require('../models/Task');
const Project = require('../models/Project');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// @GET /api/dashboard
router.get('/', async (req, res, next) => {
  try {
    const userId = req.user._id;

    // Get all projects user belongs to
    const projects = await Project.find({ 'members.user': userId });
    const projectIds = projects.map((p) => p._id);

    // All tasks across user's projects
    const allTasks = await Task.find({ project: { $in: projectIds } })
      .populate('assignedTo', 'name email')
      .populate('project', 'name color');

    // Tasks assigned to current user
    const myTasks = await Task.find({ assignedTo: userId })
      .populate('project', 'name color')
      .sort({ dueDate: 1 });

    const now = new Date();

    const totalTasks = allTasks.length;
    const todoCount = allTasks.filter((t) => t.status === 'To Do').length;
    const inProgressCount = allTasks.filter((t) => t.status === 'In Progress').length;
    const doneCount = allTasks.filter((t) => t.status === 'Done').length;
    const overdueCount = allTasks.filter(
      (t) => t.status !== 'Done' && new Date(t.dueDate) < now
    ).length;

    // Admin projects for workload stats
    const adminProjectIds = projects
      .filter((p) => {
        const m = p.members.find((m) => m.user.toString() === userId.toString());
        return m && m.role === 'Admin';
      })
      .map((p) => p._id);

    const tasksPerUser = await Task.aggregate([
      {
        $match: {
          project: { $in: adminProjectIds },
          assignedTo: { $ne: null },
        },
      },
      { $group: { _id: '$assignedTo', count: { $sum: 1 } } },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user',
        },
      },
      { $unwind: '$user' },
      { $project: { name: '$user.name', email: '$user.email', count: 1 } },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    const tasksByProject = projects.map((p) => ({
      _id: p._id,
      name: p.name,
      color: p.color,
      total: allTasks.filter(
        (t) => t.project && t.project._id && t.project._id.toString() === p._id.toString()
      ).length,
      done: allTasks.filter(
        (t) =>
          t.project &&
          t.project._id &&
          t.project._id.toString() === p._id.toString() &&
          t.status === 'Done'
      ).length,
    }));

    const overdueTasks = allTasks
      .filter((t) => t.status !== 'Done' && new Date(t.dueDate) < now)
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);

    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const upcomingTasks = myTasks
      .filter((t) => {
        const due = new Date(t.dueDate);
        return t.status !== 'Done' && due >= now && due <= nextWeek;
      })
      .slice(0, 5);

    res.json({
      success: true,
      data: {
        summary: {
          totalProjects: projects.length,
          totalTasks,
          todoCount,
          inProgressCount,
          doneCount,
          overdueCount,
          myTaskCount: myTasks.length,
          completionRate: totalTasks
            ? Math.round((doneCount / totalTasks) * 100)
            : 0,
        },
        tasksByProject,
        tasksPerUser,
        overdueTasks,
        upcomingTasks,
        myTasks: myTasks.slice(0, 10),
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
