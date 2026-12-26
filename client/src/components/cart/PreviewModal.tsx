import React from 'react';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';

interface PreviewModalProps {
  show: boolean;
  previewData: any;
  highValueConfirmed: boolean;
  setHighValueConfirmed: (confirmed: boolean) => void;
  onClose: () => void;
  onPlaceOrder: () => void;
}

export const PreviewModal: React.FC<PreviewModalProps> = ({
  show,
  previewData,
  highValueConfirmed,
  setHighValueConfirmed,
  onClose,
  onPlaceOrder
}) => {
  if (!show || !previewData) return null;

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-md w-full p-8 shadow-2xl space-y-6 border border-gray-100 animate-in fade-in zoom-in-95 duration-200">
        <div className="flex items-center justify-between border-b border-gray-100 pb-4">
          <div className="flex items-center gap-2.5 text-primary font-bold text-base">
            <div className="w-8 h-8 bg-primary/10 rounded-xl flex items-center justify-center">
              <ShieldCheck size={18} />
            </div>
            <span className="font-serif text-gray-900">Order Preview & Security</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center transition">✕</button>
        </div>

        <div className="space-y-4 text-sm">
          <div className="bg-[#FAF8F5] border border-orange-100/60 p-4.5 rounded-2xl space-y-2.5">
            <div className="flex justify-between text-xs text-gray-600">
              <span className="font-light">Restaurant Partner:</span>
              <span className="font-bold text-gray-900">{previewData.restaurant}</span>
            </div>
            <div className="flex justify-between text-xs text-gray-600">
              <span className="font-light">Estimated Delivery Time:</span>
              <span className="font-bold text-primary">{previewData.estimatedDeliveryMinutes} mins</span>
            </div>
            <div className="flex justify-between text-xs text-gray-600">
              <span className="font-light">Single-Use Confirmation ID:</span>
              <span className="font-mono bg-white px-2.5 py-0.5 rounded-lg border border-orange-200 font-bold text-gray-900">{previewData.confirmationId}</span>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-gray-700 uppercase tracking-wider">Item Breakdown</h4>
            <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
              {previewData.items.map((item: any, idx: number) => (
                <div key={idx} className="flex justify-between text-xs text-gray-600">
                  <span className="font-light">{item.quantity}x {item.name}</span>
                  <span className="font-semibold text-gray-900">₹{item.price * item.quantity}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="border-t border-gray-200/80 pt-3 flex justify-between items-center font-bold text-base">
            <span className="font-serif">Total Amount</span>
            <span className="text-primary text-xl font-bold">₹{previewData.totalAmount}</span>
          </div>

          {previewData.requiresHighValueConfirmation && (
            <div className="bg-amber-50/80 border border-amber-200/80 p-3.5 rounded-2xl flex items-start gap-3">
              <input
                type="checkbox"
                id="highValue"
                checked={highValueConfirmed}
                onChange={e => setHighValueConfirmed(e.target.checked)}
                className="mt-0.5 w-4 h-4 text-primary rounded border-gray-300 focus:ring-primary"
              />
              <label htmlFor="highValue" className="text-xs text-amber-900 font-medium cursor-pointer leading-relaxed">
                High-value order (above ₹2,000). Check to confirm explicit placement authorization.
              </label>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3 pt-2">
          <button onClick={onClose} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold py-3.5 rounded-xl transition text-sm">Cancel</button>
          <button
            onClick={onPlaceOrder}
            disabled={previewData.requiresHighValueConfirmation && !highValueConfirmed}
            className="flex-1 bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-semibold py-3.5 rounded-xl transition shadow-lg shadow-primary/25 text-sm flex items-center justify-center gap-1.5"
          >
            <CheckCircle2 size={16} />
            <span>Confirm & Place</span>
          </button>
        </div>
      </div>
    </div>
  );
};
