import { UserProfile } from '../../types';
import React, { useState } from 'react';
import { Sparkles, AlertCircle, ArrowRight, Compass, ShieldCheck } from 'lucide-react';

interface AuthScreenProps {
  onLogin: (city: string, diet: string, allergens: string[], budget: number) => void;
  onUpdateProfile?: (city: string, diet: string, allergens: string[], budget: number) => void;
  onCancel?: () => void;
  sessionError: string | null;
  profile?: UserProfile | null;
  isEditing?: boolean;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  onLogin,
  onUpdateProfile,
  onCancel,
  sessionError,
  profile,
  isEditing
}) => {
  const [city, setCity] = useState(profile?.city || 'Bengaluru');
  const [diet, setDiet] = useState(profile?.diet || 'veg');
  const [allergens, setAllergens] = useState(
    profile ? profile.allergens.join(', ') : 'peanuts'
  );
  const [budget, setBudget] = useState(profile?.defaultBudget ?? 1500);
  const handleSubmit = (e: React.FormEvent) => {
  e.preventDefault();

  const parsedAllergens = allergens
    ? allergens.split(',').map(a => a.trim()).filter(Boolean)
    : [];

  if (isEditing && onUpdateProfile) {
    onUpdateProfile(city, diet, parsedAllergens, Number(budget));
  } else {
    onLogin(city, diet, parsedAllergens, Number(budget));
  }

  };

  return (
    <div className="min-h-screen bg-[#FBF9F5] flex items-center justify-center p-6 lg:p-12">
      <div className="max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Left Column: Brand & Editorial Intro */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 bg-primary/10 text-primary px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-wide uppercase">
            <Sparkles size={14} />
            <span>Intelligent Food Experience</span>
          </div>

          <h1 className="text-4xl lg:text-6xl font-serif text-gray-900 tracking-tight leading-[1.1]">
            Exceptional dining, <span className="text-primary italic">curated by AI</span>.
          </h1>

          <p className="text-gray-600 text-base lg:text-lg leading-relaxed font-light max-w-xl">
            Twiggy combines master culinary exploration with advanced safety guardrails and autonomous Model Context Protocol (MCP) orchestration to bring you an effortless, personalized ordering experience.
          </p>

          <div className="grid grid-cols-3 gap-6 pt-4 border-t border-gray-200/60">
            <div>
              <p className="font-serif text-2xl font-bold text-gray-900">120+</p>
              <p className="text-xs text-gray-500 mt-0.5">Verified Restaurants</p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-gray-900">3,000</p>
              <p className="text-xs text-gray-500 mt-0.5">Artisan Dishes</p>
            </div>
            <div>
              <p className="font-serif text-2xl font-bold text-gray-900">100%</p>
              <p className="text-xs text-gray-500 mt-0.5">Diet & Allergen Safe</p>
            </div>
          </div>
        </div>

        {/* Right Column: Premium Setup Card */}
        <div className="lg:col-span-5 bg-white rounded-3xl shadow-xl shadow-gray-200/50 p-8 border border-gray-100 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-primary/5 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />

          <div className="mb-6">
            <h2 className="text-xl font-serif font-bold text-gray-900">Initialize Profile</h2>
            <p className="text-xs text-gray-500 mt-1">Configure your dining preferences to activate intelligent guardrails.</p>
          </div>

          {sessionError && (
            <div className="mb-4 bg-red-50 border border-red-200 p-3 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>{sessionError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Delivery City</label>
              <select value={city} onChange={e => setCity(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/50 text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none transition">
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi">Delhi</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Chennai">Chennai</option>
                <option value="Pune">Pune</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Dietary Preference</label>
              <select value={diet} onChange={e => setDiet(e.target.value)} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/50 text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none transition">
                <option value="veg">Vegetarian (Veg)</option>
                <option value="jain">Jain (Strict)</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Allergens to Avoid</label>
              <input type="text" value={allergens} onChange={e => setAllergens(e.target.value)} placeholder="e.g. peanuts, dairy" className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/50 text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none transition" />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1.5">Order Budget Limit (₹)</label>
              <input type="number" value={budget} onChange={e => setBudget(Number(e.target.value))} className="w-full px-4 py-3 rounded-xl border border-gray-200 bg-gray-50/50 text-sm font-medium focus:ring-2 focus:ring-primary focus:outline-none transition" />
            </div>
               {isEditing && (
  <button
    type="button"
    onClick={onCancel}
    className="w-full border border-gray-300 text-gray-600 font-semibold py-3 rounded-xl transition mt-3"
  >
    Cancel
  </button>
)}
            <button type="submit" className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3.5 rounded-xl transition shadow-lg shadow-primary/25 flex items-center justify-center gap-2 mt-6 text-sm">
              <span>{isEditing ? 'Save Preferences' : 'Enter Twiggy Experience'}</span>
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
