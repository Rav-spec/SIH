const mongoose = require('mongoose');

const drillSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['fire', 'earthquake', 'flood', 'cyclone', 'evacuation', 'medical', 'lockdown', 'custom'],
    required: true
  },
  mode: {
    type: String,
    enum: ['physical', 'virtual', 'hybrid'],
    required: true
  },
  institution: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    required: true
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  scheduledFor: {
    type: Date,
    required: true
  },
  duration: {
    type: Number, // in minutes
    required: true
  },
  participants: {
    allStudents: { type: Boolean, default: false },
    allStaff: { type: Boolean, default: false },
    specificUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    departments: [String],
    years: [String]
  },
  location: {
    name: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    },
    address: String
  },
  instructions: {
    preDrill: [String],
    duringDrill: [String],
    postDrill: [String]
  },
  virtualContent: {
    simulationUrl: String,
    vrExperience: String,
    interactiveElements: mongoose.Schema.Types.Mixed
  },
  scoring: {
    enabled: { type: Boolean, default: true },
    maxScore: { type: Number, default: 100 },
    criteria: [{
      action: String,
      points: Number,
      description: String
    }]
  },
  status: {
    type: String,
    enum: ['scheduled', 'in_progress', 'completed', 'cancelled', 'postponed'],
    default: 'scheduled'
  },
  results: {
    totalParticipants: { type: Number, default: 0 },
    completedParticipants: { type: Number, default: 0 },
    averageScore: { type: Number, default: 0 },
    completionRate: { type: Number, default: 0 },
    duration: Number, // actual duration in minutes
    issues: [{
      description: String,
      severity: { type: String, enum: ['low', 'medium', 'high', 'critical'] },
      reportedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      timestamp: { type: Date, default: Date.now }
    }],
    feedback: [{
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      rating: { type: Number, min: 1, max: 5 },
      comments: String,
      suggestions: String,
      submittedAt: { type: Date, default: Date.now }
    }]
  },
  notifications: {
    sent: { type: Boolean, default: false },
    sentAt: Date,
    reminderSent: { type: Boolean, default: false },
    reminderSentAt: Date
  },
  isActive: {
    type: Boolean,
    default: true
  },
  tags: [String],
  learningObjectives: [String]
}, {
  timestamps: true
});

// Get drill statistics
drillSchema.methods.getStatistics = function() {
  return {
    participationRate: this.results.totalParticipants > 0 
      ? Math.round((this.results.completedParticipants / this.results.totalParticipants) * 100)
      : 0,
    averageScore: this.results.averageScore,
    completionRate: this.results.completionRate,
    duration: this.results.duration || this.duration,
    issuesCount: this.results.issues.length,
    feedbackCount: this.results.feedback.length
  };
};

// Add participant result
drillSchema.methods.addParticipantResult = function(userId, score, status, completedAt) {
  // This would typically be handled through a separate ParticipantResult model
  // For now, we'll update the drill's overall statistics
  this.results.totalParticipants += 1;
  
  if (status === 'completed') {
    this.results.completedParticipants += 1;
    
    // Update average score
    const totalScore = this.results.averageScore * (this.results.completedParticipants - 1) + score;
    this.results.averageScore = Math.round(totalScore / this.results.completedParticipants);
  }
  
  return this.save();
};

// Add issue
drillSchema.methods.addIssue = function(description, severity, reportedBy) {
  this.results.issues.push({
    description,
    severity,
    reportedBy,
    timestamp: new Date()
  });
  
  return this.save();
};

// Add feedback
drillSchema.methods.addFeedback = function(userId, rating, comments, suggestions) {
  this.results.feedback.push({
    userId,
    rating,
    comments,
    suggestions,
    submittedAt: new Date()
  });
  
  return this.save();
};

// Check if drill is upcoming
drillSchema.methods.isUpcoming = function() {
  const now = new Date();
  const drillTime = new Date(this.scheduledFor);
  const timeDiff = drillTime.getTime() - now.getTime();
  return timeDiff > 0 && timeDiff <= 24 * 60 * 60 * 1000; // Within 24 hours
};

// Check if drill is overdue
drillSchema.methods.isOverdue = function() {
  const now = new Date();
  const drillTime = new Date(this.scheduledFor);
  return now > drillTime && this.status === 'scheduled';
};

module.exports = mongoose.model('Drill', drillSchema);

