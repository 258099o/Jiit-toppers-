export const CAFE_META = {
  title: 'Annapurna / Bernardino Cafe',
  subtitle: 'Pasteleria & Cafe · Campus Student Hub',
  hours: '09:00 – 20:30',
  badges: [
    { label: 'Open Daily', value: '09:00 – 20:30' },
    { label: 'Student Rates', value: 'Affordable' },
    { label: 'Fresh Batch', value: 'Daily Made' },
  ],
};

export const CAFE_MENU_SECTIONS = [
  {
    id: 'chaat',
    number: '1',
    title: 'Chat-Pati Chaat',
    items: [
      { name: 'Bhel Puri', price: '₹45', numericPrice: 45 },
      { name: 'Channa Kulcha', price: '₹55', numericPrice: 55 },
      { name: 'Chhole Bhature', price: '₹90', numericPrice: 90 },
      { name: 'Papdi Chaat', price: '₹50', numericPrice: 50 },
      { name: 'Tikki Chaat', price: '₹45', numericPrice: 45 },
    ],
  },
  {
    id: 'combo-chinese',
    number: '2',
    title: 'Combo Meal & Chinese',
    items: [
      { name: 'Aloo Parantha with Curd (1 pc)', price: '₹35', numericPrice: 35 },
      { name: 'Aloo Parantha with Curd (2 pcs)', price: '₹60', numericPrice: 60 },
      { name: 'Paneer Parantha with Curd (1 pc)', price: '₹50', numericPrice: 50 },
      { name: 'Paneer Parantha with Curd (2 pcs)', price: '₹90', numericPrice: 90 },
      { name: 'Veg Fried Momos', price: '₹60', numericPrice: 60 },
      { name: 'Veg Manchurian', price: '₹85', numericPrice: 85 },
      { name: 'Veg Momos', price: '₹40', numericPrice: 40 },
      { name: 'Veg Noodles', price: '₹60', numericPrice: 60 },
      { name: 'Veg Spring Roll', price: '₹90', numericPrice: 90 },
      { name: 'Pasta', price: '₹80', numericPrice: 80 },
    ],
  },
  {
    id: 'south-indian-pizza',
    number: '3',
    title: 'South Indian & Pizza',
    items: [
      { name: 'Dosa (Masala)', price: '₹70', numericPrice: 70 },
      { name: 'Mix Uttapam', price: '₹65', numericPrice: 65 },
      { name: 'Sambhar Vada', price: '₹50', numericPrice: 50 },
      { name: 'Pizza (Onion Capsicum)', price: '₹75 / ₹120', numericPrice: 75 },
    ],
  },
  {
    id: 'snacks',
    number: '4',
    title: 'Snacks',
    items: [
      { name: 'Boiled Egg 2 Pcs', price: '₹30', numericPrice: 30 },
      { name: 'Bread Omelette', price: '₹50', numericPrice: 50 },
      { name: 'Bread Pakora', price: '₹35', numericPrice: 35 },
      { name: 'Bread Roll', price: '₹35', numericPrice: 35 },
      { name: 'Dahi Bhalla', price: '₹45', numericPrice: 45 },
      { name: 'Egg Roll', price: '₹60', numericPrice: 60 },
      { name: 'French Fries', price: '₹45', numericPrice: 45 },
      { name: 'Kachori (With Aloo ki Sabzi)', price: '₹50', numericPrice: 50 },
      { name: 'Maggi Noodles', price: '₹35', numericPrice: 35 },
      { name: 'Mixed Veg Pakoda', price: '₹45', numericPrice: 45 },
      { name: 'Paneer Kulcha', price: '₹70', numericPrice: 70 },
      { name: 'Paneer Patty', price: '₹45', numericPrice: 45 },
      { name: 'Samosa', price: '₹12', numericPrice: 12 },
      { name: 'Vada Pav', price: '₹45', numericPrice: 45 },
      { name: 'Veg Burger', price: '₹45', numericPrice: 45 },
      { name: 'Veg Grill Sandwich', price: '₹80', numericPrice: 80 },
      { name: 'Veg Hot Dog', price: '₹50', numericPrice: 50 },
      { name: 'Veg Paneer Roll', price: '₹50', numericPrice: 50 },
      { name: 'Veg Patty', price: '₹35', numericPrice: 35 },
      { name: 'Veg Sandwich', price: '₹35', numericPrice: 35 },
    ],
  },
  {
    id: 'beverages',
    number: '★',
    title: 'Beverages',
    items: [
      { name: 'Belgian Choco Shake', price: '₹55', numericPrice: 55 },
      { name: 'Coconut Water', price: 'MRP', numericPrice: null },
      { name: 'Coffee', price: '₹25', numericPrice: 25 },
      { name: 'Cold Coffee Frappe', price: '₹50', numericPrice: 50 },
      { name: 'Cold Drink', price: 'MRP', numericPrice: null },
      { name: 'Cold Drink Bottle', price: 'MRP', numericPrice: null },
      { name: 'Cookie Caramel Shake', price: '₹65', numericPrice: 65 },
      { name: 'Mineral Water', price: 'MRP', numericPrice: null },
      { name: 'Nimbooz', price: 'MRP', numericPrice: null },
      { name: 'Sweet Lassi', price: 'MRP', numericPrice: null },
      { name: 'Tea', price: '₹12', numericPrice: 12 },
    ],
  },
  {
    id: 'mrp-items',
    number: '★',
    title: 'MRP Items',
    items: [
      { name: 'Ice Creams & Flavoured Milk', price: 'MRP', numericPrice: null },
      { name: 'Packaged Juices', price: 'MRP', numericPrice: null },
      { name: 'Biscuits & Cakes', price: 'MRP', numericPrice: null },
      { name: 'Chips (Kurkure, Lays)', price: 'MRP', numericPrice: null },
    ],
  },
];

/**
 * Filter cafe sections by search query, active category ID, and optional max price cap.
 */
export function filterCafeMenu(sections, { query = '', categoryId = 'all', under50 = false } = {}) {
  const needle = query.trim().toLowerCase();
  return sections
    .filter(section => categoryId === 'all' || section.id === categoryId)
    .map(section => {
      const items = section.items.filter(item => {
        if (under50 && (item.numericPrice === null || item.numericPrice > 50)) return false;
        if (!needle) return true;
        return item.name.toLowerCase().includes(needle) || section.title.toLowerCase().includes(needle);
      });
      return { ...section, items };
    })
    .filter(section => section.items.length > 0);
}
