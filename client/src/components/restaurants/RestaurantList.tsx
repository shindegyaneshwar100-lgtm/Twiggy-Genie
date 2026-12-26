import React from 'react';
import { Compass, Star, MapPin } from 'lucide-react';
import { Restaurant } from '../../types';

interface RestaurantListProps {
  restaurants: Restaurant[];
  selectedRestId: string;
  onSelectRestaurant: (restId: string) => void;
}

export const RestaurantList: React.FC<RestaurantListProps> = ({ restaurants, selectedRestId, onSelectRestaurant }) => {
  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="font-serif font-bold text-gray-900 text-xl">Curated Restaurants</h3>
          <p className="text-xs text-gray-500 font-light mt-0.5">Exceptional culinary partners available in your city</p>
        </div>
        <span className="text-xs bg-primary/10 text-primary px-3.5 py-1 rounded-full font-semibold">{restaurants.length} Partners</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 max-h-[65vh] overflow-y-auto pr-1">
        {restaurants.map(r => (
          <div
            key={r.id}
            onClick={() => onSelectRestaurant(r.id)}
            className={`rounded-2xl p-5 cursor-pointer transition flex flex-col justify-between border ${selectedRestId === r.id ? 'border-primary ring-2 ring-primary/15 bg-primary/[0.02]' : 'border-gray-200/80 hover:border-gray-300 bg-white shadow-2xs'}`}
          >
            <div>
              <div className="flex items-start justify-between mb-2">
                <h4 className="font-serif font-bold text-gray-900 text-base">{r.name}</h4>
                <div className="flex items-center gap-1 bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-lg text-xs font-bold">
                  <Star size={12} className="fill-emerald-600 text-emerald-600" />
                  <span>{r.rating}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-gray-500 mb-3 font-medium">
                <span className="bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-md">{r.cuisine}</span>
                <span>•</span>
                <span className="text-gray-600">{'₹'.repeat(r.priceBand)}</span>
              </div>

              <p className="text-xs text-gray-600 line-clamp-2 mb-4 font-light leading-relaxed">{r.description}</p>
            </div>

            <div className="flex items-center justify-between pt-3.5 border-t border-gray-100 text-xs text-gray-500 font-medium">
              <span className="flex items-center gap-1.5 text-primary">
                <Compass size={14} /> Est. {r.estimatedDeliveryMinutes} mins
              </span>
              <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${r.isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'}`}>
                {r.isOpen ? 'Open Now' : 'Closed'}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
