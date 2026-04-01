import mongoose, { Document, Schema } from 'mongoose';

export interface IUserProfile extends Document {
    user_id: string;
    name: string;
    pin_hash: string;
    age?: string;
    gender?: string;
    photo?: string;
}

const userProfileSchema = new Schema<IUserProfile>({
    user_id: { type: String, required: true, unique: true, ref: 'User' },
    name: { type: String, required: true },
    pin_hash: { type: String, default: '' },
    age: { type: String, default: '' },
    gender: { type: String, default: '' },
    photo: { type: String, default: '' }
}, {
    timestamps: true
});

const UserProfile = mongoose.model<IUserProfile>('UserProfile', userProfileSchema);
export default UserProfile;
