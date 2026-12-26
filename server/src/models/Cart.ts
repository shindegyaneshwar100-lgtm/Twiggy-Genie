import mongoose, { Schema, Document } from 'mongoose';

export interface ICartItem {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface ICart extends Document {
  userId: string;
  restaurantId: string;
  items: ICartItem[];
  updatedAt: Date;
}

const CartItemSchema = new Schema<ICartItem>({
  dishId: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true, min: 1 }
});

const CartSchema = new Schema<ICart>({
  userId: { type: String, required: true, unique: true, index: true },
  restaurantId: { type: String, required: true },
  items: { type: [CartItemSchema], default: [] },
  updatedAt: { type: Date, default: Date.now }
});

export const Cart = mongoose.model<ICart>('Cart', CartSchema);
