import express from 'express';
import User from '../models/User.js';
import UserProfile from '../models/UserProfile.js';
import BankAccount from '../models/BankAccount.js';
import Transaction from '../models/Transaction.js';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { catchAsync } from '../utils/catchAsync.js';
import { AppError } from '../middlewares/errorHandler.js';
import {
    profileSchema,
    changePinSchema,
    bankAccountSchema,
    amountSchema,
    syncTokensSchema
} from '../utils/validators.js';
import { protect } from '../middlewares/authMiddleware.js';

const router = express.Router();

// Enforce JWT validation on all /api/* routes
router.use(protect);

const hashPin = (pin: string) => bcrypt.hashSync(pin, 10);

router.get("/balance/:userId", catchAsync(async (req, res) => {
    const user = await User.findOne({ id: req.params.userId });
    res.json({ balance: user ? user.balance : 0 });
}));

router.get("/profile/:userId", catchAsync(async (req, res) => {
    const profile = await UserProfile.findOne({ user_id: req.params.userId });
    if (profile) {
        const { pin_hash, ...rest } = profile.toObject();
        res.json({ ...rest, pin: '****' });
    } else {
        res.json({ name: 'User', pin: '****', age: '', gender: '', photo: '' });
    }
}));

router.post("/profile", catchAsync(async (req, res) => {
    const validatedData = profileSchema.parse(req.body);
    const { userId, name, age, gender, photo } = validatedData;
    await UserProfile.findOneAndUpdate(
        { user_id: userId },
        { name, age, gender, photo },
        { upsert: true, new: true }
    );
    res.json({ success: true });
}));

router.post("/change-pin", catchAsync(async (req, res) => {
    const validatedData = changePinSchema.parse(req.body);
    const { userId, oldPin, newPin } = validatedData;
    const profile = await UserProfile.findOne({ user_id: userId });

    if (profile && profile.pin_hash) {
        const isDefault = bcrypt.compareSync('1234', profile.pin_hash);
        const isEmpty = profile.pin_hash === '';

        if (!isDefault && !isEmpty && oldPin) {
            if (!bcrypt.compareSync(oldPin, profile.pin_hash)) {
                throw new AppError("Incorrect current PIN", 400);
            }
        }
    }

    await UserProfile.findOneAndUpdate({ user_id: userId }, { pin_hash: hashPin(newPin) }, { upsert: true });
    res.json({ success: true });
}));

router.get("/bank-accounts/:userId", catchAsync(async (req, res) => {
    const accounts = await BankAccount.find({ user_id: req.params.userId });
    res.json(accounts.map((acc: any) => ({
        ...acc.toObject(),
        isPrimary: acc.is_primary,
        bankName: acc.bank_name,
        accountNumber: acc.account_number,
        ifscCode: acc.ifsc_code,
        cardLast4: acc.card_last4
    })));
}));

router.post("/bank-accounts", catchAsync(async (req, res) => {
    const validatedData = bankAccountSchema.parse(req.body);
    const { id, userId, bankName, accountNumber, ifscCode, cardLast4, isPrimary } = validatedData;
    const newAccount = new BankAccount({ id, user_id: userId, bank_name: bankName, account_number: accountNumber, ifsc_code: ifscCode, card_last4: cardLast4, is_primary: isPrimary ? true : false });
    await newAccount.save();
    res.json({ success: true });
}));

router.delete("/bank-accounts/:id", catchAsync(async (req, res) => {
    await BankAccount.findOneAndDelete({ id: req.params.id });
    res.json({ success: true });
}));

router.get("/transactions/:userId", catchAsync(async (req, res) => {
    const txs = await Transaction.find({ user_id: req.params.userId }).sort({ createdAt: -1 });
    res.json(txs.map((tx: any) => ({
        ...tx.toObject(),
        timestamp: new Date(tx.createdAt).getTime()
    })));
}));

router.post("/preload", catchAsync(async (req, res) => {
    const validatedData = amountSchema.parse(req.body);
    const { userId, amount } = validatedData;
    const user = await User.findOne({ id: userId });

    if (!user || user.balance < amount) {
        throw new AppError("Insufficient balance", 400);
    }

    user.balance -= amount;
    await user.save();

    const txId = 'PRE-' + crypto.randomBytes(3).toString('hex').toUpperCase();
    const newTx = new Transaction({ id: txId, user_id: userId, type: 'preload', amount, status: 'synced' });
    await newTx.save();

    res.json({ success: true, newBalance: user.balance });
}));

router.post("/deposit", catchAsync(async (req, res) => {
    const validatedData = amountSchema.parse(req.body);
    const { userId, amount } = validatedData;

    const user = await User.findOneAndUpdate(
        { id: userId },
        { $inc: { balance: amount } },
        { new: true, upsert: true }
    );
    res.json({ success: true, newBalance: user?.balance });
}));

router.post("/sync", catchAsync(async (req, res) => {
    const validatedData = syncTokensSchema.parse(req.body);
    const { tokens, receiverId } = validatedData;
    let totalSynced = 0;

    for (const token of tokens) {
        const existing = await Transaction.findOne({ id: token.id });
        if (existing) continue;

        const newTx = new Transaction({
            id: token.id,
            user_id: receiverId,
            type: 'received',
            amount: token.amount,
            status: 'synced',
            metadata: JSON.stringify({ senderId: token.senderId })
        });
        await newTx.save();
        totalSynced += token.amount;
    }

    if (totalSynced > 0) {
        await User.findOneAndUpdate({ id: receiverId }, { $inc: { balance: totalSynced } }, { upsert: true });
    }

    res.json({ success: true, totalSynced });
}));

export default router;
