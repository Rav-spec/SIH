const express = require('express');
const { body, validationResult, query } = require('express-validator');
const User = require('../models/User');
const Institution = require('../models/Institution');
const Drill = require('../models/Drill');
const Content = require('../models/Content');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/admin/dashboard
// @desc    Get admin dashboard data
// @access  Private (Administrators)
router.get('/dashboard', auth, authorize('administrator', 'super_admin'), async (req, res) => {
  try {
    const institutionId = req.user.institution._id;

    // Get user statistics
    const totalUsers = await User.countDocuments({ institution: institutionId, isActive: true });
    const students = await User.countDocuments({ 
      institution: institutionId, 
      role: 'student', 
      isActive: true 
    });
    const teachers = await User.countDocuments({ 
      institution: institutionId, 
      role: 'teacher', 
      isActive: true 
    });
    const administrators = await User.countDocuments({ 
      institution: institutionId, 
      role: 'administrator', 
      isActive: true 
    });

    // Get drill statistics
    const totalDrills = await Drill.countDocuments({ institution: institutionId, isActive: true });
    const completedDrills = await Drill.countDocuments({ 
      institution: institutionId, 
      status: 'completed',
      isActive: true 
    });
    const upcomingDrills = await Drill.countDocuments({ 
      institution: institutionId, 
      status: 'scheduled',
      isActive: true 
    });

    // Get content statistics
    const totalContent = await Content.countDocuments({ 
      'metadata.institution': institutionId, 
      isActive: true 
    });
    const publicContent = await Content.countDocuments({ 
      'metadata.institution': institutionId, 
      isPublic: true,
      isActive: true 
    });

    // Get recent activity
    const recentDrills = await Drill.find({ institution: institutionId, isActive: true })
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    const recentContent = await Content.find({ 
      'metadata.institution': institutionId, 
      isActive: true 
    })
      .populate('metadata.author', 'firstName lastName')
      .sort({ createdAt: -1 })
      .limit(5);

    // Get preparedness score
    const institution = await Institution.findById(institutionId);
    const preparednessScore = institution ? institution.getPreparednessScore() : 0;

    // Get maintenance alerts
    const maintenanceAlerts = institution ? institution.getMaintenanceAlerts() : [];

    res.json({
      overview: {
        totalUsers,
        students,
        teachers,
        administrators,
        totalDrills,
        completedDrills,
        upcomingDrills,
        totalContent,
        publicContent,
        preparednessScore
      },
      recentActivity: {
        drills: recentDrills.map(drill => ({
          id: drill._id,
          title: drill.title,
          type: drill.type,
          status: drill.status,
          createdBy: drill.createdBy,
          scheduledFor: drill.scheduledFor,
          createdAt: drill.createdAt
        })),
        content: recentContent.map(content => ({
          id: content._id,
          title: content.title,
          type: content.type,
          category: content.category,
          author: content.metadata.author,
          createdAt: content.createdAt
        }))
      },
      alerts: maintenanceAlerts,
      lastUpdated: new Date()
    });
  } catch (error) {
    console.error('Get dashboard error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/users
// @desc    Get all users with filters
// @access  Private (Administrators)
router.get('/users', auth, authorize('administrator', 'super_admin'), [
  query('role').optional().isIn(['student', 'teacher', 'administrator']),
  query('department').optional().isString(),
  query('year').optional().isString(),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      role,
      department,
      year,
      search,
      page = 1,
      limit = 20
    } = req.query;

    // Build filter object
    const filter = {
      institution: req.user.institution._id,
      isActive: true
    };

    if (role) filter.role = role;
    if (department) filter.department = department;
    if (year) filter.year = year;

    // Add search functionality
    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { studentId: { $regex: search, $options: 'i' } }
      ];
    }

    const skip = (page - 1) * limit;

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(filter);

    res.json({
      users: users.map(user => ({
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        studentId: user.studentId,
        department: user.department,
        year: user.year,
        phone: user.phone,
        lastLogin: user.lastLogin,
        preparednessScore: user.getPreparednessScore(),
        achievements: user.achievements.length,
        createdAt: user.createdAt
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: parseInt(limit)
      }
    });
  } catch (error) {
    console.error('Get users error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/analytics
// @desc    Get analytics data
// @access  Private (Administrators)
router.get('/analytics', auth, authorize('administrator', 'super_admin'), [
  query('period').optional().isIn(['7d', '30d', '90d', '1y']),
  query('type').optional().isIn(['drills', 'content', 'users', 'engagement'])
], async (req, res) => {
  try {
    const { period = '30d', type = 'drills' } = req.query;
    const institutionId = req.user.institution._id;

    // Calculate date range
    const now = new Date();
    const days = {
      '7d': 7,
      '30d': 30,
      '90d': 90,
      '1y': 365
    };
    const startDate = new Date(now.getTime() - (days[period] * 24 * 60 * 60 * 1000));

    let analytics = {};

    switch (type) {
      case 'drills':
        analytics = await getDrillAnalytics(institutionId, startDate, now);
        break;
      case 'content':
        analytics = await getContentAnalytics(institutionId, startDate, now);
        break;
      case 'users':
        analytics = await getUserAnalytics(institutionId, startDate, now);
        break;
      case 'engagement':
        analytics = await getEngagementAnalytics(institutionId, startDate, now);
        break;
      default:
        analytics = await getAllAnalytics(institutionId, startDate, now);
    }

    res.json({
      period,
      type,
      data: analytics,
      generatedAt: new Date()
    });
  } catch (error) {
    console.error('Get analytics error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/admin/reports
// @desc    Generate compliance reports
// @access  Private (Administrators)
router.get('/reports', auth, authorize('administrator', 'super_admin'), [
  query('type').isIn(['compliance', 'drills', 'preparedness', 'maintenance']).withMessage('Invalid report type'),
  query('format').optional().isIn(['json', 'pdf', 'csv']),
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, format = 'json', startDate, endDate } = req.query;
    const institutionId = req.user.institution._id;

    let report = {};

    switch (type) {
      case 'compliance':
        report = await generateComplianceReport(institutionId, startDate, endDate);
        break;
      case 'drills':
        report = await generateDrillReport(institutionId, startDate, endDate);
        break;
      case 'preparedness':
        report = await generatePreparednessReport(institutionId, startDate, endDate);
        break;
      case 'maintenance':
        report = await generateMaintenanceReport(institutionId, startDate, endDate);
        break;
    }

    res.json({
      type,
      format,
      report,
      generatedAt: new Date(),
      institution: req.user.institution.name
    });
  } catch (error) {
    console.error('Generate report error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   PUT /api/admin/institution
// @desc    Update institution settings
// @access  Private (Administrators)
router.put('/institution', auth, authorize('administrator', 'super_admin'), [
  body('name').optional().trim().isLength({ min: 2 }),
  body('contact.phone').optional().trim(),
  body('contact.email').optional().isEmail(),
  body('contact.website').optional().isURL(),
  body('settings.drillFrequency').optional().isIn(['weekly', 'monthly', 'quarterly']),
  body('settings.notificationSettings.emergencyAlerts').optional().isBoolean(),
  body('settings.notificationSettings.drillReminders').optional().isBoolean(),
  body('settings.notificationSettings.maintenanceAlerts').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const institutionId = req.user.institution._id;
    const allowedUpdates = [
      'name', 'address', 'contact', 'emergencyContacts', 
      'regionalVulnerabilities', 'facilities', 'policies', 'settings'
    ];

    const updates = {};
    Object.keys(req.body).forEach(key => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    const institution = await Institution.findByIdAndUpdate(
      institutionId,
      { $set: updates },
      { new: true, runValidators: true }
    );

    res.json({
      message: 'Institution settings updated successfully',
      institution: {
        id: institution._id,
        name: institution.name,
        contact: institution.contact,
        settings: institution.settings,
        updatedAt: institution.updatedAt
      }
    });
  } catch (error) {
    console.error('Update institution error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/admin/bulk-actions
// @desc    Perform bulk actions on users
// @access  Private (Administrators)
router.post('/bulk-actions', auth, authorize('administrator', 'super_admin'), [
  body('action').isIn(['activate', 'deactivate', 'sendNotification', 'assignRole']).withMessage('Invalid action'),
  body('userIds').isArray().withMessage('User IDs must be an array'),
  body('data').optional().isObject()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { action, userIds, data } = req.body;

    // Validate that all users belong to the same institution
    const users = await User.find({
      _id: { $in: userIds },
      institution: req.user.institution._id
    });

    if (users.length !== userIds.length) {
      return res.status(400).json({ message: 'Some users not found or access denied' });
    }

    let result = {};

    switch (action) {
      case 'activate':
        await User.updateMany(
          { _id: { $in: userIds } },
          { $set: { isActive: true } }
        );
        result = { message: `${userIds.length} users activated successfully` };
        break;

      case 'deactivate':
        await User.updateMany(
          { _id: { $in: userIds } },
          { $set: { isActive: false } }
        );
        result = { message: `${userIds.length} users deactivated successfully` };
        break;

      case 'assignRole':
        if (!data || !data.role) {
          return res.status(400).json({ message: 'Role is required for assignRole action' });
        }
        await User.updateMany(
          { _id: { $in: userIds } },
          { $set: { role: data.role } }
        );
        result = { message: `${userIds.length} users assigned role: ${data.role}` };
        break;

      case 'sendNotification':
        // In a real implementation, you would send actual notifications
        result = { message: `Notification sent to ${userIds.length} users` };
        break;
    }

    res.json(result);
  } catch (error) {
    console.error('Bulk actions error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper functions for analytics
async function getDrillAnalytics(institutionId, startDate, endDate) {
  const drills = await Drill.find({
    institution: institutionId,
    createdAt: { $gte: startDate, $lte: endDate },
    isActive: true
  });

  const drillTypes = {};
  const monthlyData = {};
  
  drills.forEach(drill => {
    // Count by type
    drillTypes[drill.type] = (drillTypes[drill.type] || 0) + 1;
    
    // Count by month
    const month = drill.createdAt.toISOString().substring(0, 7);
    monthlyData[month] = (monthlyData[month] || 0) + 1;
  });

  return {
    totalDrills: drills.length,
    completedDrills: drills.filter(d => d.status === 'completed').length,
    drillTypes,
    monthlyData,
    averageParticipation: drills.reduce((sum, d) => sum + d.results.completionRate, 0) / drills.length || 0
  };
}

async function getContentAnalytics(institutionId, startDate, endDate) {
  const content = await Content.find({
    'metadata.institution': institutionId,
    createdAt: { $gte: startDate, $lte: endDate },
    isActive: true
  });

  const contentTypes = {};
  const categories = {};
  
  content.forEach(item => {
    contentTypes[item.type] = (contentTypes[item.type] || 0) + 1;
    categories[item.category] = (categories[item.category] || 0) + 1;
  });

  return {
    totalContent: content.length,
    contentTypes,
    categories,
    totalViews: content.reduce((sum, c) => sum + c.engagement.views, 0),
    totalCompletions: content.reduce((sum, c) => sum + c.engagement.completions, 0)
  };
}

async function getUserAnalytics(institutionId, startDate, endDate) {
  const users = await User.find({
    institution: institutionId,
    createdAt: { $gte: startDate, $lte: endDate },
    isActive: true
  });

  const roles = {};
  const departments = {};
  
  users.forEach(user => {
    roles[user.role] = (roles[user.role] || 0) + 1;
    if (user.department) {
      departments[user.department] = (departments[user.department] || 0) + 1;
    }
  });

  return {
    totalUsers: users.length,
    roles,
    departments,
    averagePreparednessScore: users.reduce((sum, u) => sum + u.getPreparednessScore(), 0) / users.length || 0
  };
}

async function getEngagementAnalytics(institutionId, startDate, endDate) {
  // This would typically involve more complex queries
  return {
    activeUsers: 0,
    contentEngagement: 0,
    drillParticipation: 0,
    averageSessionTime: 0
  };
}

async function getAllAnalytics(institutionId, startDate, endDate) {
  const [drills, content, users, engagement] = await Promise.all([
    getDrillAnalytics(institutionId, startDate, endDate),
    getContentAnalytics(institutionId, startDate, endDate),
    getUserAnalytics(institutionId, startDate, endDate),
    getEngagementAnalytics(institutionId, startDate, endDate)
  ]);

  return { drills, content, users, engagement };
}

// Helper functions for reports
async function generateComplianceReport(institutionId, startDate, endDate) {
  // Mock compliance report
  return {
    institution: 'Sample Institution',
    period: { startDate, endDate },
    complianceScore: 85,
    requirements: [
      { name: 'Monthly Fire Drills', status: 'compliant', lastCompleted: new Date() },
      { name: 'Emergency Contact Updates', status: 'pending', dueDate: new Date() },
      { name: 'Facility Inspections', status: 'compliant', lastCompleted: new Date() }
    ]
  };
}

async function generateDrillReport(institutionId, startDate, endDate) {
  const drills = await Drill.find({
    institution: institutionId,
    createdAt: { $gte: startDate, $lte: endDate },
    isActive: true
  });

  return {
    totalDrills: drills.length,
    completedDrills: drills.filter(d => d.status === 'completed').length,
    averageParticipation: drills.reduce((sum, d) => sum + d.results.completionRate, 0) / drills.length || 0,
    drillTypes: drills.reduce((acc, d) => {
      acc[d.type] = (acc[d.type] || 0) + 1;
      return acc;
    }, {})
  };
}

async function generatePreparednessReport(institutionId, startDate, endDate) {
  const users = await User.find({
    institution: institutionId,
    isActive: true
  });

  return {
    totalUsers: users.length,
    averagePreparednessScore: users.reduce((sum, u) => sum + u.getPreparednessScore(), 0) / users.length || 0,
    scoreDistribution: {
      excellent: users.filter(u => u.getPreparednessScore() >= 90).length,
      good: users.filter(u => u.getPreparednessScore() >= 70 && u.getPreparednessScore() < 90).length,
      fair: users.filter(u => u.getPreparednessScore() >= 50 && u.getPreparednessScore() < 70).length,
      poor: users.filter(u => u.getPreparednessScore() < 50).length
    }
  };
}

async function generateMaintenanceReport(institutionId, startDate, endDate) {
  const institution = await Institution.findById(institutionId);
  const alerts = institution ? institution.getMaintenanceAlerts() : [];

  return {
    totalAlerts: alerts.length,
    criticalAlerts: alerts.filter(a => a.priority === 'critical').length,
    highAlerts: alerts.filter(a => a.priority === 'high').length,
    mediumAlerts: alerts.filter(a => a.priority === 'medium').length,
    lowAlerts: alerts.filter(a => a.priority === 'low').length,
    alerts
  };
}

module.exports = router;

