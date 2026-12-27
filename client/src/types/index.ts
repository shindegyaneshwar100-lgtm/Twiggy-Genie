export interface UserProfile {
  token: string;
  userId: string;
  city: string;
  diet: string;
  allergens: string[];
  defaultBudget: number;
}
export interface Message {
  role: 'user' | 'assistant';
  content: string;
  toolTrace?: any[];
}

export interface Restaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  rating: number;
  priceBand: number;
  isOpen: boolean;
  estimatedDeliveryMinutes: number;
}

export interface MenuItem {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  price: number;
  prepMinutes: number;
  rating: number;
  isSafeForUser: boolean;
  dietWarning?: string;
  allergenWarning?: string;
}

export interface CartItem {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface CartData {
  restaurantId?: string;
  items: CartItem[];
  totalAmount: number;
}

export interface Order {
  orderId: string;
  restaurantId?: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  items: CartItem[];
}
