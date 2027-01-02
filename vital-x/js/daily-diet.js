import {number, totals} from './model.js?v=4';

// Existing records have a Taipei time, not a stored meal category. Group only for display.
export const mealSlots = [
  ['breakfast','早餐'], ['lunch','午餐'], ['dinner','晚餐'], ['snack','點心'], ['other','時間未分類']
];
export function mealSlot(time) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time || '')) return 'other';
  const hour = Number(time.slice(0, 2));
  return hour >= 5 && hour < 11 ? 'breakfast' : hour >= 11 && hour < 14 ? 'lunch' :
    hour >= 17 && hour < 21 ? 'dinner' : 'snack';
}
export function dailyMeals(day = {}) {
  const groups = Object.fromEntries(mealSlots.map(([id]) => [id, []]));
  for (const meal of day.meals || []) groups[mealSlot(meal.time)].push(meal);
  for (const items of Object.values(groups)) items.sort((a,b) => String(a.time).localeCompare(String(b.time)));
  return groups;
}
export function dailyEnergy(day = {}, totalExpenditure = null) {
  const meals = day.meals || [];
  const intake = meals.length ? totals(day).kcal : null;
  // Future adapter supplies a daily total (not activity-only calories). Unavailable is not zero.
  const expenditure = Number.isFinite(totalExpenditure) && totalExpenditure >= 0 ? totalExpenditure : null;
  return {intake, expenditure, balance: intake === null || expenditure === null ? null : number(intake - expenditure)};
}
