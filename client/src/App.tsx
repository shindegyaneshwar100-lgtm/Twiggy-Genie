import React, { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';
import { UserProfile, Message, Restaurant, MenuItem, CartData, Order } from './types';
import { apiService } from './services/api';

import { Header } from './components/layout/Header';
import { AuthScreen } from './components/layout/AuthScreen';
import { ChatPanel } from './components/chat/ChatPanel';
import { TerminalInspector } from './components/chat/TerminalInspector';
import { RestaurantList } from './components/restaurants/RestaurantList';
import { MenuList } from './components/menu/MenuList';
import { CartPanel } from './components/cart/CartPanel';
import { PreviewModal } from './components/cart/PreviewModal';
import { OrderTracking } from './components/orders/OrderTracking';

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
const [isEditingProfile, setIsEditingProfile] = useState(false);
  useEffect(() => {
    const saved = localStorage.getItem('twiggy_profile');
    if (saved) {
      try {
        const parsed: UserProfile = JSON.parse(saved);
        apiService.validateToken(parsed.token)
          .then(data => {
            setProfile({
              token: parsed.token,
              userId: data.userId,
              city: data.city,
              diet: data.diet,
              allergens: data.allergens || [],
              defaultBudget: data.defaultBudget || 1000
            });
          })
          .catch((err: any) => {
            if (err.message && err.message.includes('401')) {
              localStorage.removeItem('twiggy_profile');
              setProfile(null);
              setSessionError('Your session has expired. Please create a new profile.');
            } else {
              setProfile(parsed);
            }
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
  const [cart, setCart] = useState<CartData>({ items: [], totalAmount: 0 });
  const [previewData, setPreviewData] = useState<any>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [highValueConfirmed, setHighValueConfirmed] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);

  useEffect(() => {
    if (profile) {
      localStorage.setItem('twiggy_profile', JSON.stringify(profile));
      loadInitialData(profile.token, profile.city);
    } else {
      localStorage.removeItem('twiggy_profile');
    }
  }, [profile]);

  const loadInitialData = async (token: string, targetCity: string) => {
    try {
      const rests = await apiService.getRestaurants(token, targetCity);
      setRestaurants(rests);
      if (rests.length > 0) {
        setSelectedRestId(rests[0].id);
        const menu = await apiService.getMenu(token, rests[0].id);
        setMenuItems(menu);
      }
      const cartData = await apiService.getCart(token);
      if (cartData && cartData.cart) {
        setCart({ restaurantId: cartData.cart.restaurantId, items: cartData.cart.items || [], totalAmount: cartData.totalAmount || 0 });
      }
      const ords = await apiService.getOrders(token);
      setOrders(ords);
    } catch (err) {
      console.error('Error loading initial data:', err);
    }
  };

  const handleLogin = async (city: string, diet: string, allergens: string[], budget: number) => {
    try {
      const data = await apiService.getToken(diet, allergens, city, budget);
      const newProfile = {
  token: data.token,
  userId: data.userId,
  city: data.city,
  diet: data.diet,
  allergens: data.allergens || allergens,
  defaultBudget: data.defaultBudget || budget
};
      setProfile(newProfile);
      loadInitialData(data.token, city);
    } catch (err: any) {
      alert(err.message || 'Authentication failed');
    }
 };
const handleUpdateProfile = async (city: string, diet: string, allergens: string[], budget: number) => {
  if (!profile) return;

  try {
    const data = await apiService.updateProfile(profile.token, city, diet, allergens, budget);

    const updatedProfile = {
      ...profile,
      city: data.city,
      diet: data.diet,
      allergens: data.allergens,
      defaultBudget: data.defaultBudget
    };

    setProfile(updatedProfile);
    await loadInitialData(profile.token, data.city);
    setIsEditingProfile(false);

    alert('Profile updated successfully!');
  } catch (err: any) {
    alert(err.message || 'Profile update failed');
  }
};
  const handleSelectRestaurant = async (restId: string) => {
    setSelectedRestId(restId);
    if (profile) {
      try {
        const menu = await apiService.getMenu(profile.token, restId);
        setMenuItems(menu);
      } catch (err) {
        console.error('Error fetching menu for restaurant:', err);
      }
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim() || !profile) return;

    const userText = inputMsg;
    setInputMsg('');
    setMessages(prev => [...prev, { role: 'user', content: userText }]);
    setLoadingChat(true);

    try {
      const data = await apiService.sendChatMessage(profile.token, userText);
      setMessages(prev => [...prev, { role: 'assistant', content: data.reply, toolTrace: data.toolTrace }]);
      if (data.toolTrace) {
        setToolTraces(prev => [...data.toolTrace, ...prev].slice(0, 10));
      }
      const cartData = await apiService.getCart(profile.token);
      if (cartData && cartData.cart) {
        setCart({ restaurantId: cartData.cart.restaurantId, items: cartData.cart.items || [], totalAmount: cartData.totalAmount || 0 });
      }
      const ords = await apiService.getOrders(profile.token);
      setOrders(ords);
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${err.message || 'Failed to get response.'}` }]);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleQuickPrompt = async (prompt: string) => {
    setInputMsg(prompt);
  };

  const handleAddToCart = async (dishId: string) => {
    if (!profile || !selectedRestId) return;
    try {
      await apiService.addToCart(profile.token, selectedRestId, dishId, 1);
      const cartData = await apiService.getCart(profile.token);
      if (cartData && cartData.cart) {
        setCart({ restaurantId: cartData.cart.restaurantId, items: cartData.cart.items || [], totalAmount: cartData.totalAmount || 0 });
      }
      alert('Item added to cart successfully!');
    } catch (err: any) {
      alert(err.message || 'Guardrail restriction: Could not add item.');
    }
  };

  const handleUpdateQuantity = async (dishId: string, quantity: number) => {
    if (!profile) return;
    try {
      if (quantity <= 0) {
        await apiService.removeCartItem(profile.token, dishId);
      } else {
        await apiService.updateCartItem(profile.token, dishId, quantity);
      }
      const cartData = await apiService.getCart(profile.token);
      if (cartData && cartData.cart) {
        setCart({ restaurantId: cartData.cart.restaurantId, items: cartData.cart.items || [], totalAmount: cartData.totalAmount || 0 });
      } else {
        setCart({ items: [], totalAmount: 0 });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to update quantity');
    }
  };

  const handleRemoveItem = async (dishId: string) => {
    if (!profile) return;
    try {
      await apiService.removeCartItem(profile.token, dishId);
      const cartData = await apiService.getCart(profile.token);
      if (cartData && cartData.cart) {
        setCart({ restaurantId: cartData.cart.restaurantId, items: cartData.cart.items || [], totalAmount: cartData.totalAmount || 0 });
      } else {
        setCart({ items: [], totalAmount: 0 });
      }
    } catch (err: any) {
      alert(err.message || 'Failed to remove item');
    }
  };

  const handleClearCart = async () => {
    if (!profile) return;
    try {
      await apiService.clearCart(profile.token);
      setCart({ items: [], totalAmount: 0 });
    } catch (err: any) {
      alert(err.message || 'Failed to clear cart');
    }
  };

  const handlePreviewOrder = async () => {
    if (!profile) return;
    try {
      const data = await apiService.previewOrder(profile.token);
      setPreviewData(data);
      setShowPreviewModal(true);
    } catch (err: any) {
      alert(err.message || 'Could not preview order.');
    }
  };

  const handlePlaceOrder = async () => {
    if (!profile || !previewData) return;
    try {
      await apiService.placeOrder(profile.token, previewData.confirmationId, highValueConfirmed);
      alert('Order placed successfully!');
      setShowPreviewModal(false);
      setPreviewData(null);
      setHighValueConfirmed(false);
      const cartData = await apiService.getCart(profile.token);
      setCart({ items: [], totalAmount: 0 });
      const ords = await apiService.getOrders(profile.token);
      setOrders(ords);
      setActiveTab('tracking');
    } catch (err: any) {
      alert(err.message || 'Order placement failed.');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    if (!profile) return;
    try {
      await apiService.cancelOrder(profile.token, orderId);
      const ords = await apiService.getOrders(profile.token);
      setOrders(ords);
      alert('Order cancelled successfully.');
    } catch (err: any) {
      alert(err.message || 'Failed to cancel order.');
    }
  };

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
if (!profile || isEditingProfile) {
  return (
    <AuthScreen
      onLogin={handleLogin}
      onUpdateProfile={handleUpdateProfile}
      sessionError={sessionError}
      profile={isEditingProfile ? profile : null}
      isEditing={isEditingProfile}
    />
  );
}

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header
        profile={profile}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        cart={cart}
         onSwitchProfile={() => setIsEditingProfile(true)}      />

      <main className="flex-1 max-w-7xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content Panel */}
        <div className="lg:col-span-2 flex flex-col bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          {activeTab === 'chat' && (
            <ChatPanel
              messages={messages}
              loadingChat={loadingChat}
              inputMsg={inputMsg}
              setInputMsg={setInputMsg}
              onSendMessage={handleSendMessage}
              onQuickPrompt={handleQuickPrompt}
            />
          )}

          {activeTab === 'restaurants' && (
            <RestaurantList
              restaurants={restaurants}
              selectedRestId={selectedRestId}
              onSelectRestaurant={handleSelectRestaurant}
            />
          )}

          {activeTab === 'menu' && (
            <MenuList
              restaurants={restaurants}
              selectedRestId={selectedRestId}
              onSelectRestaurant={handleSelectRestaurant}
              menuItems={menuItems}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              onAddToCart={handleAddToCart}
            />
          )}

          {activeTab === 'cart' && (
            <CartPanel
              cart={cart}
              onUpdateQuantity={handleUpdateQuantity}
              onRemoveItem={handleRemoveItem}
              onClearCart={handleClearCart}
              onPreviewOrder={handlePreviewOrder}
            />
          )}

          {activeTab === 'tracking' && (
            <OrderTracking
              orders={orders}
              onCancelOrder={handleCancelOrder}
            />
          )}
        </div>

        {/* Right Sidebar (Terminal / Inspector) */}
        <div className="lg:col-span-1">
          <TerminalInspector toolTraces={toolTraces} />
        </div>
      </main>

      <PreviewModal
        show={showPreviewModal}
        previewData={previewData}
        highValueConfirmed={highValueConfirmed}
        setHighValueConfirmed={setHighValueConfirmed}
        onClose={() => setShowPreviewModal(false)}
        onPlaceOrder={handlePlaceOrder}
      />
    </div>
  );
}
