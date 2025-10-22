const express = require('express');
const router = express.Router();
const User = require('../model/user');
const Provider = require('../model/provider');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const config = require('../config/config');
const rateLimit = require('express-rate-limit');

// Add global error handlers to prevent crashes
process.on('unhandledRejection', (reason, promise) => {
  console.log('🔄 Unhandled Rejection caught:', reason);
});

process.on('uncaughtException', (error) => {
  console.error('🔄 Uncaught Exception caught:', error.message);
  console.error('🔴 Critical error, exiting:', error);
  process.exit(1);
});

// Validate configuration on startup
config.validate();

// Rate limiting configurations
const signupLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10, // limit each IP to 10 requests per windowMs
  message: { 
    error: "Too many accounts created from this IP, please try again after 15 minutes",
    code: "RATE_LIMIT_EXCEEDED"
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const signinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // limit each IP to 15 login attempts per windowMs
  message: { 
    error: "Too many login attempts from this IP, please try again after 15 minutes",
    code: "RATE_LIMIT_EXCEEDED"
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Utility functions
function isValidPassword(password) {
  return password && password.length >= 6;
}

function sanitizeInput(input) {
  if (typeof input !== 'string') return input;
  return input.trim();
}

// Simplified input validation middleware
const validateSignup = (req, res, next) => {
  const { name, email, password, phone } = req.body;
  
  if (!name || !email || !password || !phone) {
    return res.status(400).json({
      error: "Missing required fields",
      required: ["name", "email", "password", "phone"]
    });
  }
  
  if (!isValidPassword(password)) {
    return res.status(400).json({ error: "Password must be at least 6 characters long" });
  }
  
  // Sanitize inputs
  req.body.name = sanitizeInput(name);
  req.body.email = sanitizeInput(email).toLowerCase();
  
  next();
};

// USER AUTHENTICATION ROUTES

// User Sign In
router.post('/user/signin', signinLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ 
        error: "Validation failed",
        details: "Email and password are required" 
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Direct password comparison with bcrypt
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) {
      console.log(`🔐 Failed login attempt for email: ${email}`);
      return res.status(400).json({ error: "Invalid email or password" });
    }

    const token = jwt.sign({
      email: user.email,
      id: user._id,
      userType: 'user'
    }, config.jwt.secret, { 
      expiresIn: config.jwt.expiresIn
    });

    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      userType: 'user'
    };

    res.status(200).json({
      success: true,
      token,
      user: userData,
      message: "Login successful"
    });

  } catch (err) {
    console.error('Signin error:', err);
    res.status(500).json({ 
      error: "Internal server error"
    });
  }
});

// User Sign Up
router.post('/user/signup', signupLimiter, validateSignup, async (req, res) => {
  try {
    const { name, email, password, phone, address } = req.body;

    console.log('User signup attempt:', email);

    // Check if user already exists
    const normalizedEmail = email.toLowerCase().trim();
    const userExist = await User.findOne({ email: normalizedEmail });
    
    if (userExist) {
      console.log('❌ User already exists:', normalizedEmail);
      return res.status(400).json({ 
        error: "Email already registered",
        details: "This email address is already associated with an account" 
      });
    }

    // Hash password with bcrypt
    const hashedPassword = await bcrypt.hash(password, 12);

    // Create user directly without activation
    const user = new User({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      phone,
      address: address || '',
      userType: 'user',
      isActive: true
    });

    await user.save();

    // Generate login token immediately
    const token = jwt.sign({
      email: user.email,
      id: user._id,
      userType: 'user'
    }, config.jwt.secret, { 
      expiresIn: config.jwt.expiresIn
    });

    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      address: user.address,
      userType: 'user'
    };

    res.status(201).json({
      success: true,
      token,
      user: userData,
      message: "Account created successfully!",
      note: "You are now logged in"
    });

  } catch (err) {
    console.error('Signup error:', err);
    
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        error: "Validation failed",
        details: Object.values(err.errors).map(e => e.message)
      });
    }
    
    // Handle duplicate key errors
    if (err.code === 11000) {
      return res.status(400).json({
        error: "Email already registered",
        details: "This email address is already in use"
      });
    }
    
    res.status(500).json({ 
      error: "Internal server error"
    });
  }
});

// PROVIDER AUTHENTICATION ROUTES

// Provider Sign In
router.post('/provider/signin', signinLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const provider = await Provider.findOne({ email: email.toLowerCase() });

    if (!provider) {
      return res.status(400).json({ error: "Invalid email or password" });
    }

    // Direct password comparison with bcrypt
    const valid = await bcrypt.compare(password, provider.password);
    if (!valid) {
      console.log(`🔐 Failed provider login attempt for email: ${email}`);
      return res.status(400).json({ error: "Invalid email or password" });
    }

    const token = jwt.sign({
      email: provider.email,
      id: provider._id,
      userType: 'provider'
    }, config.jwt.secret, { 
      expiresIn: config.jwt.expiresIn
    });

    const providerData = {
      id: provider._id,
      name: provider.name,
      email: provider.email,
      phone: provider.phone,
      address: provider.address,
      businessName: provider.businessName,
      businessType: provider.businessType,
      userType: 'provider'
    };

    res.status(200).json({
      success: true,
      token,
      user: providerData,
      message: "Login successful"
    });

  } catch (err) {
    console.error('Provider signin error:', err);
    res.status(500).json({ 
      error: "Internal server error"
    });
  }
});

// Provider Sign Up
router.post('/provider/signup', signupLimiter, validateSignup, async (req, res) => {
  try {
    const {
      name, email, password, phone, address,
      businessName, businessType, licenseNumber
    } = req.body;

    console.log('Provider signup attempt:', email);

    const normalizedEmail = email.toLowerCase().trim();
    const providerExist = await Provider.findOne({ email: normalizedEmail });
    if (providerExist) {
      return res.status(400).json({ 
        error: "Email already registered",
        details: "This email address is already associated with a provider account" 
      });
    }

    // Hash password with bcrypt
    const hashedPassword = await bcrypt.hash(password, 12);

    const providerData = {
      name: sanitizeInput(name),
      email: normalizedEmail,
      password: hashedPassword,
      phone,
      address: address || '',
      businessName: businessName || '',
      licenseNumber: licenseNumber || '',
      userType: 'provider',
      isActive: true
    };

    if (businessType && businessType.trim() !== '') {
      providerData.businessType = businessType;
    }

    const provider = new Provider(providerData);
    await provider.save();

    // Generate login token immediately
    const token = jwt.sign({
      email: provider.email,
      id: provider._id,
      userType: 'provider'
    }, config.jwt.secret, { 
      expiresIn: config.jwt.expiresIn
    });

    const providerDataResponse = {
      id: provider._id,
      name: provider.name,
      email: provider.email,
      phone: provider.phone,
      address: provider.address,
      businessName: provider.businessName,
      businessType: provider.businessType,
      userType: 'provider'
    };

    res.status(201).json({
      success: true,
      token,
      user: providerDataResponse,
      message: "Provider account created successfully!",
      note: "You are now logged in"
    });

  } catch (err) {
    console.error('Provider signup error:', err);
    
    if (err.name === 'ValidationError') {
      return res.status(400).json({
        error: "Validation failed",
        details: Object.values(err.errors).map(e => e.message)
      });
    }
    
    if (err.code === 11000) {
      return res.status(400).json({
        error: "Email already registered",
        details: "This email address is already in use"
      });
    }
    
    res.status(500).json({ 
      error: "Internal server error"
    });
  }
});

// SIMPLE FORGOT PASSWORD - Direct password change
router.post('/password/forgot', async (req, res) => {
  try {
    const { email, userType, newPassword } = req.body;
    
    if (!email || !userType || !newPassword) {
      return res.status(400).json({ 
        error: "Missing required fields",
        details: "email, userType, and newPassword are required" 
      });
    }

    if (!isValidPassword(newPassword)) {
      return res.status(400).json({ 
        error: "Invalid password",
        details: "Password must be at least 6 characters long" 
      });
    }

    const Model = userType === 'provider' ? Provider : User;
    const account = await Model.findOne({ email: email.toLowerCase() });

    // If account doesn't exist, return error
    if (!account) {
      return res.status(400).json({ 
        error: "Invalid request",
        details: "If the email exists, password has been reset"
      });
    }

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, 12);
    
    // Update the password directly
    account.password = hashedPassword;
    await account.save();

    console.log(`✅ Password reset successfully for: ${email}`);

    return res.status(200).json({ 
      success: true,
      message: "Password reset successfully",
      note: "You can now login with your new password"
    });

  } catch (err) {
    console.error('Forgot password error:', err);
    return res.status(500).json({ 
      error: "Internal server error"
    });
  }
});

// Password verification endpoint for profile updates
router.post('/verify-password', async (req, res) => {
  try {
    const { email, password, userType } = req.body;

    console.log('Password verification request:', { email, userType });

    if (!email || !password || !userType) {
      return res.status(400).json({
        success: false,
        error: "Missing required fields",
        details: "Email, password, and userType are required"
      });
    }

    let user;
    if (userType === 'provider') {
      user = await Provider.findOne({ email: email.toLowerCase() });
    } else {
      user = await User.findOne({ email: email.toLowerCase() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        error: "User not found"
      });
    }

    const isValidPassword = await bcrypt.compare(password, user.password);

    res.json({
      success: true,
      isValid: isValidPassword
    });

  } catch (err) {
    console.error('Password verification error:', err);
    res.status(500).json({
      success: false,
      error: "Internal server error"
    });
  }
});

// Health check for auth routes
router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'Authentication API',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    features: {
      userAuth: true,
      providerAuth: true,
      passwordHashing: true,
      passwordReset: true,
      rateLimiting: true
    }
  });
});

module.exports = router;