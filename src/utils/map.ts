// Seedable Pseudo-Random Number Generator (LCG)
class Random {
  private seed: number;

  constructor(seed: number) {
    this.seed = seed;
  }

  next(): number {
    const x = Math.sin(this.seed++) * 10000;
    return x - Math.floor(x);
  }

  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min)) + min;
  }
}

export type TileType = 
  | "deep_water" 
  | "water" 
  | "sand" 
  | "grass" 
  | "forest" 
  | "mountain"
  | "lava"
  | "skull_rock"
  | "ice"
  | "snow"
  | "poison_bog"
  | "jungle_foliage"
  | "biolum_coral"
  | "abyssal_trench"
  | "lightning_reef";

export type BiomeType = "tropical" | "arctic" | "jungle" | "haunted" | "volcano" | "atlantis" | "storm";

export interface MapData {
  tiles: TileType[][];
  width: number;
  height: number;
  biome: BiomeType;
}

export function generateIslandMap(seed: number, biome: BiomeType = "tropical", width = 32, height = 32): MapData {
  const rng = new Random(seed);
  const tiles: TileType[][] = [];

  const centerX = width / 2;
  const centerY = height / 2;
  const maxDist = Math.hypot(centerX, centerY);

  for (let y = 0; y < height; y++) {
    const row: TileType[] = [];
    for (let x = 0; x < width; x++) {
      const dist = Math.hypot(x - centerX, y - centerY);
      const normalizedDist = dist / maxDist;

      const noise = (rng.next() * 0.25) + (Math.sin(x * 0.25) * Math.cos(y * 0.25) * 0.18);
      const heightVal = 1.0 - normalizedDist + noise;

      let type: TileType = "deep_water";
      
      // Force center spawn zone (radius 2) to be passable so players never get stuck in walls/lava
      const isSpawnZone = Math.abs(x - centerX) <= 2 && Math.abs(y - centerY) <= 2;
      
      if (heightVal > 0.72) {
        const roll = rng.next();
        if (isSpawnZone) {
          type = biome === "arctic" ? "snow" : biome === "atlantis" ? "sand" : "grass";
        } else if (biome === "volcano" && roll > 0.75) {
          type = "lava";
        } else if (biome === "haunted" && roll > 0.78) {
          type = "skull_rock";
        } else if (biome === "jungle" && roll > 0.75) {
          type = "poison_bog";
        } else if (biome === "arctic" && roll > 0.75) {
          type = "ice";
        } else if (biome === "atlantis" && roll > 0.75) {
          type = "biolum_coral";
        } else if (biome === "storm" && roll > 0.75) {
          type = "lightning_reef";
        } else if (roll > 0.85) {
          type = "mountain";
        } else if (roll > 0.58) {
          type = biome === "jungle" ? "jungle_foliage" : "forest";
        } else {
          type = biome === "arctic" ? "snow" : "grass";
        }
      } else if (heightVal > 0.48) {
        type = biome === "arctic" ? "snow" : biome === "atlantis" ? "biolum_coral" : "grass";
        if (isSpawnZone && type === "biolum_coral") type = "sand";
      } else if (heightVal > 0.38) {
        type = biome === "arctic" ? "ice" : "sand";
      } else if (heightVal > 0.22) {
        type = biome === "atlantis" ? "abyssal_trench" : "water";
        if (isSpawnZone) type = "sand";
      } else {
        type = biome === "atlantis" ? "abyssal_trench" : "deep_water";
        if (isSpawnZone) type = "sand";
      }

      row.push(type);
    }
    tiles.push(row);
  }

  // Smooth map features slightly
  for (let i = 0; i < 2; i++) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const neighbors = [
          tiles[y-1][x], tiles[y+1][x], tiles[y][x-1], tiles[y][x+1]
        ];
        const grassCount = neighbors.filter(t => t === "grass" || t === "snow").length;
        const forestCount = neighbors.filter(t => t === "forest" || t === "jungle_foliage").length;

        if (tiles[y][x] === "grass" && forestCount >= 3) {
          tiles[y][x] = biome === "jungle" ? "jungle_foliage" : "forest";
        } else if (tiles[y][x] === "forest" && grassCount >= 3) {
          tiles[y][x] = biome === "arctic" ? "snow" : "grass";
        }
      }
    }
  }

  return { tiles, width, height, biome };
}
