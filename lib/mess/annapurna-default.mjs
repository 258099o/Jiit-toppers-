/**
 * Built-in Annapurna Mess weekly menu for JIIT Noida (Sector 62 & 128).
 * Used whenever no moderator-published weekly menu has been uploaded to the DB
 * so students always see day-accurate meals and serving hours instead of an empty placeholder.
 */
export const ANNAPURNA_DEFAULT_TIMES = {
  breakfast: { start: '07:30', end: '09:30' },
  lunch: { start: '12:00', end: '14:00' },
  snacks: { start: '17:00', end: '18:00' },
  dinner: { start: '19:30', end: '21:30' },
};

export const ANNAPURNA_DEFAULT_MENU = {
  days: [
    {
      day: 1,
      meals: {
        breakfast: ['Aloo Paratha', 'Curd', 'Boiled Egg', 'Bread & Butter', 'Tea', 'Coffee'],
        lunch: ['Rajma Masala', 'Jeera Rice', 'Aloo Gobhi', 'Roti', 'Boondi Raita', 'Salad'],
        snacks: ['Samosa', 'Tamarind Chutney', 'Masala Chai'],
        dinner: ['Dal Tadka', 'Mix Veg', 'Rice', 'Roti', 'Salad', 'Gulab Jamun'],
      },
    },
    {
      day: 2,
      meals: {
        breakfast: ['Poha', 'Kala Chana', 'Banana', 'Bread Jam', 'Tea', 'Milk'],
        lunch: ['Kadhi Pakora', 'Steamed Rice', 'Aloo Jeera', 'Roti', 'Papad', 'Salad'],
        snacks: ['Macaroni', 'Tomato Ketchup', 'Tea'],
        dinner: ['Chana Dal', 'Matar Paneer', 'Pulao', 'Roti', 'Salad', 'Custard'],
      },
    },
    {
      day: 3,
      meals: {
        breakfast: ['Idli', 'Sambhar', 'Coconut Chutney', 'Omelette', 'Coffee', 'Tea'],
        lunch: ['Chhole', 'Bhature', 'Pulao', 'Mint Chutney', 'Onion Salad', 'Buttermilk'],
        snacks: ['Bread Pakora', 'Green Chutney', 'Tea'],
        dinner: ['Arhar Dal', 'Kadai Paneer', 'Veg Biryani', 'Roti', 'Raita', 'Hot Milk'],
      },
    },
    {
      day: 4,
      meals: {
        breakfast: ['Onion Uttapam', 'Sambhar', 'Sprouts', 'Bread & Butter', 'Tea'],
        lunch: ['Dal Makhani', 'Peas Pulao', 'Bhindi Do Pyaza', 'Roti', 'Curd', 'Salad'],
        snacks: ['Veg Sandwich', 'Sauce', 'Lemonade / Tea'],
        dinner: ['Moong Masoor Dal', 'Malai Kofta', 'Rice', 'Roti', 'Salad', 'Suji Halwa'],
      },
    },
    {
      day: 5,
      meals: {
        breakfast: ['Chhole Kulche', 'Boiled Egg', 'Cornflakes & Milk', 'Tea', 'Coffee'],
        lunch: ['Black Chana', 'Kheer', 'Veg Kofta', 'Rice', 'Roti', 'Salad'],
        snacks: ['Kachori', 'Aloo Sabzi', 'Tea'],
        dinner: ['Dal Panchratna', 'Shahi Paneer', 'Jeera Rice', 'Roti', 'Salad', 'Ice Cream'],
      },
    },
    {
      day: 6,
      meals: {
        breakfast: ['Mix Veg Paratha', 'Pickle', 'Curd', 'Bread Butter', 'Tea'],
        lunch: ['Khichdi / Dal Fry', 'Chokha', 'Aloo Matar', 'Roti', 'Papad', 'Curd'],
        snacks: ['Veg Patties', 'Sauce', 'Masala Chai'],
        dinner: ['Masoor Dal', 'Palak Paneer', 'Rice', 'Roti', 'Salad', 'Rasgulla'],
      },
    },
    {
      day: 7,
      meals: {
        breakfast: ['Masala Dosa', 'Sambhar', 'Chutney', 'Boiled Egg', 'Coffee', 'Tea'],
        lunch: ['Veg Pulao', 'Chole Paneer', 'Mix Raita', 'Puri', 'Salad', 'Pickle'],
        snacks: ['Bhel Puri / Chaat', 'Nimbu Pani', 'Tea'],
        dinner: ['Paneer Makhani', 'Egg Curry', 'Moong Dal', 'Rice', 'Roti', 'Achar', 'Salad', 'Milk'],
      },
    },
  ],
  times: ANNAPURNA_DEFAULT_TIMES,
};

/** Build a fallback menu record matching PublishedMessMenu shape when DB has no rows. */
export function buildDefaultAnnapurnaRecord(weekStart) {
  return {
    id: 'default-annapurna',
    mess: 'Annapurna Mess',
    weekStart,
    menu: ANNAPURNA_DEFAULT_MENU,
    notes: null,
    sourceLabel: 'Standard weekly cycle · Sector 62 & 128',
    sourceUrl: null,
    trust: 'COMMUNITY',
    updatedAt: `${weekStart}T00:00:00.000Z`,
  };
}
