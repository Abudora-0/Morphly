// The handwriting fonts. next/font only works in the browser build, so import
// this from code that is loaded on demand.
import {
  Architects_Daughter,
  Caveat,
  Cedarville_Cursive,
  Dancing_Script,
  Gochi_Hand,
  Handlee,
  Homemade_Apple,
  Indie_Flower,
  Kalam,
  La_Belle_Aurore,
  Mynerve,
  Nothing_You_Could_Do,
  Over_the_Rainbow,
  Patrick_Hand,
  Reenie_Beanie,
  Shadows_Into_Light,
  Waiting_for_the_Sunrise,
  Zeyada,
} from "next/font/google";
import type { BuiltInHand } from "@/lib/exportFormat";

const nothing = Nothing_You_Could_Do({ weight: "400", subsets: ["latin"], preload: false });
const reenie = Reenie_Beanie({ weight: "400", subsets: ["latin"], preload: false });
const zeyada = Zeyada({ weight: "400", subsets: ["latin"], preload: false });
const cedarville = Cedarville_Cursive({ weight: "400", subsets: ["latin"], preload: false });
const aurore = La_Belle_Aurore({ weight: "400", subsets: ["latin"], preload: false });
const sunrise = Waiting_for_the_Sunrise({ weight: "400", subsets: ["latin"], preload: false });
const mynerve = Mynerve({ weight: "400", subsets: ["latin"], preload: false });
const rainbow = Over_the_Rainbow({ weight: "400", subsets: ["latin"], preload: false });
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

type Hand = {
  label: string;
  family: string;
  /** Evens out how large the hands look. */
  scale: number;
  /** Letters that touch are drawn a word at a time. */
  joined?: boolean;
};

export const HANDS: Record<BuiltInHand, Hand> = {
  nothing: { label: "Daily", family: family(nothing), scale: 1.14 },
  reenie: { label: "Scribble", family: family(reenie), scale: 1.3 },
  zeyada: { label: "Loose", family: family(zeyada), scale: 1.25, joined: true },
  cedarville: { label: "Diary", family: family(cedarville), scale: 1.08, joined: true },
  aurore: { label: "Letter", family: family(aurore), scale: 1.12, joined: true },
  sunrise: { label: "Slim", family: family(sunrise), scale: 1.12 },
  mynerve: { label: "Student", family: family(mynerve), scale: 1.1 },
  rainbow: { label: "Airy", family: family(rainbow), scale: 0.92 },
  kalam: { label: "Neat", family: family(kalam), scale: 1 },
  caveat: { label: "Quick", family: family(caveat), scale: 1.22 },
  patrick: { label: "Print", family: family(patrick), scale: 1.08 },
  indie: { label: "Round", family: family(indie), scale: 1.04 },
  shadows: { label: "Light", family: family(shadows), scale: 1.08 },
  handlee: { label: "Casual", family: family(handlee), scale: 1.02 },
  architect: { label: "Draft", family: family(architect), scale: 0.94 },
  gochi: { label: "Marker", family: family(gochi), scale: 1.08 },
  dancing: { label: "Cursive", family: family(dancing), scale: 1.12, joined: true },
  apple: { label: "Flowing", family: family(apple), scale: 0.8, joined: true },
};
