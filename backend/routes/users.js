const express = require('express');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// @GET /api/users/search?q=email
router.get('/search', async (req, res, next) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Search query must be at least 2 characters',
      });
    }

    const users = await User.find({
      $or: [
        { email: { $regex: q, $options: 'i' } },
        { name: { $regex: q, $options: 'i' } },
      ],
      _id: { $ne: req.user._id },
    })
      .select('name email')
      .limit(10);

    res.json({ success: true, data: users });
  } catch (err) {
    next(err);
  }
});

// @GET /api/users/me
router.get('/me', async (req, res) => {
  res.json({ success: true, data: req.user });
});

// @PUT /api/users/me
router.put('/me', async (req, res, next) => {
  try {
    const { name } = req.body;
    if (!name || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Name must be at least 2 characters',
      });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { name: name.trim() },
      { new: true, runValidators: true }
    );

    res.json({ success: true, message: 'Profile updated', data: user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
