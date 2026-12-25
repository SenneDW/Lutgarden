import type { Animal } from "@lutgarden/koehandel";
import {
  cowBust,
  cowHead,
  donkeyBust,
  donkeyHead,
  goatBust,
  goatHead,
  horseBust,
  horseHead,
  pigBust,
  pigHead,
} from "./art-big-animals";
import type { Pen } from "./art-kit";
import {
  catBust,
  catHead,
  dogBust,
  dogHead,
  gooseBust,
  gooseHead,
  roosterBust,
  roosterHead,
  sheepBust,
  sheepHead,
} from "./art-small-animals";

/** Where the middle of the head goes, and how large it is drawn. */
interface Place {
  x: number;
  y: number;
  scale: number;
}

export interface Portrait {
  /** The wall behind the animal. Each has its own, so a quartet is known by its colour. */
  wall: string;
  bust: (pen: Pen) => void;
  head: (pen: Pen) => void;
  /** On a card of 512 × 717. */
  card: Place;
  /** On an icon of 256 × 256. */
  icon: Place;
}

export const PORTRAITS: Record<Animal, Portrait> = {
  rooster: {
    wall: "#ecd9a0",
    bust: roosterBust,
    head: roosterHead,
    card: { x: 272, y: 340, scale: 1 },
    icon: { x: 151, y: 202, scale: 0.81 },
  },
  goose: {
    wall: "#a3c0cc",
    bust: gooseBust,
    head: gooseHead,
    card: { x: 260, y: 364, scale: 1 },
    icon: { x: 95, y: 244, scale: 0.79 },
  },
  cat: {
    wall: "#d9a945",
    bust: catBust,
    head: catHead,
    card: { x: 272, y: 348, scale: 1 },
    icon: { x: 128, y: 147, scale: 0.83 },
  },
  dog: {
    wall: "#bd7a70",
    bust: dogBust,
    head: dogHead,
    card: { x: 262, y: 338, scale: 1 },
    icon: { x: 128, y: 129, scale: 0.61 },
  },
  sheep: {
    wall: "#b3a0c4",
    bust: sheepBust,
    head: sheepHead,
    card: { x: 258, y: 342, scale: 1 },
    icon: { x: 128, y: 147, scale: 0.65 },
  },
  goat: {
    wall: "#a07f61",
    bust: goatBust,
    head: goatHead,
    card: { x: 270, y: 344, scale: 1 },
    icon: { x: 128, y: 125, scale: 0.62 },
  },
  donkey: {
    wall: "#db9560",
    bust: donkeyBust,
    head: donkeyHead,
    card: { x: 260, y: 350, scale: 1 },
    icon: { x: 111, y: 152, scale: 0.53 },
  },
  pig: {
    wall: "#6b9c95",
    bust: pigBust,
    head: pigHead,
    card: { x: 262, y: 338, scale: 1 },
    icon: { x: 128, y: 160, scale: 0.62 },
  },
  cow: {
    wall: "#97b86f",
    bust: cowBust,
    head: cowHead,
    card: { x: 268, y: 340, scale: 1 },
    icon: { x: 128, y: 146, scale: 0.6 },
  },
  horse: {
    wall: "#5d7aa6",
    bust: horseBust,
    head: horseHead,
    card: { x: 266, y: 344, scale: 1 },
    icon: { x: 138, y: 175, scale: 0.56 },
  },
};
