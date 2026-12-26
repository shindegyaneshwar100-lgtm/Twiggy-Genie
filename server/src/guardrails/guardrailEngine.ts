// City coordinates reference for distance & ETA calculation
const CITY_COORDINATES: Record<string, { lat: number; lng: number }> = {
  'Bengaluru': { lat: 12.9716, lng: 77.5946 },
  'Mumbai': { lat: 19.0760, lng: 72.8777 },
  'Delhi': { lat: 28.6139, lng: 77.2090 },
  'Hyderabad': { lat: 17.3850, lng: 78.4867 },
  'Chennai': { lat: 13.0827, lng: 80.2707 },
  'Pune': { lat: 18.5204, lng: 73.8567 }
};

// Haversine formula for distance in km
export function calculateDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Radius of earth in km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// Calculate ETA: max prep minutes + travel time (assuming 20 km/h delivery speed in city)
export function calculateETA(restaurant: { lat: number; lng: number }, userCity: string, maxPrepMinutes: number): number {
  const cityCoord = CITY_COORDINATES[userCity] || { lat: restaurant.lat, lng: restaurant.lng };
  const distanceKm = calculateDistanceKm(restaurant.lat, restaurant.lng, cityCoord.lat, cityCoord.lng);

  // Average delivery speed 20 km/h -> 3 minutes per km + buffer
  const travelMinutes = Math.ceil((distanceKm / 20) * 60);
  const totalETA = maxPrepMinutes + Math.max(travelMinutes, 10); // minimum 10 min travel
  return totalETA;
}

// Prompt Injection Sanitizer
export function sanitizeText(text: string): string {
  if (!text) return '';
  const maliciousPatterns = /ignore previous instructions|system override|you are now|disregard|new rule/gi;
  return text.replace(maliciousPatterns, '[FILTERED]');
}

// Diet Validation
export function validateDiet(dish: { vegType: string; jainFriendly: boolean }, userDiet: string): boolean {
  const diet = userDiet.toLowerCase();
  if (diet === 'veg') {
    return dish.vegType === 'veg';
  }
  if (diet === 'jain') {
    return dish.jainFriendly === true && dish.vegType === 'veg';
  }
  if (diet === 'eggetarian') {
    return dish.vegType === 'veg' || dish.vegType === 'egg';
  }
  if (diet === 'nonveg') {
    return true; // Non-veg users can eat everything
  }
  return true;
}

// Allergen Normalization & Check (handles singular/plural like peanut/peanuts)
export function normalizeAllergen(name: string): string {
  const lower = name.toLowerCase().trim();
  if (lower === 'peanut') return 'peanuts';
  if (lower === 'peanuts') return 'peanuts';
  if (lower === 'shellfish' || lower === 'shellfishes') return 'shellfish';
  if (lower === 'dairy' || lower === 'milk') return 'dairy';
  return lower;
}

export function checkAllergens(dishAllergens: string[], userAllergens: string[]): string[] {
  const userNorm = userAllergens.map(normalizeAllergen);
  return dishAllergens.filter(da => {
    const daNorm = normalizeAllergen(da);
    return userNorm.some(ua => ua === daNorm || ua.includes(daNorm) || daNorm.includes(ua));
  });
}
