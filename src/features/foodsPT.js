/**
 * Portuguese food: typical dishes and snacks (hand-written, typical values per serving) and the
 * products most scanned in Portugal (ptProducts.js, from Open Food Facts).
 */
import PRODUCT_ROWS from './ptProducts';

/** [name, serving, grams of one serving (null when it varies), kcal, protein, carbs, fat] */
const DISHES = [
  // Bread, pastries and cakes
  ['Papo-seco (carcaça)', '1 roll (50 g)', 50, 140, 4.5, 28, 1],
  ['Pão de mistura', '1 slice (40 g)', 40, 100, 3, 20, 0.6],
  ['Broa de milho', '1 slice (50 g)', 50, 115, 2.5, 24, 1],
  ['Pão de Deus', '1 (70 g)', 70, 260, 6, 38, 9],
  ['Pastel de nata', '1 (65 g)', 65, 210, 3.5, 25, 10.5],
  ['Bola de Berlim', '1 with cream (100 g)', 100, 345, 6, 42, 17],
  ['Bolo de arroz', '1 (75 g)', 75, 300, 4.5, 38, 14.5],
  ['Queijada', '1 (40 g)', 40, 140, 4, 20, 5],
  ['Travesseiro de Sintra', '1 (90 g)', 90, 380, 6, 40, 22],
  ['Pão de ló', '1 slice (60 g)', 60, 200, 5, 35, 4.5],
  ['Bolo-rei', '1 slice (80 g)', 80, 300, 6, 48, 9.5],
  ['Bolo de bolacha', '1 slice (100 g)', 100, 380, 5, 40, 22],
  ['Sonho', '1 (50 g)', 50, 180, 3.5, 20, 9.5],
  ['Filhós', '1 (40 g)', 40, 150, 3, 18, 7.5],
  ['Croissant misto', '1 with ham and cheese (110 g)', 110, 380, 14, 32, 22],
  ['Tosta mista', '1 (150 g)', 150, 395, 20, 40, 17],
  // Snacks and sandwiches
  ['Bifana no pão', '1 (170 g)', 170, 410, 25, 35, 19],
  ['Prego no pão', '1 (180 g)', 180, 445, 30, 36, 20],
  ['Francesinha', '1, without fries (500 g)', 500, 1080, 60, 70, 62],
  ['Cachorro quente', '1 (150 g)', 150, 330, 12, 30, 18],
  ['Pastel de bacalhau', '1 (40 g)', 40, 105, 6, 7, 6],
  ['Rissol de camarão', '1 (50 g)', 50, 150, 4, 15, 8.5],
  ['Croquete', '1 (50 g)', 50, 150, 6, 10, 9.5],
  ['Chamuça', '1 (50 g)', 50, 140, 3.5, 15, 7.5],
  ['Tremoços', '100 g', 100, 120, 16, 8, 3],
  // Soups
  ['Sopa de legumes', '1 bowl (300 ml)', 300, 115, 3, 15, 4.5],
  ['Caldo verde', '1 bowl (300 ml)', 300, 150, 5, 15, 7.5],
  ['Canja de galinha', '1 bowl (300 ml)', 300, 150, 10, 18, 4],
  // Mains
  ['Bacalhau à Brás', '1 portion (350 g)', 350, 600, 30, 35, 38],
  ['Bacalhau com natas', '1 portion (350 g)', 350, 555, 30, 30, 35],
  ['Bacalhau cozido com grão', '1 portion (450 g)', 450, 660, 55, 60, 22],
  ['Arroz de pato', '1 portion (350 g)', 350, 650, 35, 60, 30],
  ['Arroz de marisco', '1 portion (400 g)', 400, 470, 30, 60, 12],
  ['Arroz de frango', '1 portion (350 g)', 350, 490, 30, 55, 16],
  ['Cozido à portuguesa', '1 portion (500 g)', 500, 850, 55, 40, 52],
  ['Feijoada', '1 portion (350 g)', 350, 520, 30, 35, 29],
  ['Carne de porco à alentejana', '1 portion (350 g)', 350, 620, 40, 30, 38],
  ['Empadão de carne', '1 portion (300 g)', 300, 480, 25, 40, 24],
  ['Bitoque', '1 plate with fries, rice and egg', null, 950, 50, 80, 48],
  ['Frango assado (churrasco)', '¼ chicken (180 g meat)', 180, 395, 45, 0, 24],
  ['Espetada de frango', '1 skewer (150 g)', 150, 240, 38, 3, 8],
  ['Febras de porco grelhadas', '150 g', 150, 270, 40, 0, 12],
  ['Pica-pau', '1 portion (250 g)', 250, 500, 40, 5, 35],
  ['Alheira', '1 (120 g)', 120, 300, 15, 15, 20],
  ['Sardinhas assadas', '3 sardines (120 g)', 120, 240, 27, 0, 14.5],
  ['Carapaus fritos', '3 fish (150 g)', 150, 330, 30, 6, 21],
  ['Dourada grelhada', '1 fish (200 g)', 200, 260, 40, 0, 11],
  ['Robalo grelhado', '1 fish (200 g)', 200, 240, 40, 0, 9],
  ['Lulas grelhadas', '200 g', 200, 200, 33, 6, 4.5],
  ['Choco frito', '1 portion (200 g)', 200, 420, 30, 20, 24],
  ['Polvo à lagareiro', '1 portion (350 g)', 350, 545, 40, 35, 27],
  ['Salada de polvo', '1 portion (200 g)', 200, 220, 25, 6, 11],
  // Cheese and charcuterie
  ['Presunto', '30 g', 30, 85, 9, 0, 5.5],
  ['Chouriço', '30 g', 30, 120, 7, 0.5, 10],
  ['Queijo fresco', '100 g', 100, 150, 10, 3, 11],
  ['Requeijão', '100 g', 100, 160, 9, 4, 12],
  ['Queijo da Serra', '30 g', 30, 105, 6.5, 0, 8.5],
  // Desserts
  ['Arroz doce', '1 bowl (150 g)', 150, 230, 5, 40, 5.5],
  ['Leite-creme', '1 bowl (130 g)', 130, 200, 5, 28, 7.5],
  ['Mousse de chocolate', '1 bowl (100 g)', 100, 280, 5, 25, 18],
  ['Baba de camelo', '1 bowl (100 g)', 100, 330, 7, 50, 11],
  ['Salame de chocolate', '1 slice (40 g)', 40, 180, 2.5, 22, 9.5],
  // Café and drinks
  ['Galão', '1 glass (250 ml)', 250, 85, 6, 9, 3],
  ['Meia de leite', '1 cup (150 ml)', 150, 60, 4, 6, 2],
  ['Bica com açúcar', '1 cup + 1 sugar packet', null, 25, 0, 6, 0],
  ['Imperial (beer)', '1 glass (200 ml)', 200, 85, 0.5, 6.5, 0],
  ['Ginjinha', '1 shot (50 ml)', 50, 120, 0, 15, 0],
];

export const PT_DISHES = DISHES.map(([name, serving, grams, kcal, protein, carbs, fat]) => ({
  id: `pt-${name}`,
  name,
  serving,
  ...(grams ? { grams } : {}),
  kcal,
  protein,
  carbs,
  fat,
  source: 'pt',
}));

export const PT_PRODUCTS = PRODUCT_ROWS.map(([code, name, brand, serving, grams, kcal, protein, carbs, fat]) => ({
  id: `off-${code}`,
  code,
  name,
  ...(brand ? { brand } : {}),
  serving,
  grams,
  kcal,
  protein,
  carbs,
  fat,
  source: 'off',
}));
