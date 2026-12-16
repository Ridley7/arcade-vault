// Recortes de public/games/snake/fruits.png (copia de references/snake-assets/fruits.png).
// Los nombres describen el dibujo: casi todos los de references/snake-assets/sprites.js no coinciden.

export interface FruitSprite {
  name: string;
  sx: number;
  sy: number;
  sw: number;
  sh: number;
}

const FRUITS_URL = "/games/snake/fruits.png";

// Todos en la fila de pixel art: y = 136–295
const fruit = (name: string, sx: number, sw: number): FruitSprite => ({ name, sx, sy: 136, sw, sh: 160 });

// FRUIT_COUNT de rules.ts debe coincidir con su longitud
export const FRUIT_SPRITES: readonly FruitSprite[] = [
  fruit("apple", 34, 110),
  fruit("banana", 186, 150),
  fruit("pineapple", 378, 110),
  fruit("grape", 540, 130),
  fruit("pumpkin", 712, 130),
  fruit("turnip", 894, 110),
  fruit("eggplant", 1066, 110),
  fruit("strawberry", 1228, 130),
  fruit("cherry", 1400, 130),
  fruit("carrot", 1582, 110),
  fruit("mushroom", 1734, 150),
  fruit("broccoli", 1906, 150),
  fruit("watermelon", 2068, 170),
  fruit("pepper", 2250, 140),
  fruit("kiwi", 2432, 130),
  fruit("lemon", 2604, 130),
  fruit("orange", 2786, 110),
  fruit("peach", 2948, 130),
  fruit("peanut", 3110, 150),
  fruit("raspberry", 3302, 110),
  fruit("tomato", 3454, 150),
  fruit("bowl", 3637, 130),
];

// La imagen es de quien la pide: aquí no se guarda ninguna referencia
export function loadFruits(onLoad: () => void, onError: () => void): HTMLImageElement {
  const image = new Image();
  image.onload = onLoad;
  image.onerror = onError;
  image.src = FRUITS_URL;
  return image;
}
