import mongoose, { Schema, Document } from 'mongoose';

export interface IMenuItem extends Document {
  id: string;
  restaurantId: string;
  name: string;
  vegType: 'veg' | 'egg' | 'nonveg';
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
}

const MenuItemSchema = new Schema<IMenuItem>({
  id: { type: String, required: true, unique: true, index: true },
  restaurantId: { type: String, required: true, index: true },
  name: { type: String, required: true },
  vegType: { type: String, enum: ['veg', 'egg', 'nonveg'], required: true },
  jainFriendly: { type: Boolean, required: true, default: false },
  spiceLevel: { type: Number, required: true },
  allergens: { type: [String], default: [] },
  price: { type: Number, required: true },
  prepMinutes: { type: Number, required: true },
  rating: { type: Number, required: true }
});

export const MenuItem = mongoose.model<IMenuItem>('MenuItem', MenuItemSchema);
