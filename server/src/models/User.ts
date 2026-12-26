import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  userId: string;
  tokenHash: string;
  city: string;
  diet: 'veg' | 'jain' | 'eggetarian' | 'nonveg';
  allergens: string[];
  defaultBudget: number;
  createdAt: Date;
}

const UserSchema = new Schema<IUser>({
  userId: { type: String, required: true, unique: true, index: true },
  tokenHash: { type: String, required: true },
  city: { type: String, required: true },
  diet: { type: String, enum: ['veg', 'jain', 'eggetarian', 'nonveg'], required: true },
  allergens: { type: [String], default: [] },
  defaultBudget: { type: Number, required: true, default: 1000 },
  createdAt: { type: Date, default: Date.now }
});

export const User = mongoose.model<IUser>('User', UserSchema);
