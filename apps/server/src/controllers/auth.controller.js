import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import Otp from '../models/otp.model.js';
import User from '../models/user.model.js';
import { sendOtpEmail } from '../services/email.service.js';
import { sendError, sendSuccess } from '../utils/response.utils.js';

const OTP_ATTEMPTS = 5;
const emailSchema = z.string().trim().email().transform((value) => value.toLowerCase());
const passwordSchema = z.string().min(8).max(72);
const codeSchema = z.string().regex(/^\d{6}$/);

function validate(res, schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) {
    sendError(res, 'Validation failed', 400, result.error.flatten().fieldErrors);
    return null;
  }
  return result.data;
}

async function issueOtp(email, purpose) {
  const recent = await Otp.findOne({
    email,
    sentAt: { $gt: new Date(Date.now() - 60 * 1000) },
  }).sort({ sentAt: -1 });
  if (recent) {
    const retryAfterSeconds = Math.ceil((recent.sentAt.getTime() + 60 * 1000 - Date.now()) / 1000);
    const error = new Error(`Please wait ${retryAfterSeconds} seconds before requesting another code`);
    error.statusCode = 429;
    throw error;
  }
  await Otp.deleteMany({ email, purpose });
  const code = String(crypto.randomInt(100000, 1000000));
  await Otp.create({
    email,
    purpose,
    codeHash: await bcrypt.hash(code, 12),
    expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    sentAt: new Date(),
  });
  await sendOtpEmail(email, code, purpose);
}

async function consumeOtp(email, code, purpose) {
  const otp = await Otp.findOne({ email, purpose });
  if (!otp) return { error: 'Code is invalid or expired' };
  if (otp.expiresAt <= new Date()) {
    await otp.deleteOne();
    return { error: 'Code is invalid or expired' };
  }
  if (otp.attempts >= OTP_ATTEMPTS) return { error: 'Too many attempts. Request a new code.' };
  if (!(await bcrypt.compare(code, otp.codeHash))) {
    otp.attempts += 1;
    await otp.save();
    return { error: 'Code is invalid or expired' };
  }
  await otp.deleteOne();
  return { otp };
}

function tokenFor(user) {
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

export async function register(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    const password = validate(res, passwordSchema, req.body.password);
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!email || !password) return;
    if (name.length < 2 || name.length > 80) return sendError(res, 'Name must be 2 to 80 characters', 400);

    const existing = await User.findOne({ email });
    if (existing?.isVerified) return sendError(res, 'An account with this email already exists', 409);
    const details = {
      name,
      email,
      phone: typeof req.body.phone === 'string' ? req.body.phone.trim() : '',
      passwordHash: await bcrypt.hash(password, 12),
      isVerified: false,
    };
    if (existing) {
      await User.updateOne({ _id: existing._id }, details);
    } else {
      await User.create(details);
    }
    await issueOtp(email, 'verify-email');
    return sendSuccess(res, { email }, existing ? 'Details updated. Verification code sent.' : 'Account created. Verification code sent.', existing ? 200 : 201);
  } catch (error) {
    return next(error);
  }
}

export async function verify(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    const code = validate(res, codeSchema, req.body.code);
    if (!email || !code) return;
    const result = await consumeOtp(email, code, 'verify-email');
    if (result.error) return sendError(res, result.error, 400);
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) return sendError(res, 'Account not found', 404);
    user.isVerified = true;
    await user.save();
    return sendSuccess(res, { token: tokenFor(user), user: publicUser(user) }, 'Email verified');
  } catch (error) {
    return next(error);
  }
}

export async function resendCode(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    const purpose = req.body.purpose;
    if (!email) return;
    if (!['verify-email', 'reset-password'].includes(purpose)) {
      return sendError(res, 'A valid purpose is required', 400);
    }
    const user = await User.findOne({ email });
    if (!user) return sendError(res, 'Account not found', 404);
    if (purpose === 'verify-email' && user.isVerified) return sendError(res, 'Email is already verified', 400);
    await issueOtp(email, purpose);
    return sendSuccess(res, { email, purpose }, purpose === 'reset-password' ? 'Password reset code sent' : 'Verification code sent');
  } catch (error) {
    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    const password = validate(res, passwordSchema, req.body.password);
    if (!email || !password) return;
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendError(res, 'Invalid email or password', 401);
    }
    if (!user.isVerified) return sendError(res, 'Email is not verified', 403);
    return sendSuccess(res, { token: tokenFor(user), user: publicUser(user) }, 'Login successful');
  } catch (error) {
    return next(error);
  }
}

export async function forgotPassword(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    if (!email) return;
    const user = await User.findOne({ email });
    if (user) await issueOtp(email, 'reset-password');
    return sendSuccess(res, null, 'If an account exists, a reset code has been sent');
  } catch (error) {
    return next(error);
  }
}

export async function resetPassword(req, res, next) {
  try {
    const email = validate(res, emailSchema, req.body.email);
    const code = validate(res, codeSchema, req.body.code);
    const password = validate(res, passwordSchema, req.body.password);
    if (!email || !code || !password) return;
    const result = await consumeOtp(email, code, 'reset-password');
    if (result.error) return sendError(res, result.error, 400);
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) return sendError(res, 'Account not found', 404);
    user.passwordHash = await bcrypt.hash(password, 12);
    user.passwordChangedAt = new Date();
    user.isVerified = true;
    await user.save();
    return sendSuccess(res, null, 'Password reset successful');
  } catch (error) {
    return next(error);
  }
}

export function publicUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    isVerified: user.isVerified,
  };
}
