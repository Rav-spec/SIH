const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true,
    minlength: 6
  },
  role: {
    type: String,
    enum: ['student', 'teacher', 'administrator', 'super_admin'],
    required: true
  },
  institution: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Institution',
    required: true
  },
  studentId: {
    type: String,
    sparse: true,
    unique: true
  },
  department: {
    type: String,
    trim: true
  },
  year: {
    type: String,
    trim: true
  },
  phone: {
    type: String,
    trim: true
  },
  emergencyContact: {
    name: String,
    phone: String,
    relationship: String
  },
  location: {
    address: String,
    city: String,
    state: String,
    pincode: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  preferences: {
    notifications: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      push: { type: Boolean, default: true }
    },
    language: { type: String, default: 'en' },
    region: { type: String, required: true }
  },
  profilePicture: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  },
  lastLogin: {
    type: Date,
    default: null
  },
  drillParticipation: [{
    drillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Drill' },
    score: Number,
    completedAt: Date,
    status: { type: String, enum: ['completed', 'incomplete', 'failed'] }
  }],
  achievements: [{
    type: { type: String, enum: ['badge', 'certificate', 'milestone'] },
    name: String,
    description: String,
    earnedAt: Date,
    drillId: { type: mongoose.Schema.Types.ObjectId, ref: 'Drill' }
  }]
}, {
  timestamps: true
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Compare password method
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Get user's preparedness score
userSchema.methods.getPreparednessScore = function() {
  const completedDrills = this.drillParticipation.filter(d => d.status === 'completed');
  if (completedDrills.length === 0) return 0;
  
  const totalScore = completedDrills.reduce((sum, drill) => sum + drill.score, 0);
  return Math.round(totalScore / completedDrills.length);
};

// Get user's recent activity
userSchema.methods.getRecentActivity = function(limit = 10) {
  return this.drillParticipation
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, limit);
};

module.exports = mongoose.model('User', userSchema);

