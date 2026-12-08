import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { JumpReason } from "./JumpReason";

/** The text as a player reads it, without the markup of the little cards. */
function textOf(card: string, onto: string): string {
  const parse = (s: string) => ({
    suit: ({ h: "hearts", d: "diamonds", c: "clubs", s: "spades" } as const)[
      s.at(-1) as "h"
    ],
    rank: Number(s.slice(0, -1)) as 1,
  });
  return renderToStaticMarkup(
    <JumpReason card={parse(card)} onto={parse(onto)} />,
  )
    .replace(/<[^>]+>/g, "")
    .replace(/︎/g, "");
}

describe("JumpReason", () => {
  it("names the values between the two cards", () => {
    expect(textOf("10c", "4h")).toBe(" (op 4♥, met 5, 6, 7, 8 en 9 ertussen)");
    expect(textOf("2s", "12d")).toBe(" (op D♦, met H en A ertussen)");
  });

  it("says when it is the same suit, which always costs one card", () => {
    expect(textOf("9h", "2h")).toBe(" (op 2♥, hetzelfde symbool)");
  });

  it("says when nothing is between them", () => {
    expect(textOf("5s", "4h")).toBe(" (op 4♥, een ander symbool)");
  });
});
