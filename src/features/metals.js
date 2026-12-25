/**
 * What points in a muscle mean, in a word (pure logic). The metals start where strengthlevel.com puts its levels, by how
 * many of the men who log their lifts there are weaker: 5, 20, 50, 80 and 95 in 100 (December 2026).
 */
const METALS = [
  { name: 'Iron', color: '#8C90A3', from: 0 },
  { name: 'Bronze', color: '#C47B43', from: 49 },
  { name: 'Silver', color: '#CDD3E0', from: 70 },
  { name: 'Gold', color: '#F2B632', from: 96 },
  { name: 'Platinum', color: '#2FC9A7', from: 127 },
  { name: 'Diamond', color: '#6AA8FF', from: 160 },
];

export const metalOf = (points) => METALS.findLast((m) => m.from <= points) || METALS[0];
