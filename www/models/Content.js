const mongoose = require('mongoose');

const contentSchema = new mongoose.Schema({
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
    enum: ['video', 'interactive', 'quiz', 'simulation', 'document', 'infographic'],
    required: true
  },
  category: {
    type: String,
    enum: ['earthquake', 'flood', 'cyclone', 'landslide', 'fire', 'medical', 'general'],
    required: true
  },
  difficulty: {
    type: String,
    enum: ['beginner', 'intermediate', 'advanced'],
    default: 'beginner'
  },
  targetAudience: [{
    type: String,
    enum: ['student', 'teacher', 'administrator', 'all']
  }],
  region: {
    type: String,
    required: true
  },
  content: {
    // For videos
    videoUrl: String,
    duration: Number, // in seconds
    
    // For interactive content
    interactiveData: mongoose.Schema.Types.Mixed,
    
    // For quizzes
    questions: [{
      question: String,
      options: [String],
      correctAnswer: Number,
      explanation: String,
      points: { type: Number, default: 10 }
    }],
    
    // For documents
    documentUrl: String,
    fileType: String,
    
    // For simulations
    simulationData: mongoose.Schema.Types.Mixed,
    
    // General content
    text: String,
    images: [String],
    audioUrl: String
  },
  metadata: {
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    institution: { type: mongoose.Schema.Types.ObjectId, ref: 'Institution' },
    tags: [String],
    language: { type: String, default: 'en' },
    version: { type: String, default: '1.0' },
    lastUpdated: { type: Date, default: Date.now }
  },
  engagement: {
    views: { type: Number, default: 0 },
    completions: { type: Number, default: 0 },
    averageScore: { type: Number, default: 0 },
    ratings: [{
      userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      rating: { type: Number, min: 1, max: 5 },
      review: String,
      createdAt: { type: Date, default: Date.now }
    }]
  },
  accessibility: {
    hasSubtitles: { type: Boolean, default: false },
    hasAudioDescription: { type: Boolean, default: false },
    isScreenReaderFriendly: { type: Boolean, default: false }
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isPublic: {
    type: Boolean,
    default: false
  },
  prerequisites: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Content'
  }],
  learningObjectives: [String],
  estimatedTime: Number, // in minutes
  points: { type: Number, default: 100 }
}, {
  timestamps: true
});

// Get average rating
contentSchema.methods.getAverageRating = function() {
  if (this.engagement.ratings.length === 0) return 0;
  const sum = this.engagement.ratings.reduce((acc, rating) => acc + rating.rating, 0);
  return Math.round((sum / this.engagement.ratings.length) * 10) / 10;
};

// Get completion rate
contentSchema.methods.getCompletionRate = function() {
  if (this.engagement.views === 0) return 0;
  return Math.round((this.engagement.completions / this.engagement.views) * 100);
};

// Add view
contentSchema.methods.addView = function() {
  this.engagement.views += 1;
  return this.save();
};

// Add completion
contentSchema.methods.addCompletion = function(score) {
  this.engagement.completions += 1;
  if (score !== undefined) {
    const totalScore = this.engagement.averageScore * (this.engagement.completions - 1) + score;
    this.engagement.averageScore = totalScore / this.engagement.completions;
  }
  return this.save();
};

// Add rating
contentSchema.methods.addRating = function(userId, rating, review) {
  // Remove existing rating from this user
  this.engagement.ratings = this.engagement.ratings.filter(r => !r.userId.equals(userId));
  
  // Add new rating
  this.engagement.ratings.push({
    userId,
    rating,
    review,
    createdAt: new Date()
  });
  
  return this.save();
};

module.exports = mongoose.model('Content', contentSchema);

