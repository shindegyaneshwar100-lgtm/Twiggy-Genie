import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { Restaurant } from '../models/Restaurant.js';
import { MenuItem } from '../models/MenuItem.js';

dotenv.config();

const POSSIBLE_DATASET_DIRS = [
  path.resolve('C:/Users/Gyaneshwar Shinde/Downloads/twiggy dataset/twiggy_genie_v1'),
  path.resolve('../../Downloads/twiggy dataset/twiggy_genie_v1'),
  path.resolve('./dataset/twiggy_genie_v1'),
  path.resolve('../dataset/twiggy_genie_v1')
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

    const restaurantsRaw = JSON.parse(fs.readFileSync(restaurantsPath, 'utf-8'));
    const dishesRaw = JSON.parse(fs.readFileSync(dishesPath, 'utf-8'));

    await Restaurant.deleteMany({});
    await MenuItem.deleteMany({});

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
    console.log(`Auto-seeded ${restaurantsFormatted.length} restaurants and ${dishesFormatted.length} dishes successfully.`);
    return true;
  } catch (error) {
    console.error('Error auto-seeding database:', error);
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
