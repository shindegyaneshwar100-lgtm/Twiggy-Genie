import React from 'react';
import { Clock, CheckCircle2, AlertCircle, X, ShieldCheck } from 'lucide-react';
import { Order } from '../../types';

interface OrderTrackingProps {
  orders: Order[];
  onCancelOrder: (orderId: string) => void;
}

export const OrderTracking: React.FC<OrderTrackingProps> = ({ orders, onCancelOrder }) => {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-serif font-bold text-gray-900 text-xl">Order History & Tracking</h3>
          <p className="text-xs text-gray-500 font-light mt-0.5">Live delivery timeline and status monitoring</p>
        </div>
        <span className="text-xs bg-primary/10 text-primary px-3.5 py-1 rounded-full font-semibold">{orders.length} Orders</span>
      </div>

      {orders.length === 0 ? (
        <div className="flex flex-col items-center justify-center text-center p-12 bg-white rounded-2xl border border-gray-100 shadow-2xs">
          <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mb-4">
            <Clock size={28} />
          </div>
          <h4 className="font-serif font-bold text-gray-800 text-base mb-1">No active or past orders</h4>
          <p className="text-xs text-gray-500 font-light max-w-xs leading-relaxed">Place an order from your cart to see live tracking and status updates.</p>
        </div>
      ) : (
        <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1">
          {orders.map(order => {
            const isCancellable = ['PLACED', 'ACCEPTED', 'PREPARING'].includes(order.status);
            return (
              <div key={order.orderId} className="border border-gray-200/80 rounded-2xl p-5 bg-white shadow-2xs space-y-4">
                <div className="flex items-start justify-between border-b border-gray-100 pb-3.5">
                  <div>
                    <span className="text-xs font-mono bg-gray-100 px-3 py-1 rounded-lg text-gray-700 font-medium">ID: {order.orderId}</span>
                    <p className="text-xs text-gray-400 font-light mt-1.5">{new Date(order.createdAt).toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className={`px-3.5 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                      order.status === 'DELIVERED' ? 'bg-emerald-100 text-emerald-800' :
                      order.status === 'CANCELLED' ? 'bg-rose-100 text-rose-800' :
                      'bg-amber-100 text-amber-800'
                    }`}>
                      {order.status}
                    </span>
                    {isCancellable && (
                      <button
                        onClick={() => onCancelOrder(order.orderId)}
                        className="text-xs border border-rose-200 text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-xl font-semibold transition"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">Items Ordered</h4>
                  <div className="space-y-1.5 bg-gray-50/50 p-3 rounded-xl border border-gray-100">
                    {order.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between text-xs text-gray-600">
                        <span className="font-light">{it.quantity}x {it.name}</span>
                        <span className="font-semibold text-gray-900">₹{it.price * it.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100 text-sm">
                  <span className="text-gray-500 font-light">Total Paid</span>
                  <span className="font-bold text-gray-900 text-base font-serif">₹{order.totalAmount}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
