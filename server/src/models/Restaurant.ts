import mongoose, { Schema, Document } from 'mongoose';

export interface IRestaurant extends Document {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  isOpen: boolean;
  priceBand: number;
}

const RestaurantSchema = new Schema<IRestaurant>({
  id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  city: { type: String, required: true, index: true },
  cuisine: { type: String, required: true },
  description: { type: String, required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  rating: { type: Number, required: true },
  open_hours: { type: String, required: true },
  isOpen: { type: Boolean, required: true, default: true },
  priceBand: { type: Number, required: true }
});

export const Restaurant = mongoose.model<IRestaurant>('Restaurant', RestaurantSchema);
