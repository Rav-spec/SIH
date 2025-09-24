const jwt = require('jsonwebtoken');
const User = require('../models/User');

const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret');
    const user = await User.findById(decoded.userId).populate('institution');
    
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.user = user;
    next();
  } catch (error) {
    console.error('Auth middleware error:', error);
    res.status(401).json({ message: 'Token is not valid' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        message: 'Access denied. Insufficient permissions.' 
      });
    }

    next();
  };
};

const checkInstitutionAccess = (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  // Super admin can access any institution
  if (req.user.role === 'super_admin') {
    return next();
  }

  // Check if user belongs to the requested institution
  const requestedInstitutionId = req.params.institutionId || req.body.institutionId;
  
  if (requestedInstitutionId && !req.user.institution._id.equals(requestedInstitutionId)) {
    return res.status(403).json({ 
      message: 'Access denied. You can only access your own institution.' 
    });
  }

  next();
};

module.exports = {
  auth,
  authorize,
  checkInstitutionAccess
};

