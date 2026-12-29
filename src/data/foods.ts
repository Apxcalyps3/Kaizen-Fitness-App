export type FoodCategory =
  | 'Protein'
  | 'Dairy & Eggs'
  | 'Carbs'
  | 'Fats & Nuts'
  | 'Fruits'
  | 'Vegetables'
  | 'Snacks & Drinks';

export interface MacroValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodItem {
  id: string;
  name: string;
  category: FoodCategory;
  per100g: MacroValues;
  servingLabel: string;
  servingGrams: number;
  brand?: string;
  isOnline?: boolean;
}

// Tuple: [name, category, kcal, protein, carbs, fat, servingLabel, servingGrams]
type FoodTuple = [string, FoodCategory, number, number, number, number, string, number];

const RAW_FOODS: FoodTuple[] = [
  // Protein (32)
  ['Chicken Breast (Cooked)', 'Protein', 165, 31, 0, 3.6, '1 breast', 150],
  ['Chicken Thigh (Cooked, Skinless)', 'Protein', 179, 24.8, 0, 8.2, '1 thigh', 110],
  ['Chicken Breast (Raw)', 'Protein', 120, 22.5, 0, 2.6, '1 fillet', 170],
  ['Chicken Drumstick (Cooked)', 'Protein', 216, 28, 0, 11, '1 drumstick', 95],
  ['Ground Chicken (Cooked, Lean)', 'Protein', 193, 27, 0, 9.2, '1 serving', 100],
  ['Turkey Breast (Cooked)', 'Protein', 135, 30, 0, 1, '1 serving', 120],
  ['Ground Turkey 93/7 (Cooked)', 'Protein', 214, 27.1, 0, 11.4, '1 patty', 113],
  ['Deli Turkey Breast', 'Protein', 104, 17, 4, 2, '2 slices', 56],
  ['Ground Beef 90/10 (Cooked)', 'Protein', 217, 26.1, 0, 11.7, '1 patty', 113],
  ['Ground Beef 80/20 (Cooked)', 'Protein', 254, 26, 0, 16.5, '1 patty', 113],
  ['Ground Beef 95/5 (Cooked)', 'Protein', 171, 29, 0, 5.5, '1 patty', 113],
  ['Sirloin Steak (Cooked)', 'Protein', 206, 29, 0, 9.4, '1 steak', 170],
  ['Ribeye Steak (Cooked)', 'Protein', 291, 24, 0, 21, '1 steak', 170],
  ['Beef Jerky', 'Protein', 410, 33, 11, 26, '1 oz', 28],
  ['Pork Tenderloin (Cooked)', 'Protein', 143, 26, 0, 3.5, '1 serving', 120],
  ['Pork Chop (Cooked, Lean)', 'Protein', 196, 29, 0, 8.2, '1 chop', 130],
  ['Bacon (Cooked)', 'Protein', 541, 37, 1.4, 42, '2 slices', 16],
  ['Ham (Sliced, Lean)', 'Protein', 145, 21, 1.5, 6, '2 slices', 56],
  ['Salmon (Cooked, Atlantic)', 'Protein', 206, 22, 0, 12.4, '1 fillet', 150],
  ['Tuna (Canned in Water)', 'Protein', 116, 25.5, 0, 0.8, '1 can drained', 142],
  ['Tuna Steak (Cooked)', 'Protein', 132, 29, 0, 0.6, '1 fillet', 140],
  ['Tilapia (Cooked)', 'Protein', 128, 26, 0, 2.7, '1 fillet', 115],
  ['Cod (Cooked)', 'Protein', 105, 23, 0, 0.9, '1 fillet', 140],
  ['Shrimp (Cooked)', 'Protein', 99, 24, 0.2, 0.3, '1 serving', 100],
  ['Sardines (Canned in Oil)', 'Protein', 208, 24.6, 0, 11.5, '1 can drained', 92],
  ['Mackerel (Cooked)', 'Protein', 262, 23.8, 0, 17.8, '1 fillet', 110],
  ['Tofu (Firm)', 'Protein', 144, 15.8, 2.8, 8.7, '1/2 block', 150],
  ['Tempeh', 'Protein', 192, 20.3, 7.6, 10.8, '1 serving', 100],
  ['Edamame (Shelled, Cooked)', 'Protein', 121, 12, 8.9, 5.2, '1 cup', 155],
  ['Seitan', 'Protein', 370, 75, 14, 1.9, '1 serving', 85],
  ['Whey Protein Powder', 'Protein', 400, 80, 10, 5, '1 scoop', 30],
  ['Whey Isolate Powder', 'Protein', 367, 86.7, 3.3, 1.7, '1 scoop', 30],
  ['Casein Protein Powder', 'Protein', 364, 73, 12, 3, '1 scoop', 33],
  ['Plant Protein Powder', 'Protein', 375, 70, 12, 5, '1 scoop', 32],

  // Dairy & Eggs (22)
  ['Whole Egg', 'Dairy & Eggs', 143, 12.6, 0.7, 9.5, '1 large egg', 50],
  ['Egg (Hard-Boiled)', 'Dairy & Eggs', 155, 12.6, 1.1, 10.6, '1 large egg', 50],
  ['Egg White (Liquid)', 'Dairy & Eggs', 52, 10.9, 0.7, 0.2, '1 large white', 33],
  ['Greek Yogurt (Plain, Nonfat)', 'Dairy & Eggs', 59, 10.2, 3.6, 0.4, '1 cup', 170],
  ['Greek Yogurt (Plain, 2%)', 'Dairy & Eggs', 73, 9.9, 3.9, 1.9, '1 cup', 170],
  ['Greek Yogurt (Whole Milk)', 'Dairy & Eggs', 97, 9, 4, 5, '1 cup', 170],
  ['Skyr (Icelandic Yogurt)', 'Dairy & Eggs', 63, 11, 4, 0.2, '1 cup', 170],
  ['Regular Yogurt (Plain)', 'Dairy & Eggs', 61, 3.5, 4.7, 3.3, '1 cup', 170],
  ['Cottage Cheese (Low-Fat 2%)', 'Dairy & Eggs', 81, 10.5, 4.3, 2.3, '1/2 cup', 113],
  ['Cottage Cheese (Whole Milk)', 'Dairy & Eggs', 98, 11.1, 3.4, 4.3, '1/2 cup', 113],
  ['Milk (Whole)', 'Dairy & Eggs', 61, 3.2, 4.8, 3.3, '1 cup', 244],
  ['Milk (2% Reduced Fat)', 'Dairy & Eggs', 50, 3.3, 4.8, 2, '1 cup', 244],
  ['Milk (Skim / Nonfat)', 'Dairy & Eggs', 34, 3.4, 5, 0.1, '1 cup', 245],
  ['Almond Milk (Unsweetened)', 'Dairy & Eggs', 15, 0.6, 0.3, 1.2, '1 cup', 240],
  ['Soy Milk (Unsweetened)', 'Dairy & Eggs', 33, 2.9, 1.2, 1.8, '1 cup', 243],
  ['Oat Milk', 'Dairy & Eggs', 48, 1, 7.6, 1.5, '1 cup', 240],
  ['Cheddar Cheese', 'Dairy & Eggs', 403, 25, 1.3, 33, '1 slice', 28],
  ['Mozzarella (Part-Skim)', 'Dairy & Eggs', 254, 24.3, 2.8, 15.9, '1 oz', 28],
  ['Parmesan Cheese (Grated)', 'Dairy & Eggs', 431, 38, 4.1, 29, '1 tbsp', 5],
  ['Feta Cheese', 'Dairy & Eggs', 264, 14.2, 4.1, 21.3, '1 oz', 28],
  ['Cream Cheese', 'Dairy & Eggs', 342, 6, 4.1, 34, '1 tbsp', 14],
  ['Butter', 'Dairy & Eggs', 717, 0.9, 0.1, 81, '1 tbsp', 14],

  // Carbs (30)
  ['White Rice (Cooked)', 'Carbs', 130, 2.7, 28.2, 0.3, '1 cup cooked', 158],
  ['Brown Rice (Cooked)', 'Carbs', 112, 2.6, 23.5, 0.9, '1 cup cooked', 195],
  ['Jasmine Rice (Cooked)', 'Carbs', 129, 2.4, 28.7, 0.2, '1 cup cooked', 158],
  ['Basmati Rice (Cooked)', 'Carbs', 121, 3.5, 25.2, 0.4, '1 cup cooked', 163],
  ['White Rice (Uncooked)', 'Carbs', 365, 7.1, 80, 0.7, '1/4 cup dry', 46],
  ['Rolled Oats (Dry)', 'Carbs', 389, 16.9, 66.3, 6.9, '1/2 cup dry', 40],
  ['Oatmeal (Cooked)', 'Carbs', 71, 2.5, 12, 1.5, '1 cup cooked', 234],
  ['Quinoa (Cooked)', 'Carbs', 120, 4.4, 21.3, 1.9, '1 cup cooked', 185],
  ['Pasta (Cooked)', 'Carbs', 131, 5, 25, 1.1, '1 cup cooked', 140],
  ['Whole Wheat Pasta (Cooked)', 'Carbs', 124, 5.3, 26.5, 0.5, '1 cup cooked', 140],
  ['White Bread', 'Carbs', 265, 9, 49, 3.2, '1 slice', 28],
  ['Whole Wheat Bread', 'Carbs', 247, 13, 41, 3.4, '1 slice', 28],
  ['Sourdough Bread', 'Carbs', 289, 11.6, 56, 1.8, '1 slice', 45],
  ['Bagel (Plain)', 'Carbs', 257, 10, 50.5, 1.7, '1 bagel', 98],
  ['Flour Tortilla', 'Carbs', 304, 8, 50, 7.5, '1 large tortilla', 64],
  ['Corn Tortilla', 'Carbs', 218, 5.7, 44.6, 2.9, '1 tortilla', 26],
  ['English Muffin', 'Carbs', 227, 8.8, 44.2, 1.6, '1 muffin', 57],
  ['Sweet Potato (Baked)', 'Carbs', 90, 2, 20.7, 0.2, '1 medium', 130],
  ['White Potato (Baked)', 'Carbs', 93, 2.5, 21.2, 0.1, '1 medium', 173],
  ['Mashed Potatoes', 'Carbs', 113, 2, 16.8, 4.2, '1 cup', 210],
  ['Black Beans (Cooked)', 'Carbs', 132, 8.9, 23.7, 0.5, '1/2 cup', 86],
  ['Chickpeas (Cooked)', 'Carbs', 164, 8.9, 27.4, 2.6, '1/2 cup', 82],
  ['Lentils (Cooked)', 'Carbs', 116, 9, 20.1, 0.4, '1/2 cup', 99],
  ['Kidney Beans (Cooked)', 'Carbs', 127, 8.7, 22.8, 0.5, '1/2 cup', 89],
  ['Green Peas (Cooked)', 'Carbs', 84, 5.4, 15.6, 0.2, '1/2 cup', 80],
  ['Sweet Corn (Cooked)', 'Carbs', 96, 3.4, 21, 1.5, '1/2 cup', 82],
  ['Couscous (Cooked)', 'Carbs', 112, 3.8, 23.2, 0.2, '1 cup cooked', 157],
  ['Granola', 'Carbs', 471, 10, 64, 20, '1/2 cup', 55],
  ['Rice Cakes (Plain)', 'Carbs', 387, 8.2, 81.5, 2.8, '2 cakes', 18],
  ['Honey', 'Carbs', 304, 0.3, 82.4, 0, '1 tbsp', 21],

  // Fats & Nuts (18)
  ['Olive Oil (Extra Virgin)', 'Fats & Nuts', 884, 0, 0, 100, '1 tbsp', 14],
  ['Coconut Oil', 'Fats & Nuts', 862, 0, 0, 100, '1 tbsp', 14],
  ['Avocado Oil', 'Fats & Nuts', 884, 0, 0, 100, '1 tbsp', 14],
  ['Avocado', 'Fats & Nuts', 160, 2, 8.5, 14.7, '1/2 medium', 75],
  ['Peanut Butter', 'Fats & Nuts', 588, 25, 20, 50, '1 tbsp', 16],
  ['Almond Butter', 'Fats & Nuts', 614, 21, 19, 55.5, '1 tbsp', 16],
  ['Almonds', 'Fats & Nuts', 579, 21.2, 21.6, 49.9, '1 oz (23 nuts)', 28],
  ['Walnuts', 'Fats & Nuts', 654, 15.2, 13.7, 65.2, '1 oz', 28],
  ['Cashews', 'Fats & Nuts', 553, 18.2, 30.2, 43.9, '1 oz', 28],
  ['Peanuts (Roasted)', 'Fats & Nuts', 587, 24.4, 21.3, 49.7, '1 oz', 28],
  ['Pistachios', 'Fats & Nuts', 562, 20.2, 27.2, 45.3, '1 oz', 28],
  ['Chia Seeds', 'Fats & Nuts', 486, 16.5, 42.1, 30.7, '1 tbsp', 12],
  ['Flax Seeds', 'Fats & Nuts', 534, 18.3, 28.9, 42.2, '1 tbsp', 10],
  ['Pumpkin Seeds', 'Fats & Nuts', 559, 30.2, 10.7, 49, '1 oz', 28],
  ['Sunflower Seeds', 'Fats & Nuts', 584, 20.8, 20, 51.5, '1 oz', 28],
  ['Hummus', 'Fats & Nuts', 166, 7.9, 14.3, 9.6, '2 tbsp', 30],
  ['Mayonnaise', 'Fats & Nuts', 680, 1, 0.6, 75, '1 tbsp', 14],
  ['Dark Chocolate (70%)', 'Fats & Nuts', 598, 7.8, 45.9, 42.6, '1 square', 10],

  // Fruits (18)
  ['Banana', 'Fruits', 89, 1.1, 22.8, 0.3, '1 medium banana', 118],
  ['Apple', 'Fruits', 52, 0.3, 13.8, 0.2, '1 medium apple', 182],
  ['Orange', 'Fruits', 47, 0.9, 11.8, 0.1, '1 medium orange', 131],
  ['Blueberries', 'Fruits', 57, 0.7, 14.5, 0.3, '1 cup', 148],
  ['Strawberries', 'Fruits', 32, 0.7, 7.7, 0.3, '1 cup', 152],
  ['Raspberries', 'Fruits', 52, 1.2, 11.9, 0.7, '1 cup', 123],
  ['Blackberries', 'Fruits', 43, 1.4, 9.6, 0.5, '1 cup', 144],
  ['Mango', 'Fruits', 60, 0.8, 15, 0.4, '1 cup diced', 165],
  ['Pineapple', 'Fruits', 50, 0.5, 13.1, 0.1, '1 cup chunks', 165],
  ['Watermelon', 'Fruits', 30, 0.6, 7.6, 0.2, '1 cup diced', 152],
  ['Grapes', 'Fruits', 69, 0.7, 18.1, 0.2, '1 cup', 151],
  ['Pear', 'Fruits', 57, 0.4, 15.2, 0.1, '1 medium pear', 178],
  ['Peach', 'Fruits', 39, 0.9, 9.5, 0.3, '1 medium peach', 150],
  ['Kiwi', 'Fruits', 61, 1.1, 14.7, 0.5, '1 kiwi', 75],
  ['Dates (Medjool)', 'Fruits', 277, 1.8, 75, 0.2, '2 dates', 48],
  ['Raisins', 'Fruits', 299, 3.1, 79.2, 0.5, '1/4 cup', 40],
  ['Grapefruit', 'Fruits', 42, 0.8, 10.7, 0.1, '1/2 fruit', 123],
  ['Papaya', 'Fruits', 43, 0.5, 10.8, 0.3, '1 cup cubed', 145],

  // Vegetables (22)
  ['Broccoli (Steamed)', 'Vegetables', 35, 2.4, 7.2, 0.4, '1 cup', 156],
  ['Spinach (Raw)', 'Vegetables', 23, 2.9, 3.6, 0.4, '2 cups', 60],
  ['Kale (Raw)', 'Vegetables', 35, 2.9, 4.4, 1.5, '1 cup', 67],
  ['Asparagus (Cooked)', 'Vegetables', 22, 2.4, 4.1, 0.2, '1 cup', 180],
  ['Green Beans (Cooked)', 'Vegetables', 35, 1.9, 7.9, 0.3, '1 cup', 125],
  ['Cauliflower (Cooked)', 'Vegetables', 23, 1.8, 4.1, 0.5, '1 cup', 124],
  ['Bell Pepper (Red)', 'Vegetables', 31, 1, 6, 0.3, '1 medium', 119],
  ['Carrots (Raw)', 'Vegetables', 41, 0.9, 9.6, 0.2, '1 medium carrot', 61],
  ['Cucumber', 'Vegetables', 15, 0.7, 3.6, 0.1, '1 cup sliced', 104],
  ['Tomato', 'Vegetables', 18, 0.9, 3.9, 0.2, '1 medium tomato', 123],
  ['Cherry Tomatoes', 'Vegetables', 18, 0.9, 3.9, 0.2, '1 cup', 149],
  ['Onion', 'Vegetables', 40, 1.1, 9.3, 0.1, '1 medium onion', 110],
  ['Mushrooms (Raw)', 'Vegetables', 22, 3.1, 3.3, 0.3, '1 cup sliced', 70],
  ['Zucchini (Cooked)', 'Vegetables', 15, 1.1, 2.7, 0.4, '1 cup', 180],
  ['Eggplant (Cooked)', 'Vegetables', 35, 0.8, 8.7, 0.2, '1 cup', 99],
  ['Brussels Sprouts (Cooked)', 'Vegetables', 36, 2.6, 7.1, 0.5, '1 cup', 156],
  ['Bok Choy (Cooked)', 'Vegetables', 12, 1.6, 1.8, 0.2, '1 cup', 170],
  ['Cabbage (Shredded)', 'Vegetables', 25, 1.3, 5.8, 0.1, '1 cup', 89],
  ['Romaine Lettuce', 'Vegetables', 17, 1.2, 3.3, 0.3, '2 cups', 94],
  ['Celery', 'Vegetables', 14, 0.7, 3, 0.2, '2 stalks', 80],
  ['Garlic', 'Vegetables', 149, 6.4, 33.1, 0.5, '1 clove', 3],
  ['Mixed Salad Greens', 'Vegetables', 20, 1.8, 3.5, 0.3, '2 cups', 85],

  // Snacks & Drinks (16)
  ['Protein Bar', 'Snacks & Drinks', 333, 33.3, 38.3, 10, '1 bar', 60],
  ['Granola Bar', 'Snacks & Drinks', 450, 7.5, 70, 15, '1 bar', 40],
  ['Popcorn (Air-Popped)', 'Snacks & Drinks', 387, 12.9, 77.8, 4.5, '3 cups', 24],
  ['Tortilla Chips', 'Snacks & Drinks', 489, 6.8, 65.5, 22.9, '1 oz', 28],
  ['Pretzels', 'Snacks & Drinks', 384, 10, 80, 2.8, '1 oz', 28],
  ['Trail Mix', 'Snacks & Drinks', 462, 13.8, 44.9, 29.4, '1/4 cup', 38],
  ['String Cheese', 'Snacks & Drinks', 286, 25, 0, 21.4, '1 stick', 28],
  ['Instant Ramen (Cooked)', 'Snacks & Drinks', 110, 2.7, 15.8, 4, '1 pack cooked', 350],
  ['French Fries (Baked)', 'Snacks & Drinks', 164, 2.5, 27, 5.1, '1 serving', 117],
  ['Pizza (Cheese Slice)', 'Snacks & Drinks', 266, 11.4, 33.3, 9.7, '1 slice', 107],
  ['Black Coffee', 'Snacks & Drinks', 1, 0.1, 0, 0, '1 cup', 240],
  ['Green Tea (Unsweetened)', 'Snacks & Drinks', 1, 0, 0, 0, '1 cup', 240],
  ['Orange Juice', 'Snacks & Drinks', 45, 0.7, 10.4, 0.2, '1 cup', 248],
  ['Coconut Water', 'Snacks & Drinks', 19, 0.7, 3.7, 0.2, '1 cup', 240],
  ['Sports Drink', 'Snacks & Drinks', 24, 0, 6.2, 0, '1 bottle', 355],
  ['Protein Shake (RTD)', 'Snacks & Drinks', 49, 9.2, 1.5, 0.9, '1 bottle', 325],

  // Filipino dishes & staples (34) — categorized by primary macro/food group
  ['Chicken Adobo', 'Protein', 165, 19.5, 3.8, 7.9, '1 cup', 200],
  ['Pork Adobo', 'Protein', 268, 17.2, 3.5, 20.5, '1 cup', 200],
  ['Sinigang na Baboy', 'Protein', 112, 9.8, 4.2, 6.2, '1 bowl', 300],
  ['Sinigang na Hipon', 'Protein', 68, 9.5, 4.8, 1.1, '1 bowl', 300],
  ['Chicken Tinola', 'Protein', 82, 10.6, 3.2, 2.9, '1 bowl', 300],
  ['Chicken Inasal (Pecho)', 'Protein', 178, 26.8, 2.4, 6.8, '1 piece', 180],
  ['Grilled Bangus (Inihaw)', 'Protein', 192, 21.5, 1.5, 11.2, '1 half fish', 180],
  ['Daing na Bangus', 'Protein', 245, 20.8, 2.8, 16.9, '1 fillet', 150],
  ['Beef Tapa (Tapsilog Meat)', 'Protein', 238, 28.4, 6.2, 10.8, '1 serving', 120],
  ['Tapsilog (Complete Plate)', 'Protein', 186, 11.4, 17.5, 7.8, '1 plate', 350],
  ['Bangusilog (Complete Plate)', 'Protein', 179, 9.8, 18.2, 7.4, '1 plate', 350],
  ['Tosilog (Complete Plate)', 'Protein', 214, 9.2, 21.8, 9.8, '1 plate', 350],
  ['Longsilog (Complete Plate)', 'Protein', 228, 9.1, 19.6, 12.6, '1 plate', 350],
  ['Bistek Tagalog', 'Protein', 184, 21.2, 5.4, 8.6, '1 serving', 180],
  ['Kare-Kare', 'Protein', 162, 10.4, 8.6, 9.8, '1 bowl', 260],
  ['Pork Sisig', 'Protein', 296, 17.8, 3.2, 23.6, '1 serving', 150],
  ['Chicken Sisig', 'Protein', 198, 21.4, 4.1, 10.6, '1 serving', 150],
  ['Bulalo', 'Protein', 132, 12.6, 2.8, 7.8, '1 bowl', 320],
  ['Nilagang Baka', 'Protein', 98, 11.2, 4.4, 3.9, '1 bowl', 320],
  ['Lechon Kawali', 'Protein', 385, 19.6, 0.5, 33.8, '1 serving', 120],
  ['Arroz Caldo', 'Carbs', 94, 4.6, 14.2, 2.1, '1 bowl', 300],
  ['Champorado', 'Carbs', 128, 2.4, 26.8, 1.4, '1 bowl', 260],
  ['Pancit Canton', 'Carbs', 168, 5.8, 22.4, 6.2, '1 plate', 220],
  ['Pancit Bihon', 'Carbs', 146, 5.2, 21.8, 4.2, '1 plate', 220],
  ['Lumpiang Shanghai', 'Protein', 262, 10.8, 22.4, 14.2, '4 pieces', 100],
  ['Tortang Talong', 'Vegetables', 122, 6.8, 7.4, 7.2, '1 medium', 150],
  ['Pinakbet', 'Vegetables', 84, 4.2, 8.6, 3.8, '1 bowl', 220],
  ['Laing', 'Vegetables', 156, 4.8, 7.2, 12.4, '1 bowl', 180],
  ['Ginisang Monggo', 'Protein', 92, 6.2, 11.8, 2.2, '1 bowl', 250],
  ['Pandesal', 'Carbs', 310, 8.8, 56.4, 5.4, '2 pieces', 70],
  ['Sinangag (Garlic Fried Rice)', 'Carbs', 164, 3.1, 29.8, 3.5, '1 cup', 160],
  ['Taho', 'Snacks & Drinks', 78, 3.8, 13.6, 1.1, '1 cup', 240],
  ['Halo-Halo', 'Snacks & Drinks', 118, 2.6, 22.4, 2.1, '1 tall glass', 320],
  ['Turon', 'Snacks & Drinks', 242, 2.2, 41.8, 7.4, '1 piece', 90],
];

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export const OFFLINE_FOODS: FoodItem[] = RAW_FOODS.map(
  ([name, category, calories, protein, carbs, fat, servingLabel, servingGrams]) => ({
    id: `food-${slugify(name)}`,
    name,
    category,
    per100g: { calories, protein, carbs, fat },
    servingLabel,
    servingGrams,
  })
);
