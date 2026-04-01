import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import UserProfile from '../models/UserProfile.js';
import { catchAsync } from '../utils/catchAsync.js';
import { AppError } from '../middlewares/errorHandler.js';
import { registerSchema, loginSchema } from '../utils/validators.js';

const router = express.Router();

const JWT_SECRET = process.env.JWT_SECRET || "offline_wallet_super_secure_secret_key_2025!";

// Mongoose User model currently stores ID and balance.
// To handle global authentication, we will use the `id` field as the username for login
// The `UserProfile` stores the pin_hash (which we will repurpose as an App Password hash for simplicity here,
// since we don't have a separate Auth schema yet).

router.post('/register', catchAsync(async (req, res) => {
    const validatedData = registerSchema.parse(req.body);
    const { username, password } = validatedData;

    // Check if user already exists
    const existingUser = await User.findOne({ id: username });
    if (existingUser) {
        throw new AppError("Username already exists", 400);
    }

    // Create new wallet user
    const newUser = new User({ id: username, balance: 10000 }); // Seed new users with some test money
    await newUser.save();

    // Create base profile with hashed password in place of PIN
    const hashedPassword = bcrypt.hashSync(password, 10);
    const newProfile = new UserProfile({
        user_id: username,
        name: username,
        pin_hash: hashedPassword
    });
    await newProfile.save();

    // Generate token
    const token = jwt.sign({ id: username }, JWT_SECRET, { expiresIn: '7d' });

    res.status(201).json({
        success: true,
        token,
        user: { id: username, name: username, balance: 10000 }
    });
}));

router.post('/login', catchAsync(async (req, res) => {
    const validatedData = loginSchema.parse(req.body);
    const { username, password } = validatedData;

    const user = await User.findOne({ id: username });
    if (!user) {
        throw new AppError("Invalid credentials", 401);
    }

    const profile = await UserProfile.findOne({ user_id: username });
    if (!profile || !profile.pin_hash) {
        throw new AppError("Invalid credentials", 401);
    }

    const isMatch = bcrypt.compareSync(password, profile.pin_hash);
    if (!isMatch) {
        throw new AppError("Invalid credentials", 401);
    }

    const token = jwt.sign({ id: username }, JWT_SECRET, { expiresIn: '7d' });

    res.json({
        success: true,
        token,
        user: { id: username, name: profile.name, balance: user.balance }
    });
}));

export default router;
