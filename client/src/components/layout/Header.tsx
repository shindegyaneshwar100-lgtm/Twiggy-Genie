import React from 'react';
import { Utensils, MapPin, ShoppingBag, Sparkles, User, LogOut } from 'lucide-react';
import { UserProfile, CartData } from '../../types';

interface HeaderProps {
  profile: UserProfile;
  activeTab: string;
  setActiveTab: (tab: 'chat' | 'restaurants' | 'menu' | 'cart' | 'tracking') => void;
  cart: CartData;
  onSwitchProfile: () => void;
}

export const Header: React.FC<HeaderProps> = ({ profile, activeTab, setActiveTab, cart, onSwitchProfile }) => {
  const totalCartCount = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <header className="bg-white/80 backdrop-blur-md border-b border-gray-200/60 sticky top-0 z-30 px-6 py-4 flex items-center justify-between shadow-xs">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 bg-primary text-white rounded-2xl flex items-center justify-center shadow-md shadow-primary/20">
          <Utensils size={20} />
        </div>
        <div>
          <h2 className="font-serif font-bold text-gray-900 leading-tight text-base">Twiggy</h2>
          <div className="flex items-center gap-2 text-[11px] text-gray-500">
            <span className="flex items-center gap-1 font-medium text-gray-700"><MapPin size={11} className="text-primary" /> {profile.city}</span>
            <span>•</span>
            <span className="uppercase font-bold text-primary tracking-wider">{profile.diet}</span>
          </div>
        </div>
      </div>

      <nav className="hidden md:flex items-center gap-1.5 bg-gray-100/80 p-1 rounded-2xl border border-gray-200/50">
        <button onClick={() => setActiveTab('chat')} className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide transition flex items-center gap-1.5 ${activeTab === 'chat' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
          <Sparkles size={14} className="text-primary" />
          <span>Genie AI</span>
        </button>
        <button onClick={() => setActiveTab('restaurants')} className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide transition ${activeTab === 'restaurants' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Restaurants</button>
        <button onClick={() => setActiveTab('menu')} className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide transition ${activeTab === 'menu' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Menu & Safety</button>
        <button onClick={() => setActiveTab('cart')} className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide transition flex items-center gap-2 ${activeTab === 'cart' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
          <ShoppingBag size={14} />
          <span>Cart</span>
          {totalCartCount > 0 && <span className="w-5 h-5 bg-primary text-white text-[10px] font-bold rounded-full flex items-center justify-center shadow-xs">{totalCartCount}</span>}
        </button>
        <button onClick={() => setActiveTab('tracking')} className={`px-4 py-2 rounded-xl text-xs font-semibold tracking-wide transition ${activeTab === 'tracking' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Orders</button>
      </nav>

      <button onClick={onSwitchProfile} className="text-xs font-medium text-gray-600 hover:text-gray-900 border border-gray-200 bg-white hover:bg-gray-50 px-3.5 py-2 rounded-xl transition flex items-center gap-1.5 shadow-xs">
        <User size={14} />
        <span>Profile Settings</span>
      </button>
    </header>
  );
};
