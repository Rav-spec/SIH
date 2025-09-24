const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Drill = require('../models/Drill');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/drills
// @desc    Get drills with filters
// @access  Private
router.get('/', auth, [
  query('type').optional().isIn(['fire', 'earthquake', 'flood', 'cyclone', 'evacuation', 'medical', 'lockdown', 'custom']),
  query('mode').optional().isIn(['physical', 'virtual', 'hybrid']),
  query('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled', 'postponed']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      type,
      mode,
      status,
      upcoming,
      page = 1,
      limit = 20
    } = req.query;

    // Build filter object
    const filter = {
      institution: req.user.institution._id,
      isActive: true
    };

    if (type) filter.type = type;
    if (mode) filter.mode = mode;
    if (status) filter.status = status;

    // Filter for upcoming drills
    if (upcoming === 'true') {
      const now = new Date();
      filter.scheduledFor = { $gte: now };
      filter.status = 'scheduled';
    }

    const skip = (page - 1) * limit;

    const drills = await Drill.find(filter)
      .populate('createdBy', 'firstName lastName')
      .populate('participants.specificUsers', 'firstName lastName email')
      .sort({ scheduledFor: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Drill.countDocuments(filter);

    res.json({
      drills: drills.map(drill => ({
        id: drill._id,
        title: drill.title,
        description: drill.description,
        type: drill.type,
        mode: drill.mode,
        scheduledFor: drill.scheduledFor,
        duration: drill.duration,
        location: drill.location,
        status: drill.status,
        createdBy: drill.createdBy,
        participants: {
          allStudents: drill.participants.allStudents,
          allStaff: drill.participants.allStaff,
          specificUsers: drill.participants.specificUsers,
          departments: drill.participants.departments,
          years: drill.participants.years
        },
        results: drill.getStatistics(),
        isUpcoming: drill.isUpcoming(),
        isOverdue: drill.isOverdue(),
        createdAt: drill.createdAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get drills error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/drills/:id
// @desc    Get specific drill
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const drill = await Drill.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email')
      .populate('participants.specificUsers', 'firstName lastName email studentId department year')
      .populate('results.issues.reportedBy', 'firstName lastName')
      .populate('results.feedback.userId', 'firstName lastName');

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    // Check if user has access to this drill
    if (!drill.institution.equals(req.user.institution._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json({
      id: drill._id,
      title: drill.title,
      description: drill.description,
      type: drill.type,
      mode: drill.mode,
      institution: drill.institution,
      createdBy: drill.createdBy,
      scheduledFor: drill.scheduledFor,
      duration: drill.duration,
      location: drill.location,
      instructions: drill.instructions,
      virtualContent: drill.virtualContent,
      scoring: drill.scoring,
      status: drill.status,
      participants: drill.participants,
      results: {
        ...drill.results,
        statistics: drill.getStatistics()
      },
      notifications: drill.notifications,
      isActive: drill.isActive,
      tags: drill.tags,
      learningObjectives: drill.learningObjectives,
      isUpcoming: drill.isUpcoming(),
      isOverdue: drill.isOverdue(),
      createdAt: drill.createdAt,
      updatedAt: drill.updatedAt
    });
  } catch (error) {
    console.error('Get drill error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/drills
// @desc    Create new drill
// @access  Private (Teachers and Administrators)
router.post('/', auth, authorize('teacher', 'administrator', 'super_admin'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('type').isIn(['fire', 'earthquake', 'flood', 'cyclone', 'evacuation', 'medical', 'lockdown', 'custom']).withMessage('Invalid drill type'),
  body('mode').isIn(['physical', 'virtual', 'hybrid']).withMessage('Invalid drill mode'),
  body('scheduledFor').isISO8601().withMessage('Invalid scheduled date'),
  body('duration').isInt({ min: 1 }).withMessage('Duration must be at least 1 minute'),
  body('participants').isObject().withMessage('Participants configuration is required'),
  body('learningObjectives').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const drillData = {
      ...req.body,
      institution: req.user.institution._id,
      createdBy: req.user._id
    };

    const drill = new Drill(drillData);
    await drill.save();

    await drill.populate('createdBy', 'firstName lastName');

    res.status(201).json({
      message: 'Drill created successfully',
      drill: {
        id: drill._id,
        title: drill.title,
        description: drill.description,
        type: drill.type,
        mode: drill.mode,
        scheduledFor: drill.scheduledFor,
        duration: drill.duration,
        location: drill.location,
        createdBy: drill.createdBy,
        status: drill.status,
        createdAt: drill.createdAt
      }
    });
  } catch (error) {
    console.error('Create drill error:', error);
    res.status(500).json({ message: 'Server error during drill creation' });
  }
});

// @route   PUT /api/drills/:id
// @desc    Update drill
// @access  Private (Drill creator or Administrators)
router.put('/:id', auth, [
  body('title').optional().trim().isLength({ min: 3 }),
  body('description').optional().trim().isLength({ min: 10 }),
  body('scheduledFor').optional().isISO8601(),
  body('duration').optional().isInt({ min: 1 }),
  body('status').optional().isIn(['scheduled', 'in_progress', 'completed', 'cancelled', 'postponed'])
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    // Check permissions
    const isCreator = drill.createdBy.equals(req.user._id);
    const isAdmin = ['administrator', 'super_admin'].includes(req.user.role);
    const isSameInstitution = drill.institution.equals(req.user.institution._id);

    if (!isCreator && !isAdmin && !isSameInstitution) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const allowedUpdates = [
      'title', 'description', 'scheduledFor', 'duration', 'location',
      'instructions', 'virtualContent', 'scoring', 'status', 'participants',
      'tags', 'learningObjectives'
    ];

    const updates = {};
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    const updatedDrill = await Drill.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('createdBy', 'firstName lastName');

    res.json({
      message: 'Drill updated successfully',
      drill: {
        id: updatedDrill._id,
        title: updatedDrill.title,
        description: updatedDrill.description,
        type: updatedDrill.type,
        mode: updatedDrill.mode,
        scheduledFor: updatedDrill.scheduledFor,
        duration: updatedDrill.duration,
        status: updatedDrill.status,
        createdBy: updatedDrill.createdBy,
        updatedAt: updatedDrill.updatedAt
      }
    });
  } catch (error) {
    console.error('Update drill error:', error);
    res.status(500).json({ message: 'Server error during drill update' });
  }
});

// @route   POST /api/drills/:id/start
// @desc    Start a drill
// @access  Private (Drill creator or Administrators)
router.post('/:id/start', auth, authorize('teacher', 'administrator', 'super_admin'), async (req, res) => {
  try {
    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    if (drill.status !== 'scheduled') {
      return res.status(400).json({ message: 'Drill is not in scheduled status' });
    }

    drill.status = 'in_progress';
    drill.results.duration = 0; // Start timing
    await drill.save();

    res.json({
      message: 'Drill started successfully',
      drill: {
        id: drill._id,
        title: drill.title,
        status: drill.status,
        startedAt: new Date()
      }
    });
  } catch (error) {
    console.error('Start drill error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/drills/:id/complete
// @desc    Complete a drill
// @access  Private (Drill creator or Administrators)
router.post('/:id/complete', auth, authorize('teacher', 'administrator', 'super_admin'), [
  body('actualDuration').optional().isInt({ min: 0 }),
  body('notes').optional().trim()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { actualDuration, notes } = req.body;
    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    if (drill.status !== 'in_progress') {
      return res.status(400).json({ message: 'Drill is not in progress' });
    }

    drill.status = 'completed';
    if (actualDuration) {
      drill.results.duration = actualDuration;
    }

    // Add completion notes if provided
    if (notes) {
      drill.results.issues.push({
        description: `Completion notes: ${notes}`,
        severity: 'low',
        reportedBy: req.user._id,
        timestamp: new Date()
      });
    }

    await drill.save();

    res.json({
      message: 'Drill completed successfully',
      drill: {
        id: drill._id,
        title: drill.title,
        status: drill.status,
        completedAt: new Date(),
        duration: drill.results.duration,
        statistics: drill.getStatistics()
      }
    });
  } catch (error) {
    console.error('Complete drill error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/drills/:id/participate
// @desc    Participate in a drill
// @access  Private
router.post('/:id/participate', auth, [
  body('score').optional().isInt({ min: 0, max: 100 }),
  body('status').isIn(['completed', 'incomplete', 'failed']).withMessage('Invalid participation status'),
  body('feedback').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { score, status, feedback } = req.body;
    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    if (drill.status !== 'in_progress') {
      return res.status(400).json({ message: 'Drill is not currently in progress' });
    }

    // Add participant result
    await drill.addParticipantResult(req.user._id, score || 0, status, new Date());

    // Add feedback if provided
    if (feedback) {
      await drill.addFeedback(req.user._id, 0, feedback, '');
    }

    // Update user's drill participation
    const user = await User.findById(req.user._id);
    const existingParticipation = user.drillParticipation.find(p => p.drillId.equals(drill._id));
    
    if (existingParticipation) {
      existingParticipation.score = score || 0;
      existingParticipation.status = status;
      existingParticipation.completedAt = new Date();
    } else {
      user.drillParticipation.push({
        drillId: drill._id,
        score: score || 0,
        status: status,
        completedAt: new Date()
      });
    }

    await user.save();

    res.json({
      message: 'Participation recorded successfully',
      score: score || 0,
      status: status
    });
  } catch (error) {
    console.error('Participate in drill error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/drills/:id/feedback
// @desc    Submit drill feedback
// @access  Private
router.post('/:id/feedback', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comments').optional().trim().isLength({ max: 1000 }),
  body('suggestions').optional().trim().isLength({ max: 1000 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { rating, comments, suggestions } = req.body;
    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    await drill.addFeedback(req.user._id, rating, comments, suggestions);

    res.json({
      message: 'Feedback submitted successfully',
      averageRating: drill.results.feedback.length > 0 
        ? drill.results.feedback.reduce((sum, f) => sum + f.rating, 0) / drill.results.feedback.length
        : 0
    });
  } catch (error) {
    console.error('Submit feedback error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/drills/:id/report-issue
// @desc    Report an issue during drill
// @access  Private
router.post('/:id/report-issue', auth, [
  body('description').trim().isLength({ min: 10, max: 500 }).withMessage('Description must be between 10 and 500 characters'),
  body('severity').isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity level')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { description, severity } = req.body;
    const drill = await Drill.findById(req.params.id);

    if (!drill) {
      return res.status(404).json({ message: 'Drill not found' });
    }

    await drill.addIssue(description, severity, req.user._id);

    res.json({
      message: 'Issue reported successfully',
      issue: {
        description,
        severity,
        reportedBy: req.user._id,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Report issue error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

