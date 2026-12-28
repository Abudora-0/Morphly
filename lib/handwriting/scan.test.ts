import { describe, expect, it } from "vitest";
import { buildAlphabet } from "./alphabet";
import { findSquare, flatten, homography, orderCorners, readLetters, type Gray, type Point } from "./scan";
import { BASELINE, CHARS, CORNERS, MARKER, SHEET, cellOrigin } from "./sheet";

function blank(width: number, height: number): Gray {
  return { data: new Uint8Array(width * height).fill(230), width, height };
}

function fill(image: Gray, x: number, y: number, width: number, height: number, value = 20) {
  for (let row = y; row < y + height; row++) {
    image.data.fill(value, row * image.width + x, row * image.width + x + width);
  }
}

/** A sheet with a block of "ink" in the box of each given character. */
function sheet(written: Record<string, { width: number; height: number; drop?: number }>): Gray {
  const page = blank(SHEET.width, SHEET.height);
  for (const [x, y] of CORNERS) fill(page, x - MARKER / 2, y - MARKER / 2, MARKER, MARKER);
  for (const [char, { width, height, drop = 0 }] of Object.entries(written)) {
    const [x, y] = cellOrigin(CHARS.indexOf(char));
    fill(page, x + 40, y + BASELINE - height + drop, width, height);
  }
  return page;
}

describe("sheet", () => {
  it("has a box for every character, all on the page", () => {
    expect(new Set(CHARS).size).toBe(81);
    const [, y] = cellOrigin(CHARS.length - 1);
    expect(y + 157).toBeLessThan(SHEET.height);
  });
});

describe("reading a photo", () => {
  it("finds a square near the tap and none on bare paper", () => {
    const page = sheet({});
    const [x, y] = findSquare(page, [CORNERS[0][0] + 25, CORNERS[0][1] - 20])!;
    // Centres of pixel indexes, so half a pixel short of the drawn coordinate.
    expect(x).toBeCloseTo(CORNERS[0][0] - 0.5);
    expect(y).toBeCloseTo(CORNERS[0][1] - 0.5);
    expect(findSquare(page, [600, 100])).toBeNull();
  });

  it("orders corners tapped in any order", () => {
    const [a, b, c, d] = CORNERS;
    expect(orderCorners([c, a, d, b])).toEqual([a, b, c, d]);
  });

  it("maps one set of corners onto another", () => {
    const to: Point[] = CORNERS.map(([x, y]) => [x / 2 + 10, y / 2 + 20]);
    const [a, , c] = homography(CORNERS, to);
    expect(a).toBeCloseTo(0.5);
    expect(c).toBeCloseTo(10);
  });

  it("cuts out what was written, wherever the page sits in the photo", () => {
    const page = sheet({ a: { width: 20, height: 40 }, "7": { width: 16, height: 60 } });
    const photo = blank(SHEET.width + 200, SHEET.height + 200);
    for (let y = 0; y < SHEET.height; y++) {
      photo.data.set(page.data.subarray(y * SHEET.width, (y + 1) * SHEET.width), (y + 100) * photo.width + 100);
    }
    const letters = readLetters(flatten(photo, CORNERS.map(([x, y]) => [x + 100, y + 100])));

    expect(Object.keys(letters).sort()).toEqual(["7", "a"]);
    // One soft pixel is kept on every side.
    expect(letters.a).toMatchObject({ width: 22, height: 42, top: -41 });
  });

  it("ignores pale guides and dust", () => {
    const page = sheet({});
    const [x, y] = cellOrigin(0);
    fill(page, x + 8, y + BASELINE, 96, 2, 215);
    fill(page, x + 50, y + 60, 2, 2);
    expect(readLetters(page)).toEqual({});
  });
});

describe("buildAlphabet", () => {
  it("sets letters on the line, hangs tails and keeps every version", () => {
    const written = { a: { width: 20, height: 40, drop: 9 }, g: { width: 20, height: 60, drop: 29 }, "-": { width: 20, height: 4, drop: -11 } };
    const first = readLetters(sheet(written));
    const { letters, xHeight } = buildAlphabet([first, first]);

    expect(xHeight).toBe(42);
    expect(letters.get("a")).toHaveLength(2);
    expect(letters.get("a")![0].top).toBe(-42);
    expect(letters.get("g")![0].top).toBe(-42);
    // Written 11 above the line by someone who sits 9 below it.
    expect(letters.get("-")![0].top).toBe(-26);
  });
});
