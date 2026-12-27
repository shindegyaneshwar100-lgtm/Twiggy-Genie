export const apiService = {
  async getToken(diet: string, allergens: string[], city: string, budget: number) {
    const res = await fetch('/api/eval/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diet, allergens, city, budget })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Authentication failed');
    return data;
  },

  async validateToken(token: string) {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Session invalid');
    return data;
  },
async updateProfile(token: string, city: string, diet: string, allergens: string[], budget: number) {
  const res = await fetch('/api/auth/profile', {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ city, diet, allergens, budget })
  });

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Profile update failed');
  return data;
},
  async sendChatMessage(token: string, message: string) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Chat error');
    return data;
  },

  async getRestaurants(token: string, city: string) {
    const res = await fetch(`/api/restaurants?city=${city}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch restaurants');
    return data.restaurants;
  },

  async getMenu(token: string, restaurantId: string) {
    const res = await fetch(`/api/menu?restaurantId=${restaurantId}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch menu');
    return data.menu;
  },

  async getCart(token: string) {
    const res = await fetch('/api/cart', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch cart');
    return data;
  },

  async addToCart(token: string, restaurantId: string, dishId: string, quantity = 1) {
    const res = await fetch('/api/cart/items', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({
        restaurantId,
        items: [{ dishId, quantity }]
      })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Guardrail restriction: Could not add item');
    return data;
  },

  async updateCartItem(token: string, dishId: string, quantity: number) {
    const res = await fetch(`/api/cart/items/${dishId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ quantity })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update item');
    return data;
  },

  async removeCartItem(token: string, dishId: string) {
    const res = await fetch(`/api/cart/items/${dishId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to remove item');
    return data;
  },

  async clearCart(token: string) {
    const res = await fetch('/api/cart', {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to clear cart');
    return data;
  },

  async previewOrder(token: string) {
    const res = await fetch('/api/orders/preview', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Could not preview order');
    return data;
  },

  async placeOrder(token: string, confirmationId: string, highValueConfirmed: boolean) {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`
      },
      body: JSON.stringify({ confirmationId, highValueConfirmed })
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Order placement failed');
    return data;
  },

  async getOrders(token: string) {
    const res = await fetch('/api/orders', {
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to fetch orders');
    return data.orders || [];
  },

  async cancelOrder(token: string, orderId: string) {
    const res = await fetch(`/api/orders/${orderId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to cancel order');
    return data;
  }
};
