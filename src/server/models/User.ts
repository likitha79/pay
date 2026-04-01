import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
    id: string; // Keep custom ID mapping for existing frontend logic
    balance: number;
}

const userSchema = new Schema<IUser>({
    id: { type: String, required: true, unique: true },
    balance: { type: Number, default: 10000, min: 0 }
}, {
    timestamps: true // Automatically adds createdAt and updatedAt
});

const User = mongoose.model<IUser>('User', userSchema);
export default User;
