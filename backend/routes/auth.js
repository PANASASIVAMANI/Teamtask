const express = require('express');
const { body, validationResult } = require('express-validator');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const sendEmail = require('../utils/sendEmail');

const router = express.Router();

// Helper: generate JWT
const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// Helper: send validation errors
const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }
};

// @POST /api/auth/signup
router.post(
  '/signup',
  [
    body('name').trim().isLength({ min: 2, max: 50 }).withMessage('Name must be 2–50 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Enter a valid email'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  ],
  async (req, res, next) => {
    try {
      const valErr = handleValidation(req, res);
      if (valErr) return;

      const { name, email, password } = req.body;

      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(409).json({ success: false, message: 'Email already registered' });
      }

      const user = await User.create({ name, email, password });
      const token = generateToken(user._id);

      res.status(201).json({
        success: true,
        message: 'Account created successfully',
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          initials: user.initials,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// @POST /api/auth/login
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Enter a valid email'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res, next) => {
    try {
      const valErr = handleValidation(req, res);
      if (valErr) return;

      const { email, password } = req.body;

      const user = await User.findOne({ email }).select('+password');
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const isMatch = await user.comparePassword(password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid email or password' });
      }

      const token = generateToken(user._id);

      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          _id: user._id,
          name: user.name,
          email: user.email,
          initials: user.initials,
          createdAt: user.createdAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// @POST /api/auth/forgot-password
router.post(
  '/forgot-password',
  [body('email').isEmail().normalizeEmail().withMessage('Enter a valid email')],
  async (req, res, next) => {
    try {
      const valErr = handleValidation(req, res);
      if (valErr) return;

      const user = await User.findOne({ email: req.body.email });
      const genericMessage = 'If an account exists for that email, a reset link has been prepared.';

      if (!user) {
        return res.json({ success: true, message: genericMessage });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      user.resetPasswordToken = crypto.createHash('sha256').update(resetToken).digest('hex');
      user.resetPasswordExpires = Date.now() + 15 * 60 * 1000;
      await user.save({ validateBeforeSave: false });

      const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
      const resetUrl = `${frontendUrl}/reset-password/${resetToken}`;
      const appName = process.env.APP_NAME || 'TeamTask';
      const deliveryMode = process.env.RESET_LINK_DELIVERY || 'local';

      if (deliveryMode === 'email') {
        try {
          await sendEmail({
            to: user.email,
            subject: `${appName} password reset`,
            text: `Reset your ${appName} password using this link: ${resetUrl}\n\nThis link expires in 15 minutes.`,
            html: `
              <div style="font-family:Arial,sans-serif;line-height:1.6;color:#111827">
                <h2>Reset your ${appName} password</h2>
                <p>Use the button below to choose a new password. This link expires in 15 minutes.</p>
                <p>
                  <a href="${resetUrl}" style="display:inline-block;background:#6366f1;color:#ffffff;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:700">
                    Reset Password
                  </a>
                </p>
                <p>If you did not request this, you can ignore this email.</p>
              </div>
            `,
          });
        } catch (mailErr) {
          user.resetPasswordToken = undefined;
          user.resetPasswordExpires = undefined;
          await user.save({ validateBeforeSave: false });
          return res.status(500).json({
            success: false,
            message: mailErr.message || 'Could not send reset email. Please try again later.',
          });
        }

        return res.json({
          success: true,
          message: genericMessage,
        });
      }

      res.json({
        success: true,
        message: 'Reset link generated locally. Use the link below to continue.',
        resetUrl,
      });
    } catch (err) {
      next(err);
    }
  }
);

// @POST /api/auth/reset-password/:token
router.post(
  '/reset-password/:token',
  [body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')],
  async (req, res, next) => {
    try {
      const valErr = handleValidation(req, res);
      if (valErr) return;

      const hashedToken = crypto.createHash('sha256').update(req.params.token).digest('hex');
      const user = await User.findOne({
        resetPasswordToken: hashedToken,
        resetPasswordExpires: { $gt: Date.now() },
      });

      if (!user) {
        return res.status(400).json({ success: false, message: 'Reset link is invalid or expired' });
      }

      user.password = req.body.password;
      user.resetPasswordToken = undefined;
      user.resetPasswordExpires = undefined;
      await user.save();

      res.json({ success: true, message: 'Password reset successful' });
    } catch (err) {
      next(err);
    }
  }
);

// @GET /api/auth/me
const { protect } = require('../middleware/auth');
router.get('/me', protect, async (req, res) => {
  res.json({ success: true, user: req.user });
});

module.exports = router;
