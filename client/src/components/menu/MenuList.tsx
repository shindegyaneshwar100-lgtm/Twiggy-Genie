import React from 'react';
import { Search, ShieldCheck, AlertCircle, Plus, Utensils } from 'lucide-react';
import { Restaurant, MenuItem } from '../../types';

interface MenuListProps {
  restaurants: Restaurant[];
  selectedRestId: string;
  onSelectRestaurant: (restId: string) => void;
  menuItems: MenuItem[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  onAddToCart: (dishId: string) => void;
}

export const MenuList: React.FC<MenuListProps> = ({
  restaurants,
  selectedRestId,
  onSelectRestaurant,
  menuItems,
  searchQuery,
  setSearchQuery,
  onAddToCart
}) => {
  const currentRest = restaurants.find(r => r.id === selectedRestId);

  const filteredMenu = menuItems.filter(item =>
    item.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="p-6 flex flex-col h-[75vh]">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h3 className="font-serif font-bold text-gray-900 text-xl">Artisan Menu & Guardrails</h3>
          <p className="text-xs text-gray-500 font-light mt-0.5">Real-time dietary compatibility and allergen safety enforcement</p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedRestId}
            onChange={e => onSelectRestaurant(e.target.value)}
            className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs"
          >
            {restaurants.map(r => (
              <option key={r.id} value={r.id}>{r.name} ({r.city})</option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative mb-6">
        <Search size={18} className="absolute left-4 top-3.5 text-gray-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => setSearchQuery(e.target.value)}
          placeholder="Search dishes..."
          className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-200 bg-white text-sm font-light focus:outline-none focus:ring-2 focus:ring-primary shadow-2xs"
        />
      </div>

      {currentRest && !currentRest.isOpen && (
        <div className="mb-4 bg-rose-50 border border-rose-200 p-3.5 rounded-xl text-xs text-rose-800 flex items-center gap-2 font-medium">
          <AlertCircle size={16} className="flex-shrink-0" />
          <span>Notice: This restaurant is currently closed. Orders cannot be placed at this time.</span>
        </div>
      )}

      <div className="flex-1 overflow-y-auto space-y-3.5 pr-1">
        {filteredMenu.map(item => (
          <div key={item.id} className="border border-gray-200/80 rounded-2xl p-4.5 flex items-center justify-between bg-white shadow-2xs hover:border-gray-300 transition">
            <div className="space-y-1.5 pr-4 flex-1">
              <div className="flex items-center gap-2.5">
                <span className={`w-3 h-3 rounded-full flex-shrink-0 ${item.vegType === 'veg' ? 'bg-emerald-500' : item.vegType === 'egg' ? 'bg-amber-500' : 'bg-rose-500'}`} title={item.vegType} />
                <h4 className="font-serif font-bold text-gray-900 text-sm">{item.name}</h4>
                {item.jainFriendly && <span className="bg-purple-50 text-purple-700 text-[10px] px-2 py-0.5 rounded-md font-bold tracking-wide">JAIN</span>}
              </div>

              <div className="flex items-center gap-4 text-xs text-gray-500 font-medium">
                <span className="font-bold text-gray-900 text-sm">₹{item.price}</span>
                <span>•</span>
                <span>Prep: {item.prepMinutes} mins</span>
              </div>

              {/* Safety Badge */}
              <div className="pt-0.5">
                {item.isSafeForUser ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg font-medium">
                    <ShieldCheck size={13} /> Safe for your profile
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded-lg font-medium">
                    <AlertCircle size={13} /> {item.dietWarning || item.allergenWarning}
                  </span>
                )}
              </div>
            </div>

            <button
              onClick={() => onAddToCart(item.id)}
              disabled={!item.isSafeForUser || (currentRest && !currentRest.isOpen)}
              className="bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:hover:bg-primary text-white px-4.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition shadow-sm"
            >
              <Plus size={15} />
              <span>Add</span>
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
