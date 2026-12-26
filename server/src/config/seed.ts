import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';

dotenv.config();

const POSSIBLE_DATASET_DIRS = [
  path.resolve('./dataset/twiggy_genie_v1'),
  path.resolve('./server/dataset/twiggy_genie_v1'),
  path.resolve('C:/Users/Gyaneshwar Shinde/Downloads/twiggy dataset/twiggy_genie_v1'),
  path.resolve('../../Downloads/twiggy dataset/twiggy_genie_v1')
];

function getDatasetDir(): string {
  for (const dir of POSSIBLE_DATASET_DIRS) {
    if (fs.existsSync(path.join(dir, 'restaurants.json'))) {
      return dir;
    }
  }
  return POSSIBLE_DATASET_DIRS[0];
}

export const seedDatabaseData = async () => {
  try {
    const datasetDir = getDatasetDir();
    const restaurantsPath = path.join(datasetDir, 'restaurants.json');
    const dishesPath = path.join(datasetDir, 'dishes.json');

    if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
      console.error('Dataset files not found at resolved directory:', datasetDir);
      return false;
    }

    const restaurantsCount = await Restaurant.countDocuments();
    const dishesCount = await MenuItem.countDocuments();

    if (restaurantsCount > 0 || dishesCount > 0) {
      console.error(`Refusing to seed: Database already contains data (${restaurantsCount} restaurants, ${dishesCount} dishes). Seeding aborted to prevent data overwrite.`);
      return false;
    }

    const restaurantsRaw = JSON.parse(fs.readFileSync(restaurantsPath, 'utf-8'));
    const dishesRaw = JSON.parse(fs.readFileSync(dishesPath, 'utf-8'));

    const restaurantsFormatted = restaurantsRaw.map((r: any) => ({
      id: r.id,
      name: r.name,
      city: r.city,
      cuisine: r.cuisine,
      description: r.description,
      lat: r.lat,
      lng: r.lng,
      rating: r.rating,
      open_hours: r.open_hours,
      isOpen: r.is_open,
      priceBand: r.price_band
    }));

    await Restaurant.insertMany(restaurantsFormatted);

    const dishesFormatted = dishesRaw.map((d: any) => ({
      id: d.id,
      restaurantId: d.restaurant_id,
      name: d.name,
      vegType: d.veg_type,
      jainFriendly: d.jain_friendly,
      spiceLevel: d.spice_level,
      allergens: d.allergens || [],
      price: d.price,
      prepMinutes: d.prep_minutes,
      rating: d.rating
    }));

    await MenuItem.insertMany(dishesFormatted);

    const finalRestCount = await Restaurant.countDocuments();
    const finalDishCount = await MenuItem.countDocuments();

    console.log(`Explicit production seeding completed successfully. Restaurants: ${finalRestCount}, Dishes: ${finalDishCount}`);
    if (finalRestCount !== 120 || finalDishCount !== 3000) {
      console.warn(`Warning: Expected 120 restaurants and 3000 dishes, but found ${finalRestCount} restaurants and ${finalDishCount} dishes.`);
    }
    return true;
  } catch (error) {
    console.error('Error during explicit production seeding:', error);
    return false;
  }
};

// If run directly as script
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  import('./db.js').then(async ({ connectDB }) => {
    await connectDB();
    await seedDatabaseData();
    process.exit(0);
  });
}
