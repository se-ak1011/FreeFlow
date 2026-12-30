/** One part of a drawing: a shape and its colour. Drawn from back to front, in a box of 48 by 48 with the food standing on its lower edge. */
export type Part = [shape: string, color: string];
/** `top`: how high it starts, so that half of it is half of the food and not of the box. */
export interface Food { label: string; top: number; /** Where the food itself begins, for what lies on something. */ from?: number; parts: Part[] }

const round = (x: number, y: number, rx: number, ry = rx) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${rx * 2} 0a${rx} ${ry} 0 1 0 ${-rx * 2} 0Z`;
const box = (x: number, y: number, w: number, h: number, r = 2) => `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const bottle = 'M20 4h8v8c0 4 6 5 6 12v19a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3V24c0-7 6-8 6-12Z';
const bag = 'M11 10l3-3 3 3 3-3 4 3 4-3 3 3 3-3 3 3v33a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3Z';

/** What the app can draw. */
export const foods = {
  milk: { label: 'Milk', top: 3, parts: [['M14 18l5-9h10l5 9v25a3 3 0 0 1-3 3H17a3 3 0 0 1-3-3Z', '#F4F7FF'], [box(19, 3, 10, 7), '#3E7BE0'], [box(14, 25, 20, 12, 0), '#7FB0F5']] },
  cream: { label: 'Cream', top: 19, parts: [['M13 24h22l-2 20a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2Z', '#FFF3DC'], [box(11, 19, 26, 6), '#D9A441']] },
  yoghurt: { label: 'Yoghurt', top: 17, parts: [['M12 22h24l-3 22a2 2 0 0 1-2 2H17a2 2 0 0 1-2-2Z', '#F7E9F5'], [box(10, 17, 28, 6), '#C65BA6'], [round(24, 34, 5), '#E77FB3']] },
  butter: { label: 'Butter', top: 24, parts: [['M5 34l7-10h31l-5 10Z', '#FFE98F'], ['M5 34h33v12H5Z', '#FFD74F'], ['M38 34l5-10v11l-5 11Z', '#E9B930']] },
  cheese: { label: 'Cheese', top: 16, parts: [['M4 34L32 16c7 2 12 9 12 18Z', '#FFDF7E'], ['M4 34h40v12H4Z', '#FFC933'], [round(14, 40, 3), '#E0A21B'], [round(27, 39, 2.4), '#E0A21B'], [round(37, 41, 2.6), '#E0A21B']] },
  eggs: { label: 'Eggs', top: 20, from: 33, parts: [['M8 34c0-9 3-14 6-14s6 5 6 14Z', '#F3C9A0'], ['M18 34c0-9 3-14 6-14s6 5 6 14Z', '#FBE3CB'], ['M28 34c0-9 3-14 6-14s6 5 6 14Z', '#F3C9A0'], ['M4 32h40l-3 12a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2Z', '#9AA5B8']] },
  juice: { label: 'Juice', top: 6, parts: [['M13 14l4-8h14l4 8v29a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3Z', '#FF9F2E'], [box(13, 14, 22, 4, 0), '#E27A0A'], [round(24, 31, 7), '#FFD08A']] },
  water: { label: 'Water', top: 2, parts: [[bottle, '#A9DDF7'], [box(19, 2, 10, 6), '#2F86C1'], [box(14, 27, 20, 9, 0), '#5DB4E3']] },
  can: { label: 'Fizzy drink', top: 10, parts: [['M14 16l3-4h14l3 4v25l-3 5H17l-3-5Z', '#E0474C'], [box(17, 10, 14, 3, 1), '#C9D1DC'], ['M14 25c7 6 13-4 20 2v7c-7-6-13 4-20-2Z', '#FFFFFF']] },
  wine: { label: 'Wine or beer', top: 2, parts: [[bottle, '#3F7D4C'], [box(20, 2, 8, 6, 1), '#8E2B45'], [box(14, 28, 20, 11, 0), '#F6EBD2']] },
  sauce: { label: 'Sauce', top: 3, parts: [['M18 12h12c4 4 5 10 5 16v15a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V28c0-6 1-12 5-16Z', '#D93A32'], ['M21 12l1.5-9h3l1.5 9Z', '#F6F2EA'], [box(13, 28, 22, 9, 0), '#FFE1B8']] },
  jar: { label: 'Jar', top: 11, parts: [['M12 18h24c3 3 3 6 3 9v15a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V27c0-3 0-6 3-9Z', '#C2345A'], [box(11, 11, 26, 8), '#E8D5B0'], [box(14, 28, 20, 10), '#FFF4E3']] },
  tin: { label: 'Tin', top: 14, parts: [[box(11, 14, 26, 32, 3), '#B9C3D1'], [box(11, 21, 26, 18, 0), '#D9573F'], [round(24, 30, 5), '#FFD9A0']] },
  tub: { label: 'Tub', top: 22, parts: [['M7 28h34l-3 16a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2Z', '#E9C48C'], [box(5, 22, 38, 7), '#8A5A2B']] },
  leftovers: { label: 'Leftovers', top: 20, parts: [[box(6, 26, 36, 20, 4), '#BFE0EA'], ['M9 34c5-5 9 1 14-2s10-3 16 1v8a3 3 0 0 1-3 3H12a3 3 0 0 1-3-3Z', '#E58A3C'], [box(4, 20, 40, 7, 3), '#3FA5A0']] },
  meat: { label: 'Meat', top: 18, parts: [['M7 33c0-9 8-15 18-14s17 6 16 14-9 13-19 13S7 42 7 33Z', '#D6455A'], ['M12 33c0-6 6-9 13-9s11 4 11 9-7 8-13 8-11-3-11-8Z', '#EE7C88'], [round(28, 32, 3.5), '#FFF1EC']] },
  chicken: { label: 'Chicken', top: 18, parts: [['M31 34l8 5a4 4 0 1 1-2 5l-9-5Z', '#FBEFDD'], ['M6 30c0-9 8-14 16-11s13 9 12 16-7 10-14 10S6 39 6 30Z', '#DE9A4B'], ['M11 28c1-5 5-7 9-6-4 1-6 4-6 8Z', '#F3C383']] },
  sausages: { label: 'Sausages', top: 19, parts: [['M5 24c0-4 5-6 8-3 6 7 14 7 21 1 4-3 9 1 7 5-6 11-27 12-35 1-1-1-1-2-1-4Z', '#C2694A'], ['M5 36c0-4 5-6 8-3 6 7 14 7 21 1 4-3 9 1 7 5-6 9-27 10-35 1-1-1-1-2-1-4Z', '#D98463']] },
  ham: { label: 'Ham or bacon', top: 17, parts: [['M6 20c6-5 10 4 17 0s12-3 19 0v10c-7-3-12-4-19 0S12 35 6 30Z', '#F2929C'], ['M6 34c6-5 10 4 17 0s12-3 19 0v8c-7-3-12-4-19 0S12 47 6 42Z', '#E36F7E'], ['M6 25c6-5 10 4 17 0s12-3 19 0v3c-7-3-12-4-19 0S12 33 6 28Z', '#FFE4E1']] },
  fish: { label: 'Fish', top: 23, parts: [['M32 33l12-9v19Z', '#4E8CB0'], ['M3 33c6-10 24-14 33 0-9 14-27 10-33 0Z', '#7DB9D6'], [round(12, 31, 1.8), '#1E3A4C'], ['M18 26c4 4 4 10 0 14 7-1 9-13 0-14Z', '#A7D5E8']] },
  bread: { label: 'Bread', top: 14, parts: [['M6 26c-4-6 2-12 9-11h18c7-1 13 5 9 11v17a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3Z', '#C98B4A'], ['M11 27c-3-4 1-7 5-7h16c4 0 8 3 5 7v14H11Z', '#F3D6A4']] },
  baguette: { label: 'Baguette', top: 6, parts: [['M5 43c-4-4-2-9 2-13L29 9c5-4 11-4 14-1s2 8-2 13L18 42c-4 4-10 5-13 1Z', '#C98B4A'], ['M13 31l3-3 4 7-3 3Z', '#F3D6A4'], ['M21 23l3-3 4 7-3 3Z', '#F3D6A4'], ['M29 15l3-3 4 7-3 3Z', '#F3D6A4']] },
  buns: { label: 'Buns', top: 16, parts: [['M7 38h34v4a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4Z', '#D79A55'], ['M5 38c0-14 8-22 19-22s19 8 19 22Z', '#C98B4A'], [round(17, 25, 1.6, 1.1), '#FBEBCB'], [round(25, 21, 1.6, 1.1), '#FBEBCB'], [round(32, 27, 1.6, 1.1), '#FBEBCB'], [round(23, 30, 1.6, 1.1), '#FBEBCB']] },
  wraps: { label: 'Wraps', top: 18, parts: [[round(24, 38, 20, 8), '#D9A867'], [round(24, 33, 20, 8), '#E6BE84'], [round(24, 27, 20, 8.5), '#F5DDB0'], [round(17, 26, 3, 1.4), '#CF9A58'], [round(29, 24, 2.4, 1.1), '#CF9A58'], [round(30, 30, 3, 1.4), '#CF9A58']] },
  naan: { label: 'Naan', top: 10, parts: [['M34 10c8 2 12 12 7 21-5 10-17 16-27 15C6 45 3 38 8 31c6-9 16-23 26-21Z', '#EBC68C'], [round(30, 20, 3.4, 2.4), '#B97B3E'], [round(20, 31, 3.4, 2.4), '#B97B3E'], [round(32, 31, 2.4, 1.8), '#C98B4A'], [round(15, 39, 2.4, 1.8), '#C98B4A']] },
  tacos: { label: 'Tacos', top: 14, parts: [['M7 30c3-5 5-2 8-7 3-4 6-1 9-5 4-3 6 1 9 3 3 3 6 3 9 9v8H7Z', '#6DB557'], [round(17, 25, 3.4), '#E5432F'], [round(32, 24, 3.4), '#E5432F'], ['M3 46c0-13 9-22 21-22s21 9 21 22Z', '#F2B84B'], [round(17, 37, 1.5), '#D18E22'], [round(27, 33, 1.5), '#D18E22'], [round(33, 40, 1.5), '#D18E22']] },
  spice: { label: 'Seasoning', top: 9, parts: [[box(14, 18, 20, 28, 3), '#C8553D'], [box(13, 9, 22, 10), '#8E98A8'], [box(14, 27, 20, 11, 0), '#FBEBCB'], [round(20, 13, 1), '#F4F7FF'], [round(24, 13, 1), '#F4F7FF'], [round(28, 13, 1), '#F4F7FF']] },
  saltpot: { label: 'Salt', top: 9, parts: [[box(14, 18, 20, 28, 3), '#DDE4EE'], [box(13, 9, 22, 10), '#8E98A8'], [box(14, 27, 20, 11, 0), '#6FA8DC'], [round(20, 13, 1), '#F4F7FF'], [round(24, 13, 1), '#F4F7FF'], [round(28, 13, 1), '#F4F7FF']] },
  pepperpot: { label: 'Pepper', top: 9, parts: [[box(14, 18, 20, 28, 3), '#4A4654'], [box(13, 9, 22, 10), '#8E98A8'], [box(14, 27, 20, 11, 0), '#D9D4E4'], [round(20, 13, 1), '#F4F7FF'], [round(24, 13, 1), '#F4F7FF'], [round(28, 13, 1), '#F4F7FF']] },
  bananas: { label: 'Bananas', top: 2, parts: [['M36 8c5 14-2 32-24 35-4 0-6-3-4-5 14-4 21-14 23-29Z', '#FFD93B'], ['M31 9c-1 13-10 21-25 21-3 0-4-3-1-4 12-1 18-8 20-18Z', '#FFE873'], ['M25 7l2-5h7l3 6Z', '#8A6B2A']] },
  apples: { label: 'Apples', top: 7, parts: [['M24 20c5-4 17-4 17 9 0 9-7 17-12 17-2 0-3-1-5-1s-3 1-5 1C14 46 7 38 7 29c0-13 12-13 17-9Z', '#DB3B42'], ['M23 20c0-5 1-9 4-13l3 2c-3 3-4 6-4 11Z', '#7A4E2A'], ['M28 12c3-5 8-5 11-4-1 5-6 7-11 4Z', '#5FB04D']] },
  oranges: { label: 'Oranges', top: 8, parts: [[round(24, 30, 16), '#FF9A2E'], [round(18, 24, 4, 3), '#FFC27A'], ['M24 15c1-5 6-7 10-6-1 5-5 7-10 6Z', '#4FA34A']] },
  lemons: { label: 'Lemons', top: 18, parts: [['M4 31c4-1 4-3 7-7 7-7 19-7 26 0 3 4 3 6 7 7-4 2-4 4-7 8-7 7-19 7-26 0-3-4-3-6-7-8Z', '#FFE14A'], [round(19, 25, 4, 2.6), '#FFF3A6']] },
  grapes: { label: 'Grapes', top: 4, parts: [[box(22, 4, 3, 12, 1), '#7A5A32'], [round(14, 20, 6), '#8B4FC0'], [round(24, 19, 6), '#A06AD4'], [round(34, 20, 6), '#8B4FC0'], [round(19, 29, 6), '#A06AD4'], [round(29, 29, 6), '#8B4FC0'], [round(24, 39, 6), '#A06AD4']] },
  berries: { label: 'Berries', top: 7, parts: [['M24 46C13 40 7 29 9 21c2-7 26-7 30 0 2 8-4 19-15 25Z', '#E23B4E'], ['M10 18c4 0 6-3 6-6 4 1 6-1 8-5 2 4 4 6 8 5 0 3 2 6 6 6-3 5-8 6-14 6s-11-1-14-6Z', '#4FA34A'], [round(18, 30, 1.5), '#FFDFA3'], [round(28, 29, 1.5), '#FFDFA3'], [round(23, 37, 1.5), '#FFDFA3']] },
  tomatoes: { label: 'Tomatoes', top: 6, parts: [['M24 18c10-4 19 2 19 13S34 46 24 46 5 42 5 31s9-17 19-13Z', '#E5432F'], ['M24 19l-9 3 4-6-5-4 8 1 2-7 3 7 8-1-5 4 4 6Z', '#4B9A47']] },
  cucumber: { label: 'Cucumber', top: 5, parts: [['M8 44c-5-4-3-9 1-12L31 9c4-4 9-4 12-1s2 8-2 12L18 43c-3 3-7 4-10 1Z', '#3F9550'], ['M12 39L37 13', '#8FD08C'], [round(39, 11, 3), '#D3EFB9']] },
  carrots: { label: 'Carrots', top: 2, parts: [['M5 45c2-13 9-24 19-29 5-1 9 4 8 8C27 34 17 42 5 45Z', '#FF8A2B'], ['M27 18c-2-7 1-13 5-16 1 4 1 6 0 9 3-3 7-4 12-3-2 6-8 11-14 12Z', '#4FA34A']] },
  peppers: { label: 'Peppers', top: 3, parts: [['M24 17c9-6 18 0 17 10-1 9-5 19-10 19-3 0-4-2-7-2s-4 2-7 2c-5 0-9-10-10-19-1-10 8-16 17-10Z', '#F2B51D'], ['M22 17c0-5-1-8-4-11l5-3c4 4 4 8 4 14Z', '#4B9A47'], ['M15 23c-3 4-2 10 0 15-5-5-6-14 0-15Z', '#FFE08A']] },
  lettuce: { label: 'Salad', top: 10, parts: [['M24 46C9 46 2 35 7 25c0-7 6-11 10-10 4-6 11-5 14 0 6 0 11 4 10 11 4 10-3 20-17 20Z', '#7CC45C'], ['M24 46c-8-3-11-14-6-23 3-4 9-4 12 0 5 9 2 20-6 23Z', '#B9E48F'], ['M23 44l1-18 1 18Z', '#EAF7D0']] },
  broccoli: { label: 'Broccoli', top: 6, parts: [['M18 30h12l-2 14a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2Z', '#A6D07C'], [round(13, 24, 8), '#3B8B45'], [round(35, 24, 8), '#3B8B45'], [round(24, 16, 10), '#4CA354'], [round(24, 27, 8), '#419549']] },
  onions: { label: 'Onions', top: 4, parts: [['M24 12c3 8 18 9 18 21 0 8-8 13-18 13S6 41 6 33c0-12 15-13 18-21Z', '#D8925A'], ['M24 14c2 9 7 12 7 19 0 7-3 12-7 12s-7-5-7-12c0-7 5-10 7-19Z', '#EFBE8C'], ['M23 14l-1-10 3 5 3-4-2 9Z', '#B88A4A']] },
  garlic: { label: 'Garlic', top: 10, parts: [['M24 10c2 9 16 13 16 24 0 7-7 12-16 12S8 41 8 34c0-11 14-15 16-24Z', '#F3EDE6'], ['M24 14c1 8 5 12 5 20 0 6-2 11-5 11s-5-5-5-11c0-8 4-12 5-20Z', '#DCCBDC']] },
  potatoes: { label: 'Potatoes', top: 17, parts: [['M7 28c0-7 6-11 13-10s13 5 12 12-7 10-13 9S7 35 7 28Z', '#C79A5B'], ['M18 36c0-6 5-10 12-10s12 4 12 10-6 10-12 10-12-4-12-10Z', '#DDB475'], [round(27, 35, 1.3), '#8E6A38'], [round(35, 38, 1.3), '#8E6A38'], [round(15, 27, 1.3), '#8E6A38']] },
  mushrooms: { label: 'Mushrooms', top: 10, parts: [['M18 28h12l2 15a3 3 0 0 1-3 3H19a3 3 0 0 1-3-3Z', '#F5E8D6'], ['M4 29C4 17 13 10 24 10s20 7 20 19c0 3-40 3-40 0Z', '#B98A63'], [round(18, 19, 3, 2), '#E3C4A6']] },
  avocados: { label: 'Avocados', top: 5, parts: [['M24 5c6 0 8 8 11 15 6 12 1 26-11 26S7 32 13 20C16 13 18 5 24 5Z', '#3F6B35'], ['M24 9c4 0 6 7 8 13 5 10 1 20-8 20s-13-10-8-20c2-6 4-13 8-13Z', '#D5E48A'], [round(24, 32, 6), '#8A5A2B']] },
  herbs: { label: 'Herbs', top: 10, parts: [['M22 46l1-26h2l1 26Z', '#5C8F43'], ['M24 22c-9 1-14-4-14-11 8-1 14 3 14 11Z', '#63B357'], ['M24 22c9 1 14-4 14-11-8-1-14 3-14 11Z', '#4A9A45'], ['M24 35c-8 1-13-3-13-9 7-1 13 2 13 9Z', '#4A9A45'], ['M24 35c8 1 13-3 13-9-7-1-13 2-13 9Z', '#63B357']] },
  pizza: { label: 'Pizza', top: 7, parts: [['M5 14c12-7 26-7 38 0L25 46h-2Z', '#FFD05A'], ['M4 13C16 5 32 5 44 13l-3 6c-11-6-23-6-34 0Z', '#C9843E'], [round(20, 25, 3.5), '#D43B34'], [round(30, 24, 3), '#D43B34'], [round(24, 35, 3), '#D43B34']] },
  icecream: { label: 'Ice cream', top: 10, parts: [['M8 24h32l-3 20a2 2 0 0 1-2 2H13a2 2 0 0 1-2-2Z', '#F6B6CF'], [round(17, 18, 8), '#FFF0D6'], [round(30, 18, 8), '#9C6B4A'], [box(6, 22, 36, 6), '#E27AA6']] },
  peas: { label: 'Frozen veg', top: 7, parts: [[bag, '#4FA76A'], [round(18, 30, 4), '#A9DE72'], [round(28, 28, 4), '#A9DE72'], [round(24, 37, 4), '#C4EC94'], [box(11, 14, 26, 6, 0), '#E9F7EC']] },
  chips: { label: 'Chips', top: 3, parts: [[box(13, 6, 5, 24, 1), '#FFD968'], [box(19, 3, 5, 26, 1), '#FFE48F'], [box(25, 5, 5, 24, 1), '#FFD968'], [box(31, 8, 5, 22, 1), '#FFE48F'], ['M9 22c9 5 21 5 30 0l-3 22a2 2 0 0 1-2 2H14a2 2 0 0 1-2-2Z', '#D9423B']] },
  pasta: { label: 'Pasta', top: 7, parts: [[bag, '#F0C35A'], [box(11, 17, 26, 13, 0), '#3E6FB6'], ['M15 36c3-3 6 3 9 0s6 3 9 0v4c-3 3-6-3-9 0s-6-3-9 0Z', '#FFF0C2']] },
  rice: { label: 'Rice', top: 7, parts: [[bag, '#EFE8D8'], [box(11, 17, 26, 13, 0), '#C8553D'], [round(19, 37, 2.5, 1.5), '#C9BB98'], [round(27, 39, 2.5, 1.5), '#C9BB98'], [round(30, 35, 2.5, 1.5), '#C9BB98']] },
  cereal: { label: 'Cereal', top: 5, parts: [[box(11, 5, 26, 41), '#E8893A'], [box(11, 11, 26, 8, 0), '#FFF1D4'], [round(24, 32, 8), '#FFF1D4'], [round(21, 31, 2), '#C98B4A'], [round(27, 33, 2), '#C98B4A']] },
  bag: { label: 'Bag', top: 7, parts: [[bag, '#C98BD6'], [box(16, 20, 16, 14), '#F7E6FA']] },
  bottle: { label: 'Bottle', top: 2, parts: [[bottle, '#7F9BE0'], [box(19, 2, 10, 6), '#40528F'], [box(14, 27, 20, 10, 0), '#E3EAFB']] },
  box: { label: 'Something else', top: 18, parts: [[box(7, 18, 34, 28, 3), '#A58FE0'], [box(7, 18, 34, 8, 3), '#7C63C4'], [box(15, 31, 18, 8), '#ECE6FA']] },
} satisfies Record<string, Food>;

export type Picture = keyof typeof foods;
export const foodOf = (picture: string): Food => (foods as Record<string, Food>)[picture] ?? foods.box;
/** The drawing that goes with what someone typed. */
export function pictureFor(name: string): Picture {
  const text = name.toLowerCase();
  const also: [RegExp, Picture][] = [
    [/ice ?cream/, 'icecream'], [/peanut|jam|honey|pickle|olive|pesto|curry paste/, 'jar'], [/ketchup|mayo|mustard|sauce|dressing/, 'sauce'], [/cheddar|mozzarella|feta|parmesan|brie/, 'cheese'], [/yog/, 'yoghurt'], [/margarine|spread/, 'butter'], [/hummus|dip|coleslaw/, 'tub'],
    [/\bbuns?\b|\brolls?\b|bagel/, 'buns'], [/mince|beef|steak|lamb|pork|burger/, 'meat'], [/bacon|salami|chorizo|turkey slices/, 'ham'], [/hot ?dog/, 'sausages'], [/salmon|tuna|prawn|cod/, 'fish'], [/wrap|tortilla|fajita/, 'wraps'], [/taco/, 'tacos'], [/naan|nan bread|pitta|flatbread/, 'naan'], [/baguette|french stick/, 'baguette'], [/toast/, 'bread'], [/^(sea |table )?salt$/, 'saltpot'], [/^(ground )?(black |white )?pepper(corns)?$/, 'pepperpot'], [/paprika|powder|seasoning|mixed herbs|spice|cumin|oregano|cinnamon|chilli flakes/, 'spice'], [/strawberr|raspberr|blueberr/, 'berries'], [/satsuma|clementine|mandarin/, 'oranges'], [/lime/, 'lemons'],
    [/courgette/, 'cucumber'], [/spinach|cabbage|rocket|kale/, 'lettuce'], [/cauliflower/, 'broccoli'], [/basil|coriander|parsley|mint/, 'herbs'], [/cola|soda|lemonade|tonic/, 'can'], [/beer|cider|prosecco/, 'wine'], [/beans|soup|chickpea/, 'tin'], [/spaghetti|noodle|macaroni|penne|fusilli|lasagne|tagliatelle/, 'pasta'], [/frozen|sweetcorn/, 'peas'], [/fries/, 'chips'], [/oats|muesli|granola/, 'cereal'],
  ];
  const hit = also.find(([words]) => words.test(text))?.[1];
  if (hit) return hit;
  const stem = (word: string) => word.replace(/(oe|e)?s$/, '');
  return (Object.keys(foods) as Picture[]).find((k) => !['box', 'bag', 'can', 'tin', 'jar', 'tub', 'chips'].includes(k) && new RegExp(`\\b${stem(k)}`).test(text)) ?? (Object.keys(foods) as Picture[]).find((k) => new RegExp(`\\b${stem(k)}(e?s)?\\b`).test(text)) ?? 'box';
}
