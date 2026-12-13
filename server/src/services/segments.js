/**
 * Customer segments from stored activity only. The rules are plain and documented
 * on the admin page, so staff can explain any segment.
 */
export const SEGMENTS = [
  { key: 'new', label: 'New customers', rule: 'No order yet, or joined in the last 30 days' },
  { key: 'returning', label: 'Returning customers', rule: 'Two or more paid orders' },
  { key: 'high-value', label: 'High value', rule: 'Paid revenue of ₹10,000 or more' },
  { key: 'frequent', label: 'Frequent buyers', rule: 'Three or more orders in the last 90 days' },
  { key: 'inactive', label: 'Inactive', rule: 'No order in the last 90 days' },
  { key: 'abandoned', label: 'Abandoned cart', rule: 'An open cart with items older than 24 hours' },
  { key: 'category', label: 'Category loyal', rule: 'A single category is over half of their orders' },
];

export function segmentFor(customer) {
  const { orderCount = 0, revenue = 0, daysSinceLastOrder = null, joinedDaysAgo = 0, recentOrders = 0, hasAbandoned = false, topCategoryShare = 0 } = customer;
  const tags = [];
  if (orderCount === 0 || joinedDaysAgo <= 30) tags.push('new');
  if (orderCount >= 2) tags.push('returning');
  if (revenue >= 10000) tags.push('high-value');
  if (recentOrders >= 3) tags.push('frequent');
  if (orderCount === 0 ? joinedDaysAgo > 60 : daysSinceLastOrder !== null && daysSinceLastOrder > 90) tags.push('inactive');
  if (hasAbandoned) tags.push('abandoned');
  if (orderCount >= 2 && topCategoryShare >= 0.5) tags.push('category');
  return tags;
}
