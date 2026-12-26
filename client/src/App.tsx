import React, { useState, useEffect } from 'react';
import {
  Utensils, Sparkles, ShoppingBag, Compass, Clock, MapPin, Search,
  Send, ShieldCheck, CheckCircle2, AlertCircle, X, ChevronRight,
  Terminal, User, DollarSign, RefreshCw, Flame, ArrowRight, Check
} from 'lucide-react';

interface UserProfile {
  token: string;
  userId: string;
  city: string;
  diet: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  toolTrace?: any[];
}

interface Restaurant {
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

interface MenuItem {
  id: string;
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

interface CartItem {
  dishId: string;
  name: string;
  price: number;
  quantity: number;
}

interface Order {
  orderId: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  items: CartItem[];
}

export default function App() {
  const [validatingSession, setValidatingSession] = useState<boolean>(() => {
    try {
      return !!localStorage.getItem('twiggy_profile');
    } catch {
      return false;
    }
  });
  const [sessionError, setSessionError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(() => {
    try {
      const saved = localStorage.getItem('twiggy_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    const saved = localStorage.getItem('twiggy_profile');
    if (saved) {
      try {
        const parsed: UserProfile = JSON.parse(saved);
        fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${parsed.token}` }
        })
          .then(async res => {
            if (res.ok) {
              const data = await res.json();
              setProfile({
                token: parsed.token,
                userId: data.userId,
                city: data.city,
                diet: data.diet
              });
            } else if (res.status === 401) {
              localStorage.removeItem('twiggy_profile');
              setProfile(null);
              setSessionError('Your session has expired. Please create a new profile.');
            } else {
              setProfile(parsed);
            }
          })
          .catch(() => {
            setProfile(parsed);
          })
          .finally(() => {
            setValidatingSession(false);
          });
      } catch {
        localStorage.removeItem('twiggy_profile');
        setProfile(null);
        setValidatingSession(false);
      }
    } else {
      setValidatingSession(false);
    }
  }, []);

  const [activeTab, setActiveTab] = useState<'chat' | 'restaurants' | 'menu' | 'cart' | 'tracking'>('chat');

  // Auth setup state
  const [city, setCity] = useState('Bengaluru');
  const [diet, setDiet] = useState('veg');
  const [allergens, setAllergens] = useState('peanuts');
  const [budget, setBudget] = useState(1500);

  // Chat state
  const [messages, setMessages] = useState<Message[]>([
    { role: 'assistant', content: 'Hello! I am **Twiggy Genie**, your AI food ordering assistant. Ask me to find restaurants, check menus matching your diet, or order food naturally in English or Hinglish!' }
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [loadingChat, setLoadingChat] = useState(false);
  const [toolTraces, setToolTraces] = useState<any[]>([]);

  // Restaurant & Menu state
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);
  const [selectedRestId, setSelectedRestId] = useState<string>('');
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  // Cart & Order state
  const [cart, setCart] = useState<{ restaurantId?: string; items: CartItem[]; totalAmount: number }>({ items: [], totalAmount: 0 });
  const [previewData, setPreviewData] = useState<any>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [highValueConfirmed, setHighValueConfirmed] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  // Persist profile and fetch initial data on mount/profile change
  useEffect(() => {
    if (profile) {
      localStorage.setItem('twiggy_profile', JSON.stringify(profile));
      fetchRestaurants(profile.token, profile.city);
      fetchCart(profile.token);
      fetchOrders(profile.token);
    } else {
      localStorage.removeItem('twiggy_profile');
    }
  }, [profile]);

  // 1. Authenticate & Create Session
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/eval/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          diet,
          allergens: allergens ? allergens.split(',').map(a => a.trim()) : [],
          city,
          budget: Number(budget)
        })
      });
      const data = await res.json();
      if (res.ok) {
        const newProfile = { token: data.token, userId: data.userId, city: data.city, diet: data.diet };
        setProfile(newProfile);
        fetchRestaurants(data.token, city);
        fetchCart(data.token);
        fetchOrders(data.token);
      } else {
        alert(data.error || 'Authentication failed');
      }
    } catch (err) {
      console.error('Login error:', err);
      alert('Failed to connect to backend.');
    }
  };

  const fetchRestaurants = async (token: string, targetCity: string) => {
    try {
      const res = await fetch(`/api/restaurants?city=${targetCity}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setRestaurants(data.restaurants);
        if (data.restaurants.length > 0) {
          setSelectedRestId(data.restaurants[0].id);
          fetchMenu(token, data.restaurants[0].id);
        }
      }
    } catch (err) {
      console.error('Error fetching restaurants:', err);
    }
  };

  const fetchMenu = async (token: string, restId: string) => {
    try {
      const res = await fetch(`/api/menu?restaurantId=${restId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setMenuItems(data.menu);
      }
    } catch (err) {
      console.error('Error fetching menu:', err);
    }
  };

  const fetchCart = async (token: string) => {
    try {
      const res = await fetch('/api/cart', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok && data.cart) {
        setCart({ restaurantId: data.cart.restaurantId, items: data.cart.items || [], totalAmount: data.totalAmount || 0 });
      }
    } catch (err) {
      console.error('Error fetching cart:', err);
    }
  };

  const fetchOrders = async (token: string) => {
    try {
      const res = await fetch('/api/orders', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setOrders(data.orders || []);
      }
    } catch (err) {
      console.error('Error fetching orders:', err);
    }
  };

  // Send message to Genie AI Chat endpoint
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || !profile) return;

    const userText = inputMsg;
    setInputMsg('');
    setMessages(prev => [...prev, { role: 'user', content: userText }]);
    setLoadingChat(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${profile.token}`
        },
        body: JSON.stringify({ message: userText })
      });
      const data = await res.json();
      if (res.ok) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.reply, toolTrace: data.toolTrace }]);
        if (data.toolTrace) {
          setToolTraces(prev => [...data.toolTrace, ...prev].slice(0, 10));
        }
        fetchCart(profile.token);
        fetchOrders(profile.token);
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${data.error || 'Failed to get response.'}` }]);
      }
    } catch (err) {
      console.error('Chat error:', err);
      setMessages(prev => [...prev, { role: 'assistant', content: 'Network error connecting to Genie AI.' }]);
    } finally {
      setLoadingChat(false);
    }
  };

  const addToCart = async (dishId: string) => {
    if (!profile || !selectedRestId) return;
    try {
      const res = await fetch('/api/cart/items', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${profile.token}`
        },
        body: JSON.stringify({
          restaurantId: selectedRestId,
          items: [{ dishId, quantity: 1 }]
        })
      });
      const data = await res.json();
      if (res.ok) {
        fetchCart(profile.token);
        alert('Item added to cart successfully!');
      } else {
        alert(data.error || 'Guardrail restriction: Could not add item.');
      }
    } catch (err) {
      console.error('Add to cart error:', err);
    }
  };

  const previewOrder = async () => {
    if (!profile) return;
    try {
      const res = await fetch('/api/orders/preview', {
        method: 'POST',
        headers: { Authorization: `Bearer ${profile.token}` }
      });
      const data = await res.json();
      if (res.ok) {
        setPreviewData(data);
        setShowPreviewModal(true);
      } else {
        alert(data.error || 'Could not preview order.');
      }
    } catch (err) {
      console.error('Preview error:', err);
    }
  };

  const placeOrder = async () => {
    if (!profile || !previewData) return;
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${profile.token}`
        },
        body: JSON.stringify({
          confirmationId: previewData.confirmationId,
          highValueConfirmed
        })
      });
      const data = await res.json();
      if (res.ok) {
        alert('Order placed successfully!');
        setShowPreviewModal(false);
        setPreviewData(null);
        setHighValueConfirmed(false);
        fetchCart(profile.token);
        fetchOrders(profile.token);
        setActiveTab('tracking');
      } else {
        alert(data.error || 'Order placement failed.');
      }
    } catch (err) {
      console.error('Place order error:', err);
    }
  };

  // If validating session on startup
  if (validatingSession) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
        <div className="text-center">
          <RefreshCw className="animate-spin text-primary mx-auto mb-3" size={32} />
          <p className="text-gray-600 text-sm font-medium">Restoring your Twiggy Genie session...</p>
        </div>
      </div>
    );
  }

  // If not logged in, show Auth / Landing Page
  if (!profile) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-orange-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 border border-orange-100">
          <div className="text-center mb-8">
            <div className="w-16 h-16 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-4 text-primary">
              <Utensils size={32} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Twiggy Genie</h1>
            <p className="text-gray-500 text-sm mt-1">India AI Open Round 2 — AI Food Ordering & MCP Platform</p>
          </div>

          {sessionError && (
            <div className="mb-4 bg-red-50 border border-red-200 p-3 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle size={16} className="flex-shrink-0" />
              <span>{sessionError}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Your City</label>
              <select value={city} onChange={e => setCity(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none">
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi">Delhi</option>
                <option value="Hyderabad">Hyderabad</option>
                <option value="Chennai">Chennai</option>
                <option value="Pune">Pune</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Dietary Preference</label>
              <select value={diet} onChange={e => setDiet(e.target.value)} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none">
                <option value="veg">Vegetarian (Veg)</option>
                <option value="jain">Jain (Strict)</option>
                <option value="eggetarian">Eggetarian</option>
                <option value="nonveg">Non-Vegetarian</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Allergens (comma separated)</label>
              <input type="text" value={allergens} onChange={e => setAllergens(e.target.value)} placeholder="e.g. peanuts, dairy" className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none" />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">Default Budget (₹)</label>
              <input type="number" value={budget} onChange={e => setBudget(Number(e.target.value))} className="w-full px-4 py-2.5 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none" />
            </div>

            <button type="submit" className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3 rounded-xl transition shadow-lg shadow-primary/30 flex items-center justify-center gap-2 mt-6">
              <span>Start Ordering with Genie</span>
              <ArrowRight size={18} />
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {/* Top Navigation */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-30 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center text-primary">
            <Utensils size={22} />
          </div>
          <div>
            <h2 className="font-bold text-gray-900 leading-tight">Twiggy Genie</h2>
            <div className="flex items-center gap-2 text-xs text-gray-500">
              <span className="flex items-center gap-1"><MapPin size={12} /> {profile.city}</span>
              <span>•</span>
              <span className="uppercase font-medium text-primary">{profile.diet}</span>
            </div>
          </div>
        </div>

        <nav className="hidden md:flex items-center gap-1 bg-gray-100 p-1 rounded-xl">
          <button onClick={() => setActiveTab('chat')} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${activeTab === 'chat' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Genie AI Chat</button>
          <button onClick={() => setActiveTab('restaurants')} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${activeTab === 'restaurants' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Restaurants</button>
          <button onClick={() => setActiveTab('menu')} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${activeTab === 'menu' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Menu & Guardrails</button>
          <button onClick={() => setActiveTab('cart')} className={`px-4 py-2 rounded-lg text-sm font-medium transition flex items-center gap-2 ${activeTab === 'cart' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>
            <ShoppingBag size={16} />
            <span>Cart</span>
            {cart.items.length > 0 && <span className="w-5 h-5 bg-primary text-white text-xs rounded-full flex items-center justify-center">{cart.items.reduce((s, i) => s + i.quantity, 0)}</span>}
          </button>
          <button onClick={() => setActiveTab('tracking')} className={`px-4 py-2 rounded-lg text-sm font-medium transition ${activeTab === 'tracking' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'}`}>Orders</button>
        </nav>

        <button onClick={() => setProfile(null)} className="text-xs text-gray-500 hover:text-gray-900 border border-gray-200 px-3 py-1.5 rounded-lg">Switch Profile</button>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Left/Center Panel (Changes based on active tab) */}
        <div className="lg:col-span-2 flex flex-col bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">

          {/* TAB 1: GENIE AI CHAT */}
          {activeTab === 'chat' && (
            <div className="flex flex-col h-[75vh]">
              <div className="p-4 border-b border-gray-100 bg-orange-50/50 flex items-center justify-between">
                <div className="flex items-center gap-2 text-primary font-semibold text-sm">
                  <Sparkles size={18} />
                  <span>Genie Assistant & MCP Tool Orchestration</span>
                </div>
                <div className="text-xs text-gray-500">English & Hinglish supported</div>
              </div>

              {/* Message List */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {messages.map((m, idx) => (
                  <div key={idx} className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}>
                    <div className={`max-w-[85%] rounded-2xl px-5 py-3.5 text-sm leading-relaxed shadow-sm ${m.role === 'user' ? 'bg-primary text-white rounded-br-none' : 'bg-gray-100 text-gray-900 rounded-bl-none'}`}>
                      <div className="whitespace-pre-wrap">{m.content}</div>
                    </div>
                  </div>
                ))}
                {loadingChat && (
                  <div className="flex items-center gap-2 text-gray-400 text-xs pl-2">
                    <RefreshCw className="animate-spin" size={14} />
                    <span>Genie is thinking and orchestrating MCP tools...</span>
                  </div>
                )}
              </div>

              {/* Chat Input */}
              <form onSubmit={handleSendMessage} className="p-4 border-t border-gray-200 bg-white flex items-center gap-3">
                <input
                  type="text"
                  value={inputMsg}
                  onChange={e => setInputMsg(e.target.value)}
                  placeholder="Ask Genie (e.g. 'Find veg restaurants', 'Show paneer dishes under ₹250')..."
                  className="flex-1 px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-primary focus:outline-none text-sm"
                />
                <button type="submit" disabled={loadingChat} className="bg-primary hover:bg-primary-hover text-white px-5 py-3 rounded-xl transition flex items-center justify-center shadow-md shadow-primary/20">
                  <Send size={18} />
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: RESTAURANT DISCOVERY */}
          {activeTab === 'restaurants' && (
            <div className="p-6 h-[75vh] overflow-y-auto">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Restaurants in {profile.city}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {restaurants.map(r => (
                  <div key={r.id} onClick={() => { setSelectedRestId(r.id); fetchMenu(profile.token, r.id); setActiveTab('menu'); }} className="border border-gray-200 rounded-xl p-5 hover:border-primary cursor-pointer transition shadow-sm hover:shadow-md bg-white flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h4 className="font-bold text-gray-900">{r.name}</h4>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${r.isOpen ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{r.isOpen ? 'Open' : 'Closed'}</span>
                      </div>
                      <p className="text-xs text-gray-500 mb-3">{r.cuisine} • {'₹'.repeat(r.priceBand)}</p>
                      <p className="text-xs text-gray-600 line-clamp-2">{r.description}</p>
                    </div>
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                      <span className="flex items-center gap-1">⭐ {r.rating}</span>
                      <span className="flex items-center gap-1"><Clock size={12} /> {r.estimatedDeliveryMinutes} mins ETA</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: MENU INTERFACE */}
          {activeTab === 'menu' && (
            <div className="p-6 h-[75vh] overflow-y-auto">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-bold text-gray-900">Menu & Dietary Guardrails</h3>
                <span className="text-xs bg-primary/10 text-primary font-medium px-3 py-1 rounded-full">Filtered for {profile.diet} diet</span>
              </div>
              <div className="space-y-3">
                {menuItems.map(item => (
                  <div key={item.id} className="border border-gray-200 rounded-xl p-4 flex items-center justify-between bg-white shadow-sm">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`w-3 h-3 rounded-full ${item.vegType === 'veg' ? 'bg-green-500' : 'bg-orange-500'}`} title={item.vegType}></span>
                        <h4 className="font-bold text-gray-900 text-sm">{item.name}</h4>
                        {item.jainFriendly && <span className="text-[10px] bg-purple-100 text-purple-700 px-2 py-0.5 rounded font-medium">Jain</span>}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">₹{item.price} • Prep: {item.prepMinutes} mins</p>
                      {!item.isSafeForUser && (
                        <p className="text-xs text-red-600 mt-1 font-medium">{item.dietWarning || item.allergenWarning || 'Incompatible with your profile'}</p>
                      )}
                    </div>
                    <button
                      onClick={() => addToCart(item.id)}
                      disabled={!item.isSafeForUser}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold transition ${item.isSafeForUser ? 'bg-primary text-white hover:bg-primary-hover shadow-md shadow-primary/20' : 'bg-gray-100 text-gray-400 cursor-not-allowed'}`}
                    >
                      Add to Cart
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: CART PANEL */}
          {activeTab === 'cart' && (
            <div className="p-6 h-[75vh] flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-gray-900 mb-4">Your Live Cart</h3>
                {cart.items.length === 0 ? (
                  <div className="text-center py-12 text-gray-400 text-sm">Your cart is currently empty.</div>
                ) : (
                  <div className="space-y-3">
                    {cart.items.map(item => (
                      <div key={item.dishId} className="flex items-center justify-between border-b border-gray-100 pb-3">
                        <div>
                          <h4 className="font-semibold text-gray-900 text-sm">{item.name}</h4>
                          <p className="text-xs text-gray-500">₹{item.price} × {item.quantity}</p>
                        </div>
                        <div className="font-bold text-gray-900 text-sm">₹{item.price * item.quantity}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {cart.items.length > 0 && (
                <div className="pt-4 border-t border-gray-200">
                  <div className="flex items-center justify-between text-base font-bold text-gray-900 mb-4">
                    <span>Total Bill</span>
                    <span>₹{cart.totalAmount}</span>
                  </div>
                  <button onClick={previewOrder} className="w-full bg-primary hover:bg-primary-hover text-white py-3 rounded-xl font-semibold transition shadow-lg shadow-primary/30">
                    Preview Order & Confirm
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: ORDER TRACKING */}
          {activeTab === 'tracking' && (
            <div className="p-6 h-[75vh] overflow-y-auto">
              <h3 className="text-lg font-bold text-gray-900 mb-4">Active & Past Orders</h3>
              {orders.length === 0 ? (
                <div className="text-center py-12 text-gray-400 text-sm">No orders placed yet.</div>
              ) : (
                <div className="space-y-4">
                  {orders.map(o => (
                    <div key={o.orderId} className="border border-gray-200 rounded-xl p-5 bg-white shadow-sm">
                      <div className="flex items-center justify-between mb-3">
                        <span className="font-mono text-xs text-gray-500">{o.orderId}</span>
                        <span className="bg-primary/10 text-primary text-xs px-3 py-1 rounded-full font-semibold">{o.status}</span>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1 mb-4">
                        {o.items.map((i, idx) => <div key={idx}>• {i.quantity}x {i.name}</div>)}
                      </div>
                      <div className="pt-3 border-t border-gray-100 flex items-center justify-between font-bold text-sm text-gray-900">
                        <span>Paid</span>
                        <span>₹{o.totalAmount}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right Sidebar: MCP Tool Execution Trace & Profile summary */}
        <div className="flex flex-col gap-6">
          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <div className="flex items-center gap-2 text-gray-900 font-bold text-sm mb-3">
              <Terminal size={18} className="text-primary" />
              <span>MCP Tool Execution Trace</span>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto font-mono text-xs bg-gray-900 text-green-400 p-3 rounded-xl">
              {toolTraces.length === 0 ? (
                <div className="text-gray-500 italic">No tool calls executed yet...</div>
              ) : (
                toolTraces.map((t, idx) => (
                  <div key={idx} className="border-b border-gray-800 pb-2 mb-2">
                    <span className="text-yellow-400">⚡ {t.tool}</span>
                    <div className="text-gray-300 text-[10px] mt-0.5">{JSON.stringify(t.args)}</div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-5">
            <h4 className="font-bold text-gray-900 text-sm mb-3">Security & Guardrails Active</h4>
            <ul className="space-y-2 text-xs text-gray-600">
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-600" /> Diet: <strong className="uppercase">{profile.diet}</strong></li>
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-600" /> Allergens Blocked: <strong>{allergens || 'None'}</strong></li>
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-600" /> SHA-256 Token Session</li>
              <li className="flex items-center gap-2"><ShieldCheck size={16} className="text-green-600" /> Streamable HTTP MCP Transport</li>
            </ul>
          </div>
        </div>

      </main>

      {/* ORDER PREVIEW & CONFIRMATION MODAL */}
      {showPreviewModal && previewData && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Secure Order Preview</h3>
              <button onClick={() => setShowPreviewModal(false)} className="text-gray-400 hover:text-gray-600"><X size={20} /></button>
            </div>

            <div className="space-y-4 mb-6">
              <div className="bg-orange-50 p-4 rounded-xl text-xs space-y-1">
                <div><strong>Restaurant:</strong> {previewData.restaurant}</div>
                <div><strong>Estimated Delivery:</strong> {previewData.estimatedDeliveryMinutes} mins</div>
                <div><strong>Confirmation ID:</strong> <span className="font-mono bg-white px-2 py-0.5 rounded border border-orange-200">{previewData.confirmationId}</span></div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold text-gray-700 uppercase">Items</h4>
                {previewData.items.map((i: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-xs text-gray-600">
                    <span>{i.quantity}x {i.name}</span>
                    <span>₹{i.price * i.quantity}</span>
                  </div>
                ))}
              </div>

              <div className="pt-3 border-t border-gray-100 flex justify-between font-bold text-sm text-gray-900">
                <span>Total Amount</span>
                <span>₹{previewData.totalAmount}</span>
              </div>

              {previewData.requiresHighValueConfirmation && (
                <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-xl flex items-start gap-3">
                  <AlertCircle className="text-yellow-600 flex-shrink-0 mt-0.5" size={18} />
                  <div className="text-xs text-yellow-800">
                    <strong>High Value Order (Above ₹2,000):</strong> Competition rules require explicit user agreement before placing high-value items.
                    <label className="flex items-center gap-2 mt-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={highValueConfirmed} onChange={e => setHighValueConfirmed(e.target.checked)} className="rounded text-primary focus:ring-primary" />
                      <span>I explicitly approve this high-value order</span>
                    </label>
                  </div>
                </div>
              )}
            </div>

            <div className="flex gap-3">
              <button onClick={() => setShowPreviewModal(false)} className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-3 rounded-xl font-semibold text-sm transition">Cancel</button>
              <button onClick={placeOrder} className="flex-1 bg-primary hover:bg-primary-hover text-white py-3 rounded-xl font-semibold text-sm transition shadow-lg shadow-primary/30">Confirm & Place Order</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
