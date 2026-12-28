import { HydratedDocument, Model, ObjectId, Types } from 'mongoose';
import { IUser } from './account.schema.js';

export interface IAccountTimestamps {
  createdAt: Date;
  updatedAt: Date;
}

export type AccountDocument = HydratedDocument<IUser & IAccountTimestamps>;
export type AccountModel = Model<IUser & IAccountTimestamps>;

export interface ConfirmationUser {
  _id: Types.ObjectId | string;
  email: string;
  username: string;
}

export interface ConfirmationTokenPayload {
  id: string;
  type: 'email_confirmation' | 'password_reset';
}

export interface AuthTokenPayload {
  id: string;
}

export type RegisterAccountInput = Omit<IUser, 'isVerified'>;
export type LoginAccountInput = Pick<IUser, 'email' | 'password'>;

export interface ResetPasswordInput {
  token: string;
  password: string;
}

export type SafeAccountDTO = Omit<IUser, 'password'> & {
  _id: string;
  createdAt?: Date;
  updatedAt?: Date;
};

// Payload Type Definitions
export interface GenericUser {
  _id: Types.ObjectId | string,
  username: string,
  email: string
}