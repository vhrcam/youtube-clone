export type Sticker = { id: string; emoji: string; label: string; price: number };

export const STICKERS: Sticker[] = [
  { id: "wave", emoji: "👋", label: "Waving hand", price: 100 },
  { id: "clap", emoji: "👏", label: "Clapping hands", price: 100 },
  { id: "heart", emoji: "❤️", label: "Red heart", price: 200 },
  { id: "laugh", emoji: "😂", label: "Laughing", price: 200 },
  { id: "fire", emoji: "🔥", label: "Fire", price: 200 },
  { id: "party", emoji: "🎉", label: "Party popper", price: 500 },
  { id: "rocket", emoji: "🚀", label: "Rocket", price: 500 },
  { id: "star", emoji: "🌟", label: "Glowing star", price: 500 },
  { id: "trophy", emoji: "🏆", label: "Trophy", price: 1000 },
  { id: "crown", emoji: "👑", label: "Crown", price: 1000 },
  { id: "gem", emoji: "💎", label: "Gem", price: 2000 },
  { id: "fireworks", emoji: "🎆", label: "Fireworks", price: 5000 },
];

export const stickerById = (id: string | undefined) => STICKERS.find((s) => s.id === id) ?? null;
