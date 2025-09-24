const mongoose = require('mongoose');

const institutionSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  type: {
    type: String,
    enum: ['school', 'college', 'university', 'institute'],
    required: true
  },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String,
    country: { type: String, default: 'India' }
  },
  coordinates: {
    latitude: Number,
    longitude: Number
  },
  contact: {
    phone: String,
    email: String,
    website: String
  },
  emergencyContacts: [{
    name: String,
    phone: String,
    department: String,
    priority: { type: Number, default: 1 }
  }],
  regionalVulnerabilities: [{
    type: { type: String, enum: ['earthquake', 'flood', 'cyclone', 'landslide', 'fire', 'other'] },
    riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
    description: String
  }],
  facilities: {
    fireExtinguishers: { count: Number, lastChecked: Date },
    firstAidKits: { count: Number, lastChecked: Date },
    emergencyExits: { count: Number, lastChecked: Date },
    communicationSystems: { count: Number, lastChecked: Date },
    emergencyShelters: { count: Number, capacity: Number }
  },
  policies: {
    evacuationPlan: String,
    emergencyProcedures: String,
    communicationProtocol: String,
    drillSchedule: String
  },
  isActive: {
    type: Boolean,
    default: true
  },
  adminUsers: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }],
  settings: {
    drillFrequency: { type: String, enum: ['weekly', 'monthly', 'quarterly'], default: 'monthly' },
    notificationSettings: {
      emergencyAlerts: { type: Boolean, default: true },
      drillReminders: { type: Boolean, default: true },
      maintenanceAlerts: { type: Boolean, default: true }
    },
    complianceRequirements: [{
      authority: String,
      requirement: String,
      lastSubmission: Date,
      nextDue: Date
    }]
  }
}, {
  timestamps: true
});

// Get institution's preparedness score
institutionSchema.methods.getPreparednessScore = function() {
  // This would be calculated based on various factors like:
  // - Drill participation rates
  // - Facility maintenance status
  // - Policy compliance
  // - Emergency response readiness
  return 85; // Placeholder - implement actual calculation
};

// Get maintenance alerts
institutionSchema.methods.getMaintenanceAlerts = function() {
  const alerts = [];
  const now = new Date();
  
  // Check fire extinguishers
  if (this.facilities.fireExtinguishers.lastChecked) {
    const daysSinceCheck = Math.floor((now - this.facilities.fireExtinguishers.lastChecked) / (1000 * 60 * 60 * 24));
    if (daysSinceCheck > 30) {
      alerts.push({
        type: 'fire_extinguisher',
        message: 'Fire extinguishers need inspection',
        priority: 'medium'
      });
    }
  }
  
  // Check first aid kits
  if (this.facilities.firstAidKits.lastChecked) {
    const daysSinceCheck = Math.floor((now - this.facilities.firstAidKits.lastChecked) / (1000 * 60 * 60 * 24));
    if (daysSinceCheck > 90) {
      alerts.push({
        type: 'first_aid',
        message: 'First aid kits need restocking',
        priority: 'high'
      });
    }
  }
  
  return alerts;
};

module.exports = mongoose.model('Institution', institutionSchema);

