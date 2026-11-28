import User from '../models/User.js';
import { verifyAccessToken } from '../utils/jwt.js';

export const verifyJWT = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please provide a valid Bearer token.',
      });
    }

    const token = authHeader.split(' ')[1]?.trim();

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication token is missing.',
      });
    }

    const decoded = verifyAccessToken(token);

    // Zero-Trust DB check: confirm user still exists and load their authoritative role
    const user = await User.findById(decoded.sub)
      .select('_id name companyName email role')
      .lean();

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Account no longer exists. Access revoked.',
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      companyName: user.companyName,
      email: user.email,
      role: user.role,
    };

    return next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token.',
      });
    }

    return next(error);
  }
};

export const requireRole = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required before role authorization.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      console.warn(
        `[VaultPay Security] RBAC Blocked: user=${req.user.id} role=${req.user.role} attempted ${req.method} ${req.originalUrl}`
      );
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you do not have permission to access this resource.',
      });
    }

    return next();
  };
};