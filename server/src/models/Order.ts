import mongoose, { Schema, Document } from 'mongoose';

export interface IOrderItem {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface IOrder extends Document {
  orderId: string;
  userId: string;
  restaurantId: string;
  items: IOrderItem[];
  totalAmount: number;
  status: 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  confirmationId?: string;
  confirmationExpiresAt?: Date;
  isConfirmed: boolean;
  createdAt: Date;
}

const OrderItemSchema = new Schema<IOrderItem>({
  dishId: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
  quantity: { type: Number, required: true }
});

const OrderSchema = new Schema<IOrder>({
  orderId: { type: String, required: true, unique: true, index: true },
  userId: { type: String, required: true, index: true },
  restaurantId: { type: String, required: true },
  items: { type: [OrderItemSchema], required: true },
  totalAmount: { type: Number, required: true },
  status: {
    type: String,
    enum: ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'],
    default: 'PLACED'
  },
  confirmationId: { type: String },
  confirmationExpiresAt: { type: Date },
  isConfirmed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

export const Order = mongoose.model<IOrder>('Order', OrderSchema);
