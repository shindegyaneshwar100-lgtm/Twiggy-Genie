import React from 'react';
import { ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import { CartData } from '../../types';

interface CartPanelProps {
  cart: CartData;
  onUpdateQuantity: (dishId: string, qty: number) => void;
  onRemoveItem: (dishId: string) => void;
  onClearCart: () => void;
  onPreviewOrder: () => void;
}

export const CartPanel: React.FC<CartPanelProps> = ({
  cart,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  onPreviewOrder
}) => {
  return (
    <div className="p-6 flex flex-col h-[75vh]">
      <div className="flex items-center justify-between mb-6 border-b border-gray-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
            <ShoppingBag size={18} />
          </div>
          <h3 className="font-serif font-bold text-gray-900 text-xl">Your Cart</h3>
        </div>
        {cart.items.length > 0 && (
          <button onClick={onClearCart} className="text-xs text-rose-600 hover:text-rose-700 flex items-center gap-1 font-semibold transition">
            <Trash2 size={14} /> Clear Cart
          </button>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center text-center p-6 bg-white rounded-2xl border border-gray-100 shadow-2xs">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mb-4">
            <ShoppingBag size={28} />
          </div>
          <h4 className="font-serif font-bold text-gray-800 text-base mb-1">Your cart is empty</h4>
          <p className="text-xs text-gray-500 font-light max-w-xs leading-relaxed">Explore curated restaurants or ask Genie AI to add dishes matching your dietary profile.</p>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-between">
          <div className="space-y-3.5 overflow-y-auto max-h-[44vh] pr-1">
            {cart.items.map(item => (
              <div key={item.dishId} className="flex items-center justify-between border border-gray-200/80 rounded-2xl p-4 bg-white shadow-2xs">
                <div className="flex-1 pr-3">
                  <h4 className="font-serif font-bold text-gray-900 text-sm mb-0.5">{item.name}</h4>
                  <span className="text-xs text-gray-500 font-medium">₹{item.price} each</span>
                </div>

                <div className="flex items-center gap-3.5">
                  <div className="flex items-center border border-gray-200 rounded-xl overflow-hidden bg-gray-50/50">
                    <button onClick={() => onUpdateQuantity(item.dishId, item.quantity - 1)} className="px-3 py-1.5 hover:bg-gray-200 text-xs font-bold text-gray-700 transition">-</button>
                    <span className="px-3 text-xs font-bold text-gray-900">{item.quantity}</span>
                    <button onClick={() => onUpdateQuantity(item.dishId, item.quantity + 1)} className="px-3 py-1.5 hover:bg-gray-200 text-xs font-bold text-gray-700 transition">+</button>
                  </div>

                  <span className="font-bold text-gray-900 text-sm w-16 text-right">₹{item.price * item.quantity}</span>

                  <button onClick={() => onRemoveItem(item.dishId)} className="text-gray-400 hover:text-rose-600 transition p-1">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-gray-200/80 pt-4 mt-4 space-y-3 bg-white">
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span className="font-light">Subtotal</span>
              <span className="font-semibold text-gray-900">₹{cart.totalAmount}</span>
            </div>
            <div className="flex items-center justify-between text-sm text-gray-600">
              <span className="font-light">Delivery Fee</span>
              <span className="text-emerald-600 font-semibold tracking-wide text-xs uppercase bg-emerald-50 px-2 py-0.5 rounded">Free</span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-gray-900 border-t border-gray-100 pt-3">
              <span className="font-serif">Total Amount</span>
              <span className="text-primary text-xl font-bold">₹{cart.totalAmount}</span>
            </div>

            <button
              onClick={onPreviewOrder}
              className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3.5 rounded-xl transition shadow-lg shadow-primary/25 flex items-center justify-center gap-2 mt-2 text-sm"
            >
              <span>Preview Order & Calculate ETA</span>
              <ArrowRight size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
