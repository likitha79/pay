import mongoose, { Document, Schema } from 'mongoose';

export interface ITransaction extends Document {
    id: string;
    user_id: string;
    type: string;
    amount: number;
    status: string;
    metadata?: string;
}

const transactionSchema = new Schema<ITransaction>({
    id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, ref: 'User' },
    type: { type: String, required: true },
    amount: { type: Number, required: true },
    status: { type: String, required: true },
    metadata: { type: String }
}, {
    timestamps: true
});

const Transaction = mongoose.model<ITransaction>('Transaction', transactionSchema);
export default Transaction;
