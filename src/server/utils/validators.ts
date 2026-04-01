import { z } from 'zod';

// Previous schemas
export const profileSchema = z.object({
    userId: z.string().min(1, "User ID is required"),
    name: z.string().min(1, "Name is required"),
    age: z.string().optional(),
    gender: z.string().optional(),
    photo: z.string().optional()
});

export const changePinSchema = z.object({
    userId: z.string().min(1, "User ID is required"),
    oldPin: z.string().optional(),
    newPin: z.string().min(4, "PIN must be at least 4 digits")
});

export const bankAccountSchema = z.object({
    id: z.string().min(1, "ID is required"),
    userId: z.string().min(1, "User ID is required"),
    bankName: z.string().min(1, "Bank name is required"),
    accountNumber: z.string().min(1, "Account number is required"),
    ifscCode: z.string().min(1, "IFSC code is required"),
    cardLast4: z.string().length(4, "Card last 4 must be exactly 4 digits"),
    isPrimary: z.boolean().optional()
});

export const amountSchema = z.object({
    userId: z.string().min(1, "User ID is required"),
    amount: z.number().positive("Amount must be positive")
});

export const syncTokensSchema = z.object({
    receiverId: z.string().min(1, "Receiver ID is required"),
    tokens: z.array(z.object({
        id: z.string(),
        amount: z.number().positive(),
        senderId: z.string()
    })).min(1, "At least one token is required")
});

// New Auth Schemas
export const registerSchema = z.object({
    username: z.string().min(3, "Username must be at least 3 characters").max(20, "Username too long"),
    password: z.string().min(6, "Password must be at least 6 characters")
});

export const loginSchema = z.object({
    username: z.string().min(1, "Username is required"),
    password: z.string().min(1, "Password is required")
});
