// The handwriting fonts. next/font only works in the browser build, so import
// this from code that is loaded on demand.
import {
  Architects_Daughter,
  Caveat,
  Dancing_Script,
  Gochi_Hand,
  Handlee,
  Homemade_Apple,
  Indie_Flower,
  Kalam,
  Patrick_Hand,
  Shadows_Into_Light,
} from "next/font/google";
import type { HandId } from "@/lib/exportFormat";

const kalam = Kalam({ weight: ["400", "700"], subsets: ["latin"], preload: false });
const caveat = Caveat({ subsets: ["latin"], preload: false });
const patrick = Patrick_Hand({ weight: "400", subsets: ["latin"], preload: false });
const indie = Indie_Flower({ weight: "400", subsets: ["latin"], preload: false });
const shadows = Shadows_Into_Light({ weight: "400", subsets: ["latin"], preload: false });
const handlee = Handlee({ weight: "400", subsets: ["latin"], preload: false });
const architect = Architects_Daughter({ weight: "400", subsets: ["latin"], preload: false });
const gochi = Gochi_Hand({ weight: "400", subsets: ["latin"], preload: false });
const dancing = Dancing_Script({ subsets: ["latin"], preload: false });
const apple = Homemade_Apple({ weight: "400", subsets: ["latin"], preload: false });

// Only the web font itself, without the Arial based fallback Next adds.
const family = (font: { style: { fontFamily: string } }) => `${font.style.fontFamily.split(",")[0]}, cursive`;

export const HANDS: Record<HandId, { label: string; family: string; scale: number }> = {
  kalam: { label: "Neat", family: family(kalam), scale: 1 },
  caveat: { label: "Quick", family: family(caveat), scale: 1.22 },
  patrick: { label: "Print", family: family(patrick), scale: 1.08 },
  indie: { label: "Round", family: family(indie), scale: 1.04 },
  shadows: { label: "Light", family: family(shadows), scale: 1.08 },
  handlee: { label: "Casual", family: family(handlee), scale: 1.02 },
  architect: { label: "Draft", family: family(architect), scale: 0.94 },
  gochi: { label: "Marker", family: family(gochi), scale: 1.08 },
  dancing: { label: "Cursive", family: family(dancing), scale: 1.12 },
  apple: { label: "Flowing", family: family(apple), scale: 0.8 },
};
