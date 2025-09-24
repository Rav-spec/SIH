const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Content = require('../models/Content');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/content
// @desc    Get content with filters
// @access  Private
router.get('/', auth, [
  query('category').optional().isIn(['earthquake', 'flood', 'cyclone', 'landslide', 'fire', 'medical', 'general']),
  query('type').optional().isIn(['video', 'interactive', 'quiz', 'simulation', 'document', 'infographic']),
  query('difficulty').optional().isIn(['beginner', 'intermediate', 'advanced']),
  query('region').optional().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      category,
      type,
      difficulty,
      region,
      search,
      page = 1,
      limit = 20
    } = req.query;

    // Build filter object
    const filter = {
      isActive: true,
      $or: [
        { isPublic: true },
        { 'metadata.institution': req.user.institution._id }
      ]
    };

    if (category) filter.category = category;
    if (type) filter.type = type;
    if (difficulty) filter.difficulty = difficulty;
    if (region) filter.region = region;

    // Add search functionality
    if (search) {
      filter.$and = [
        {
          $or: [
            { title: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } },
            { 'metadata.tags': { $in: [new RegExp(search, 'i')] } }
          ]
        }
      ];
    }

    // Add target audience filter
    const targetAudienceFilter = {
      $or: [
        { targetAudience: 'all' },
        { targetAudience: req.user.role }
      ]
    };

    const skip = (page - 1) * limit;

    const contents = await Content.find({ ...filter, ...targetAudienceFilter })
      .populate('metadata.author', 'firstName lastName')
      .populate('metadata.institution', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Content.countDocuments({ ...filter, ...targetAudienceFilter });

    res.json({
      contents: contents.map(content => ({
        id: content._id,
        title: content.title,
        description: content.description,
        type: content.type,
        category: content.category,
        difficulty: content.difficulty,
        region: content.region,
        author: content.metadata.author,
        institution: content.metadata.institution,
        estimatedTime: content.estimatedTime,
        points: content.points,
        engagement: {
          views: content.engagement.views,
          completions: content.engagement.completions,
          averageScore: content.engagement.averageScore,
          averageRating: content.getAverageRating(),
          completionRate: content.getCompletionRate()
        },
        accessibility: content.accessibility,
        createdAt: content.createdAt,
        updatedAt: content.updatedAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/content/:id
// @desc    Get specific content
// @access  Private
router.get('/:id', auth, async (req, res) => {
  try {
    const content = await Content.findById(req.params.id)
      .populate('metadata.author', 'firstName lastName')
      .populate('metadata.institution', 'name');

    if (!content) {
      return res.status(404).json({ message: 'Content not found' });
    }

    // Check access permissions
    if (!content.isPublic && !content.metadata.institution._id.equals(req.user.institution._id)) {
      return res.status(403).json({ message: 'Access denied' });
    }

    // Add view
    await content.addView();

    res.json({
      id: content._id,
      title: content.title,
      description: content.description,
      type: content.type,
      category: content.category,
      difficulty: content.difficulty,
      region: content.region,
      content: content.content,
      author: content.metadata.author,
      institution: content.metadata.institution,
      tags: content.metadata.tags,
      language: content.metadata.language,
      version: content.metadata.version,
      lastUpdated: content.metadata.lastUpdated,
      estimatedTime: content.estimatedTime,
      points: content.points,
      learningObjectives: content.learningObjectives,
      prerequisites: content.prerequisites,
      engagement: {
        views: content.engagement.views,
        completions: content.engagement.completions,
        averageScore: content.engagement.averageScore,
        averageRating: content.getAverageRating(),
        completionRate: content.getCompletionRate(),
        ratings: content.engagement.ratings
      },
      accessibility: content.accessibility,
      createdAt: content.createdAt,
      updatedAt: content.updatedAt
    });
  } catch (error) {
    console.error('Get content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/content
// @desc    Create new content
// @access  Private (Teachers and Administrators)
router.post('/', auth, authorize('teacher', 'administrator', 'super_admin'), [
  body('title').trim().isLength({ min: 3 }).withMessage('Title must be at least 3 characters'),
  body('description').trim().isLength({ min: 10 }).withMessage('Description must be at least 10 characters'),
  body('type').isIn(['video', 'interactive', 'quiz', 'simulation', 'document', 'infographic']).withMessage('Invalid content type'),
  body('category').isIn(['earthquake', 'flood', 'cyclone', 'landslide', 'fire', 'medical', 'general']).withMessage('Invalid category'),
  body('difficulty').optional().isIn(['beginner', 'intermediate', 'advanced']),
  body('region').notEmpty().withMessage('Region is required'),
  body('targetAudience').isArray().withMessage('Target audience must be an array'),
  body('learningObjectives').optional().isArray(),
  body('estimatedTime').optional().isInt({ min: 1 }),
  body('points').optional().isInt({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const contentData = {
      ...req.body,
      'metadata.author': req.user._id,
      'metadata.institution': req.user.institution._id,
      'metadata.tags': req.body.tags || [],
      'metadata.language': req.body.language || 'en',
      'metadata.version': '1.0',
      'metadata.lastUpdated': new Date()
    };

    const content = new Content(contentData);
    await content.save();

    await content.populate('metadata.author', 'firstName lastName');
    await content.populate('metadata.institution', 'name');

    res.status(201).json({
      message: 'Content created successfully',
      content: {
        id: content._id,
        title: content.title,
        description: content.description,
        type: content.type,
        category: content.category,
        difficulty: content.difficulty,
        region: content.region,
        author: content.metadata.author,
        institution: content.metadata.institution,
        estimatedTime: content.estimatedTime,
        points: content.points,
        createdAt: content.createdAt
      }
    });
  } catch (error) {
    console.error('Create content error:', error);
    res.status(500).json({ message: 'Server error during content creation' });
  }
});

// @route   PUT /api/content/:id
// @desc    Update content
// @access  Private (Content author or Administrators)
router.put('/:id', auth, [
  body('title').optional().trim().isLength({ min: 3 }),
  body('description').optional().trim().isLength({ min: 10 }),
  body('difficulty').optional().isIn(['beginner', 'intermediate', 'advanced']),
  body('learningObjectives').optional().isArray(),
  body('estimatedTime').optional().isInt({ min: 1 }),
  body('points').optional().isInt({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const content = await Content.findById(req.params.id);

    if (!content) {
      return res.status(404).json({ message: 'Content not found' });
    }

    // Check permissions
    const isAuthor = content.metadata.author.equals(req.user._id);
    const isAdmin = ['administrator', 'super_admin'].includes(req.user.role);
    const isSameInstitution = content.metadata.institution.equals(req.user.institution._id);

    if (!isAuthor && !isAdmin && !isSameInstitution) {
      return res.status(403).json({ message: 'Access denied' });
    }

    const allowedUpdates = [
      'title', 'description', 'difficulty', 'content', 'learningObjectives',
      'estimatedTime', 'points', 'accessibility', 'isActive', 'isPublic'
    ];

    const updates = {};
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    // Update version and last updated
    updates['metadata.lastUpdated'] = new Date();
    updates['metadata.version'] = incrementVersion(content.metadata.version);

    const updatedContent = await Content.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    ).populate('metadata.author', 'firstName lastName')
     .populate('metadata.institution', 'name');

    res.json({
      message: 'Content updated successfully',
      content: {
        id: updatedContent._id,
        title: updatedContent.title,
        description: updatedContent.description,
        type: updatedContent.type,
        category: updatedContent.category,
        difficulty: updatedContent.difficulty,
        region: updatedContent.region,
        author: updatedContent.metadata.author,
        institution: updatedContent.metadata.institution,
        version: updatedContent.metadata.version,
        lastUpdated: updatedContent.metadata.lastUpdated,
        updatedAt: updatedContent.updatedAt
      }
    });
  } catch (error) {
    console.error('Update content error:', error);
    res.status(500).json({ message: 'Server error during content update' });
  }
});

// @route   POST /api/content/:id/complete
// @desc    Mark content as completed
// @access  Private
router.post('/:id/complete', auth, [
  body('score').optional().isInt({ min: 0, max: 100 }),
  body('timeSpent').optional().isInt({ min: 0 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { score, timeSpent } = req.body;
    const content = await Content.findById(req.params.id);

    if (!content) {
      return res.status(404).json({ message: 'Content not found' });
    }

    // Add completion
    await content.addCompletion(score);

    // Update user's achievements if applicable
    if (score && score >= 80) {
      // Add achievement logic here
      const user = await User.findById(req.user._id);
      user.achievements.push({
        type: 'badge',
        name: 'Content Master',
        description: `Completed ${content.title} with high score`,
        earnedAt: new Date(),
        contentId: content._id
      });
      await user.save();
    }

    res.json({
      message: 'Content completed successfully',
      score: score || 0,
      timeSpent: timeSpent || 0
    });
  } catch (error) {
    console.error('Complete content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/content/:id/rate
// @desc    Rate content
// @access  Private
router.post('/:id/rate', auth, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('review').optional().trim().isLength({ max: 500 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { rating, review } = req.body;
    const content = await Content.findById(req.params.id);

    if (!content) {
      return res.status(404).json({ message: 'Content not found' });
    }

    await content.addRating(req.user._id, rating, review);

    res.json({
      message: 'Rating submitted successfully',
      averageRating: content.getAverageRating()
    });
  } catch (error) {
    console.error('Rate content error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to increment version
function incrementVersion(version) {
  const parts = version.split('.');
  const major = parseInt(parts[0]);
  const minor = parseInt(parts[1]) + 1;
  return `${major}.${minor}`;
}

module.exports = router;

