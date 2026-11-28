import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { signAccessToken } from '../utils/jwt.js';
import { registerSchema, loginSchema } from '../validators/authValidator.js';

const SALT_ROUNDS = 12;

const formatValidationErrors = (issues) =>
  issues.map((issue) => ({
    field: issue.path.join('.') || 'body',
    message: issue.message,
  }));

const toPublicUser = (user) => ({
  id: user._id,
  name: user.name,
  companyName: user.companyName,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

export const registerClient = async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatValidationErrors(parsed.error.issues),
      });
    }

    const { name, companyName, email, password } = parsed.data;

    const existingUser = await User.findOne({ email }).lean();
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'An account with this email already exists',
      });
    }

    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // Strictly hardcode role to 'client' to prevent privilege escalation
    const newUser = await User.create({
      name,
      companyName,
      email,
      password: hashedPassword,
      role: 'client',
    });

    const token = signAccessToken(newUser);

    return res.status(201).json({
      success: true,
      message: 'Client account registered successfully',
      token,
      user: toPublicUser(newUser),
    });
  } catch (error) {
    console.error('[VaultPay Auth] Register error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during registration',
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: formatValidationErrors(parsed.error.issues),
      });
    }

    const { email, password } = parsed.data;

    // Explicitly opt in to the hidden password hash
    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = signAccessToken(user);

    return res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: toPublicUser(user),
    });
  } catch (error) {
    console.error('[VaultPay Auth] Login error:', error.message);
    return res.status(500).json({
      success: false,
      message: 'Internal server error during login',
    });
  }
};

export const getCurrentUser = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
};

export const listClients = async (req, res, next) => {
  try {
    const clients = await User.find({ role: 'client' })
      .select('_id name companyName email createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      success: true,
      count: clients.length,
      clients: clients.map((client) => ({
        id: client._id,
        name: client.name,
        companyName: client.companyName,
        email: client.email,
        createdAt: client.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
};