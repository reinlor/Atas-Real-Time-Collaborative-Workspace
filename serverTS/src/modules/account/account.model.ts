import { Schema, model, Types } from 'mongoose';
import { IUser } from './account.schema.js';

const accountSchema = new Schema<IUser>({
    username: { type: String, required: true, unique: true, trim: true },
    password: { type: String, required: true, trim: true, lowercase: true },
    email: { type: String, required: true, trim: true },
    isVerified: { type: Boolean, default: true, trim: true },
}, { timestamps: true })

export const Account = model<IUser>('Account', accountSchema);