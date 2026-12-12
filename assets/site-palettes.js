// Each palette supplies three dark surfaces and three brighter accent colours.
const palettes = [
  ['vibrant', 'Vibrant', '#111128', '#1c1a39', '#272149', '#c4b5fd', '#f9a8d4', '#a5f3fc'],
  ['ocean', 'Ocean', '#081a24', '#0f2633', '#153642', '#7dd3fc', '#b4c6ff', '#a7f3d0'],
  ['copper', 'Copper', '#171115', '#251922', '#34212e', '#fdba74', '#f9a8d4', '#fde68a'],
  ['aurora', 'Aurora', '#071b1b', '#0d2a28', '#123936', '#6ee7b7', '#67e8f9', '#c4b5fd'],
  ['royal', 'Royal Velvet', '#140c25', '#211536', '#321d4b', '#d8b4fe', '#c4b5fd', '#fcd34d'],
  ['saffron', 'Saffron', '#211405', '#33230b', '#413013', '#fbbf24', '#fdba74', '#fef3c7'],
  ['cherry', 'Cherry Blossom', '#250e1d', '#38152d', '#4a2340', '#f9a8d4', '#fda4af', '#f5d0fe'],
  ['glacier', 'Glacier', '#0c172a', '#14243b', '#20344e', '#93c5fd', '#bae6fd', '#e2e8f0'],
  ['lavender', 'Lavender Haze', '#17132d', '#252043', '#342c56', '#ddd6fe', '#c4b5fd', '#fbcfe8'],
  ['rainforest', 'Rainforest', '#0d1c13', '#182b1c', '#203b25', '#86efac', '#bef264', '#fde68a'],
  ['sapphire', 'Sapphire', '#0d122b', '#182449', '#233761', '#93c5fd', '#818cf8', '#a5f3fc'],
  ['mango', 'Mango Sunset', '#29130e', '#392118', '#492c1c', '#fdba74', '#fda4af', '#fde047'],
  ['peacock', 'Peacock', '#0a1924', '#132637', '#1b364b', '#5eead4', '#7dd3fc', '#c4b5fd'],
  ['graphite', 'Graphite', '#111419', '#1d222a', '#292f39', '#d4d4d8', '#94a3b8', '#bae6fd'],
  ['paper-gold', 'Ink & Gold', '#191612', '#27221c', '#382e20', '#f5e8c3', '#fcd34d', '#fdba74'],
  ['raspberry', 'Raspberry', '#230c22', '#351335', '#462144', '#f0abfc', '#f472b6', '#fed7aa'],
  ['mint', 'Fresh Mint', '#10231f', '#1a332b', '#234239', '#99f6e4', '#86efac', '#bbf7d0'],
  ['lagoon', 'Blue Lagoon', '#091e2f', '#142f46', '#1c4259', '#67e8f9', '#60a5fa', '#5eead4'],
  ['ember', 'Ember', '#291310', '#3b201b', '#4d2b25', '#fca5a5', '#fb923c', '#fde68a'],
  ['lunar', 'Lunar', '#171721', '#232333', '#303043', '#e2e8f0', '#a5b4fc', '#c4b5fd'],
  ['orchid', 'Orchid', '#21112a', '#311a41', '#432653', '#e9a8ff', '#f5b7d2', '#a5f3fc'],
  ['lime', 'Citrus', '#181c0a', '#262c13', '#353d1b', '#d9f99d', '#bef264', '#fde68a'],
  ['dusk', 'Desert Dusk', '#241528', '#33223c', '#423050', '#fdba74', '#e9a8ff', '#fda4af'],
  ['electric', 'Electric Iris', '#11132c', '#1f2348', '#2b315d', '#a5b4fc', '#67e8f9', '#f9a8d4'],
];

module.exports = palettes;
