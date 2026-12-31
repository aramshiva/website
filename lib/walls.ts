export const WALLS = {
  sage: "#b7c4bd",
  green: "#173b31",
  blue: "#8fb6c4",
  clay: "#dba99b",
  mustard: "#ecd27a",
  brick: "#a03d28",
  plum: "#4b2740",
} as const;
export type Wall = keyof typeof WALLS;

export const GUEST_WALLS = ["mustard", "sage", "blue", "green", "brick", "plum"] as const satisfies Wall[];

export const isDark = (wall: Wall) => wall === "green" || wall === "brick" || wall === "plum";
