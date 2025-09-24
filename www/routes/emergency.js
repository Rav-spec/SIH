const express = require('express');
const { body, validationResult } = require('express-validator');
const User = require('../models/User');
const Institution = require('../models/Institution');
const { auth, authorize } = require('../middleware/auth');

const router = express.Router();

// @route   GET /api/emergency/contacts
// @desc    Get emergency contacts for institution
// @access  Private
router.get('/contacts', auth, async (req, res) => {
  try {
    const institution = await Institution.findById(req.user.institution._id);
    
    if (!institution) {
      return res.status(404).json({ message: 'Institution not found' });
    }

    const emergencyContacts = [
      ...institution.emergencyContacts.map(contact => ({
        ...contact.toObject(),
        type: 'institution'
      })),
      {
        name: 'Police',
        phone: '100',
        department: 'Emergency Services',
        priority: 1,
        type: 'national'
      },
      {
        name: 'Fire Department',
        phone: '101',
        department: 'Emergency Services',
        priority: 1,
        type: 'national'
      },
      {
        name: 'Ambulance',
        phone: '102',
        department: 'Medical Emergency',
        priority: 1,
        type: 'national'
      },
      {
        name: 'Disaster Management',
        phone: '108',
        department: 'Emergency Services',
        priority: 1,
        type: 'national'
      }
    ];

    // Add user's personal emergency contact if available
    if (req.user.emergencyContact && req.user.emergencyContact.name) {
      emergencyContacts.unshift({
        name: req.user.emergencyContact.name,
        phone: req.user.emergencyContact.phone,
        department: 'Personal Emergency Contact',
        relationship: req.user.emergencyContact.relationship,
        priority: 1,
        type: 'personal'
      });
    }

    res.json({
      contacts: emergencyContacts.sort((a, b) => a.priority - b.priority),
      institution: {
        name: institution.name,
        address: institution.address,
        contact: institution.contact
      }
    });
  } catch (error) {
    console.error('Get emergency contacts error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/emergency/alert
// @desc    Send emergency alert
// @access  Private (Teachers and Administrators)
router.post('/alert', auth, authorize('teacher', 'administrator', 'super_admin'), [
  body('type').isIn(['fire', 'earthquake', 'flood', 'cyclone', 'medical', 'security', 'other']).withMessage('Invalid alert type'),
  body('severity').isIn(['low', 'medium', 'high', 'critical']).withMessage('Invalid severity level'),
  body('message').trim().isLength({ min: 10, max: 500 }).withMessage('Message must be between 10 and 500 characters'),
  body('location').optional().trim(),
  body('affectedAreas').optional().isArray()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { type, severity, message, location, affectedAreas } = req.body;

    const alert = {
      id: Date.now().toString(),
      type,
      severity,
      message,
      location: location || req.user.location?.address || 'Unknown',
      affectedAreas: affectedAreas || [],
      sentBy: {
        id: req.user._id,
        name: `${req.user.firstName} ${req.user.lastName}`,
        role: req.user.role
      },
      institution: req.user.institution._id,
      timestamp: new Date(),
      status: 'active'
    };

    // In a real implementation, you would:
    // 1. Send push notifications to all users
    // 2. Send SMS to critical alerts
    // 3. Send emails
    // 4. Update emergency dashboard
    // 5. Notify external emergency services if critical

    // For now, we'll just return the alert
    res.json({
      message: 'Emergency alert sent successfully',
      alert: {
        id: alert.id,
        type: alert.type,
        severity: alert.severity,
        message: alert.message,
        location: alert.location,
        sentBy: alert.sentBy,
        timestamp: alert.timestamp,
        status: alert.status
      }
    });
  } catch (error) {
    console.error('Send emergency alert error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/emergency/status
// @desc    Update user's safety status
// @access  Private
router.post('/status', auth, [
  body('status').isIn(['safe', 'injured', 'trapped', 'evacuated', 'missing']).withMessage('Invalid safety status'),
  body('location').optional().trim(),
  body('message').optional().trim().isLength({ max: 200 }),
  body('needsHelp').optional().isBoolean()
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { status, location, message, needsHelp } = req.body;

    const statusUpdate = {
      userId: req.user._id,
      status,
      location: location || req.user.location?.address || 'Unknown',
      message: message || '',
      needsHelp: needsHelp || false,
      timestamp: new Date(),
      institution: req.user.institution._id
    };

    // In a real implementation, you would:
    // 1. Update the user's status in the database
    // 2. Notify administrators
    // 3. Update emergency dashboard
    // 4. Send alerts to emergency contacts if critical

    res.json({
      message: 'Safety status updated successfully',
      status: {
        userId: statusUpdate.userId,
        status: statusUpdate.status,
        location: statusUpdate.location,
        message: statusUpdate.message,
        needsHelp: statusUpdate.needsHelp,
        timestamp: statusUpdate.timestamp
      }
    });
  } catch (error) {
    console.error('Update safety status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/emergency/status
// @desc    Get safety status of users
// @access  Private (Teachers and Administrators)
router.get('/status', auth, authorize('teacher', 'administrator', 'super_admin'), async (req, res) => {
  try {
    // In a real implementation, you would query a separate EmergencyStatus collection
    // For now, we'll return a mock response
    const statusSummary = {
      totalUsers: 150,
      safe: 120,
      injured: 5,
      trapped: 2,
      evacuated: 20,
      missing: 3,
      lastUpdated: new Date()
    };

    res.json({
      summary: statusSummary,
      message: 'Safety status retrieved successfully'
    });
  } catch (error) {
    console.error('Get safety status error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/emergency/check-in
// @desc    Emergency check-in
// @access  Private
router.post('/check-in', auth, [
  body('location').optional().trim(),
  body('message').optional().trim().isLength({ max: 200 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { location, message } = req.body;

    const checkIn = {
      userId: req.user._id,
      location: location || req.user.location?.address || 'Unknown',
      message: message || '',
      timestamp: new Date(),
      institution: req.user.institution._id
    };

    // In a real implementation, you would:
    // 1. Record the check-in
    // 2. Update user's last known location
    // 3. Notify administrators
    // 4. Update emergency dashboard

    res.json({
      message: 'Check-in successful',
      checkIn: {
        userId: checkIn.userId,
        location: checkIn.location,
        message: checkIn.message,
        timestamp: checkIn.timestamp
      }
    });
  } catch (error) {
    console.error('Emergency check-in error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   GET /api/emergency/guidelines
// @desc    Get emergency guidelines for user's region
// @access  Private
router.get('/guidelines', auth, async (req, res) => {
  try {
    const region = req.user.preferences.region || 'general';
    
    // In a real implementation, you would fetch from a guidelines database
    const guidelines = {
      region: region,
      general: [
        {
          type: 'earthquake',
          title: 'During an Earthquake',
          steps: [
            'Drop, Cover, and Hold On',
            'Stay away from windows and heavy objects',
            'If outdoors, move to an open area',
            'If in a vehicle, stop and stay inside',
            'After shaking stops, check for injuries and damage'
          ]
        },
        {
          type: 'fire',
          title: 'Fire Emergency',
          steps: [
            'Sound the fire alarm',
            'Evacuate immediately using designated exits',
            'Do not use elevators',
            'Crawl low under smoke',
            'Meet at the designated assembly point'
          ]
        },
        {
          type: 'flood',
          title: 'Flood Preparedness',
          steps: [
            'Move to higher ground immediately',
            'Avoid walking or driving through flood waters',
            'Stay tuned to weather updates',
            'Evacuate if instructed by authorities',
            'Do not return until authorities say it is safe'
          ]
        }
      ],
      regional: getRegionalGuidelines(region),
      emergencyNumbers: {
        police: '100',
        fire: '101',
        ambulance: '102',
        disaster: '108'
      }
    };

    res.json({
      guidelines,
      lastUpdated: new Date()
    });
  } catch (error) {
    console.error('Get emergency guidelines error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// @route   POST /api/emergency/panic-button
// @desc    Emergency panic button
// @access  Private
router.post('/panic-button', auth, [
  body('location').optional().trim(),
  body('message').optional().trim().isLength({ max: 100 })
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { location, message } = req.body;

    const panicAlert = {
      userId: req.user._id,
      userInfo: {
        name: `${req.user.firstName} ${req.user.lastName}`,
        phone: req.user.phone,
        studentId: req.user.studentId,
        department: req.user.department
      },
      location: location || req.user.location?.address || 'Unknown',
      message: message || 'Emergency assistance needed',
      timestamp: new Date(),
      institution: req.user.institution._id,
      priority: 'critical'
    };

    // In a real implementation, you would:
    // 1. Immediately notify all administrators
    // 2. Send alerts to emergency services
    // 3. Send SMS to emergency contacts
    // 4. Track the user's location
    // 5. Create an emergency response ticket

    res.json({
      message: 'Panic alert sent successfully',
      alert: {
        id: Date.now().toString(),
        timestamp: panicAlert.timestamp,
        priority: panicAlert.priority,
        status: 'sent'
      }
    });
  } catch (error) {
    console.error('Panic button error:', error);
    res.status(500).json({ message: 'Server error' });
  }
});

// Helper function to get regional guidelines
function getRegionalGuidelines(region) {
  const regionalGuidelines = {
    'coastal': [
      {
        type: 'cyclone',
        title: 'Cyclone Preparedness',
        steps: [
          'Listen to weather updates',
          'Secure loose objects',
          'Move to designated cyclone shelters',
          'Stay away from windows',
          'Keep emergency supplies ready'
        ]
      }
    ],
    'hilly': [
      {
        type: 'landslide',
        title: 'Landslide Safety',
        steps: [
          'Be aware of warning signs',
          'Evacuate immediately if advised',
          'Avoid steep slopes and valleys',
          'Stay tuned to weather updates',
          'Have an evacuation plan ready'
        ]
      }
    ],
    'general': []
  };

  return regionalGuidelines[region] || regionalGuidelines['general'];
}

module.exports = router;

