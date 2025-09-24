const express = require('express');
const { body, validationResult, query } = require('express-validator');
const User = require('../models/User');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/users/profile
// @desc    Get user profile
// @access  Private
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('institution', 'name type address contact')
      .select('-password');

    res.json({
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        institution: user.institution,
        studentId: user.studentId,
        department: user.department,
        year: user.year,
        phone: user.phone,
        emergencyContact: user.emergencyContact,
        location: user.location,
        preferences: user.preferences,
        profilePicture: user.profilePicture,
        lastLogin: user.lastLogin,
        preparednessScore: user.getPreparednessScore(),
        achievements: user.achievements,
        drillParticipation: user.drillParticipation.length,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/achievements
// @desc    Get user achievements
// @access  Private
router.get('/achievements', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select('achievements drillParticipation');
    
    const achievements = user.achievements.sort((a, b) => new Date(b.earnedAt) - new Date(a.earnedAt));
    
    // Calculate additional statistics
    const totalDrills = user.drillParticipation.length;
    const completedDrills = user.drillParticipation.filter(d => d.status === 'completed').length;
    const averageScore = completedDrills > 0 
      ? user.drillParticipation
          .filter(d => d.status === 'completed')
          .reduce((sum, d) => sum + d.score, 0) / completedDrills
      : 0;

    res.json({
      achievements,
      statistics: {
        totalDrills,
        completedDrills,
        averageScore: Math.round(averageScore),
        preparednessScore: user.getPreparednessScore()
      }
    });
  } catch (error) {
    console.error('Get achievements error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/activity
// @desc    Get user activity history
// @access  Private
router.get('/activity', auth, [
  query('type').optional().isIn(['drills', 'content', 'all']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type = 'all', page = 1, limit = 20 } = req.query;
    const user = await User.findById(req.user._id)
      .populate('drillParticipation.drillId', 'title type scheduledFor')
      .select('drillParticipation achievements');

    let activities = [];

    // Add drill activities
    if (type === 'drills' || type === 'all') {
      const drillActivities = user.drillParticipation
        .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
        .map(participation => ({
          type: 'drill',
          id: participation.drillId._id,
          title: participation.drillId.title,
          drillType: participation.drillId.type,
          score: participation.score,
          status: participation.status,
          completedAt: participation.completedAt,
          scheduledFor: participation.drillId.scheduledFor
        }));
      
      activities = [...activities, ...drillActivities];
    }

    // Add achievement activities
    if (type === 'content' || type === 'all') {
      const achievementActivities = user.achievements
        .sort((a, b) => new Date(b.earnedAt) - new Date(a.earnedAt))
        .map(achievement => ({
          type: 'achievement',
          id: achievement._id,
          title: achievement.name,
          description: achievement.description,
          achievementType: achievement.type,
          earnedAt: achievement.earnedAt
        }));
      
      activities = [...activities, ...achievementActivities];
    }

    // Sort all activities by date
    activities.sort((a, b) => {
      const dateA = a.completedAt || a.earnedAt;
      const dateB = b.completedAt || b.earnedAt;
      return new Date(dateB) - new Date(dateA);
    });

    // Pagination
    const skip = (page - 1) * limit;
    const paginatedActivities = activities.slice(skip, skip + parseInt(limit));

    res.json({
      activities: paginatedActivities,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(activities.length / limit),
        totalItems: activities.length,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get activity error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/peers
// @desc    Get user's peers (same institution, department, year)
// @access  Private
router.get('/peers', auth, [
  query('type').optional().isIn(['department', 'year', 'all']),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type = 'all', page = 1, limit = 20 } = req.query;
    const user = req.user;

    // Build filter for peers
    const filter = {
      institution: user.institution._id,
      isActive: true,
      _id: { $ne: user._id } // Exclude current user
    };

    if (type === 'department' && user.department) {
      filter.department = user.department;
    } else if (type === 'year' && user.year) {
      filter.year = user.year;
    }

    const skip = (page - 1) * limit;

    const peers = await User.find(filter)
      .select('firstName lastName email studentId department year profilePicture preparednessScore achievements')
      .sort({ preparednessScore: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(filter);

    res.json({
      peers: peers.map(peer => ({
        id: peer._id,
        firstName: peer.firstName,
        lastName: peer.lastName,
        email: peer.email,
        studentId: peer.studentId,
        department: peer.department,
        year: peer.year,
        profilePicture: peer.profilePicture,
        preparednessScore: peer.getPreparednessScore(),
        achievementsCount: peer.achievements.length
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get peers error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/leaderboard
// @desc    Get leaderboard for institution
// @access  Private
router.get('/leaderboard', auth, [
  query('type').optional().isIn(['preparedness', 'drills', 'achievements']),
  query('period').optional().isIn(['week', 'month', 'all']),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type = 'preparedness', period = 'all', limit = 50 } = req.query;
    const institutionId = req.user.institution._id;

    let users = await User.find({
      institution: institutionId,
      isActive: true,
      role: 'student' // Only show students on leaderboard
    })
    .select('firstName lastName studentId department year profilePicture preparednessScore drillParticipation achievements')
    .sort({ preparednessScore: -1 })
    .limit(parseInt(limit));

    // Calculate additional metrics
    const leaderboard = users.map((user, index) => {
      const completedDrills = user.drillParticipation.filter(d => d.status === 'completed').length;
      const totalScore = user.drillParticipation
        .filter(d => d.status === 'completed')
        .reduce((sum, d) => sum + d.score, 0);
      const averageScore = completedDrills > 0 ? totalScore / completedDrills : 0;

      return {
        rank: index + 1,
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        studentId: user.studentId,
        department: user.department,
        year: user.year,
        profilePicture: user.profilePicture,
        preparednessScore: user.getPreparednessScore(),
        completedDrills,
        averageScore: Math.round(averageScore),
        achievementsCount: user.achievements.length
      };
    });

    res.json({
      type,
      period,
      leaderboard,
      totalParticipants: leaderboard.length,
      lastUpdated: new Date()
    });
  } catch (error) {
    console.error('Get leaderboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/users/upload-avatar
// @desc    Upload user profile picture
// @access  Private
router.post('/upload-avatar', auth, async (req, res) => {
  try {
    // In a real implementation, you would handle file upload here
    // For now, we'll just return a success message
    const { imageUrl } = req.body;

    if (!imageUrl) {
      return res.status(400).json({ message: 'Image URL is required' });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { profilePicture: imageUrl },
      { new: true }
    ).select('profilePicture');

    res.json({
      message: 'Profile picture updated successfully',
      profilePicture: user.profilePicture
    });
  } catch (error) {
    console.error('Upload avatar error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/users/notifications
// @desc    Get user notifications
// @access  Private
router.get('/notifications', auth, [
  query('unread').optional().isBoolean(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 50 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { unread, page = 1, limit = 20 } = req.query;

    // In a real implementation, you would have a separate Notifications collection
    // For now, we'll return mock notifications
    const mockNotifications = [
      {
        id: '1',
        type: 'drill',
        title: 'Fire Drill Scheduled',
        message: 'A fire drill has been scheduled for tomorrow at 10:00 AM',
        isRead: false,
        createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        data: { drillId: 'drill123' }
      },
      {
        id: '2',
        type: 'achievement',
        title: 'New Achievement Unlocked',
        message: 'Congratulations! You earned the "Safety First" badge',
        isRead: true,
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000), // 1 day ago
        data: { achievementId: 'achievement456' }
      },
      {
        id: '3',
        type: 'content',
        title: 'New Learning Module Available',
        message: 'Check out the new earthquake preparedness module',
        isRead: false,
        createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000), // 3 days ago
        data: { contentId: 'content789' }
      }
    ];

    let filteredNotifications = mockNotifications;

    if (unread === 'true') {
      filteredNotifications = mockNotifications.filter(n => !n.isRead);
    } else if (unread === 'false') {
      filteredNotifications = mockNotifications.filter(n => n.isRead);
    }

    // Pagination
    const skip = (page - 1) * limit;
    const paginatedNotifications = filteredNotifications
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(skip, skip + parseInt(limit));

    res.json({
      notifications: paginatedNotifications,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(filteredNotifications.length / limit),
        totalItems: filteredNotifications.length,
        itemsPerPage: parseInt(limit)
      },
      unreadCount: mockNotifications.filter(n => !n.isRead).length
    });
  } catch (error) {
    console.error('Get notifications error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/users/notifications/:id/read
// @desc    Mark notification as read
// @access  Private
router.put('/notifications/:id/read', auth, async (req, res) => {
  try {
    // In a real implementation, you would update the notification in the database
    res.json({
      message: 'Notification marked as read',
      notificationId: req.params.id
    });
  } catch (error) {
    console.error('Mark notification as read error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/users/notifications/read-all
// @desc    Mark all notifications as read
// @access  Private
router.put('/notifications/read-all', auth, async (req, res) => {
  try {
    // In a real implementation, you would update all notifications for the user
    res.json({
      message: 'All notifications marked as read'
    });
  } catch (error) {
    console.error('Mark all notifications as read error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;

