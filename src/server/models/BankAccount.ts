import mongoose, { Document, Schema } from 'mongoose';

export interface IBankAccount extends Document {
    id: string;
    user_id: string;
    bank_name: string;
    account_number: string;
    ifsc_code: string;
    card_last4: string;
    is_primary: boolean;
}

const bankAccountSchema = new Schema<IBankAccount>({
    id: { type: String, required: true, unique: true },
    user_id: { type: String, required: true, ref: 'User' },
    bank_name: { type: String, required: true },
    account_number: { type: String, required: true },
    ifsc_code: { type: String, required: true },
    card_last4: { type: String, required: true },
    is_primary: { type: Boolean, default: false }
}, {
    timestamps: true
});

const BankAccount = mongoose.model<IBankAccount>('BankAccount', bankAccountSchema);
export default BankAccount;
