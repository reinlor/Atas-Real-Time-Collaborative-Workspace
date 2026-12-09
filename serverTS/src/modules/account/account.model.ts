import { Schema, model } from 'mongoose';
import { IUser } from './account.schema.js';
import bcrypt from "bcrypt";
import { hashPassword } from './account.utils.js';

const SALT_ROUNDS = 10;

const accountSchema = new Schema<IUser>(
  {
    username: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      minlength: 3,
      maxlength: 20,
    },
    password: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

accountSchema.pre('save', async function () {
  if (!this.isModified('password')) return;

  this.password = await hashPassword(this.password);
})

export const Account = model<IUser>('Account', accountSchema);