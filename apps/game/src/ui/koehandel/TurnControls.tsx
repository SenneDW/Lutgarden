import type { GameView, TradeOption } from "@lutgarden/koehandel";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useKoehandel } from "../../game/koehandel/store";
import { moneyTiles, pickedTotal } from "../../game/koehandel/tiles";
import { useMotion } from "../../game/motion";
import { Dots } from "../HudBits";
import { chalkboard, outlineButton, primaryButton } from "../styles";
import { BidControls } from "./BidControls";
import { MoneyPicker } from "./MoneyPicker";
import { Sentence } from "./Sentence";
import { type People, plain, sentence, the, toName } from "./sentences";
import { offerLabel, type Status, statusOf } from "./status";
import { TradePicker } from "./TradePicker";

/**
 * The board in the middle: whose turn it is and what is going on, with your own money beside
 * it. When you have to do something it turns cream, like the name tag of whoever's turn it is.
 */
function StatusBoard({ status, purse }: { status: Status; purse: number }) {
  const { headline, detail, waiting } = status;
  return (
    <div
      className={`flex max-w-2xl items-stretch transition-colors motion-reduce:transition-none ${
        waiting
          ? `${chalkboard} border-[5px] text-chalk`
          : "rounded-[14px] border-[5px] border-beermat bg-beermat text-maroon shadow-[inset_0_0_0_1.5px_rgb(110_47_34/0.55),0_4px_10px_rgb(0_0_0/0.45)]"
      }`}
    >
      <p
        aria-live="polite"
        className="flex min-h-12 min-w-0 flex-col justify-center px-3 py-1 text-center text-balance sm:px-4"
      >
        <span
          className={`text-[16px] leading-tight sm:text-[18px] ${waiting ? "font-chalk" : "font-bold"}`}
        >
          <Sentence parts={headline} />
          {waiting && <Dots />}
        </span>
        {detail.length > 0 && (
          <span
            className={`mt-0.5 text-[13.5px] leading-snug sm:text-[15px] ${waiting ? "text-chalk/85" : "text-ink"}`}
          >
            <Sentence parts={detail} />
          </span>
        )}
      </p>
      <p className="flex min-w-[4.5rem] shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-current/30 px-2.5 py-1">
        <span className="text-[11px] leading-tight whitespace-nowrap">
          Jouw geld
        </span>
        <span
          className={`text-xl leading-none sm:text-2xl ${waiting ? "font-chalk" : "font-bold tabular-nums lining-nums"}`}
        >
          {purse}
        </span>
      </p>
    </div>
  );
}

/** A button with a line under its label that says what it does with the money. */
function ChoiceButton({
  label,
  hint,
  onClick,
  primary = false,
  disabled = false,
}: {
  label: string;
  hint: string;
  onClick: () => void;
  primary?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${primary ? primaryButton : outlineButton} flex-col gap-0 px-4 py-1 leading-tight disabled:pointer-events-none disabled:opacity-50`}
    >
      {label} <span className="text-[13px] font-normal">{hint}</span>
    </button>
  );
}

/**
 * Keeps the keyboard at your buttons: when a step takes the button away that had the focus,
 * the focus goes to the buttons that came in its place. Focus elsewhere (a menu, the rules)
 * is left alone.
 */
function useStepFocus(step: string) {
  const ref = useRef<HTMLFieldSetElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a new step moves the focus.
  useEffect(() => {
    const focused = document.activeElement;
    if (focused && focused !== document.body) return;
    ref.current?.focus({ preventScroll: true });
  }, [step]);
  return ref;
}

/** What you can do now, on buttons; the money cards on the table can be clicked as well. */
function StepButtons({
  view,
  people,
  browsing,
  setBrowsing,
}: {
  view: GameView;
  people: People;
  browsing: boolean;
  setBrowsing: (browsing: boolean) => void;
}) {
  const act = useKoehandel((s) => s.act);
  const selected = useKoehandel((s) => s.selected);
  const trade = useKoehandel((s) => s.trade);
  const chooseTrade = useKoehandel((s) => s.chooseTrade);
  const o = view.options;
  const money = view.players[view.me]?.money ?? [];
  const total = pickedTotal(moneyTiles(money, selected));
  const count = selected.length;
  /** An offer is at least one card, unless there is no money at all. */
  const broke = money.length === 0;
  const canOffer = count > 0 || broke;
  const auctioned = (view.auction?.cards ?? []).map((c) => c.animal);
  const button = (
    label: string,
    onClick: () => void,
    { primary = true, disabled = false } = {},
  ) => (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${primary ? primaryButton : outlineButton} disabled:pointer-events-none disabled:opacity-50`}
    >
      {label}
    </button>
  );

  switch (o.kind) {
    case "wait":
      return null;
    case "choose": {
      if (trade) {
        const offer = () =>
          act({
            type: "trade",
            animal: trade.animal,
            target: trade.target,
            cardIds: selected,
          });
        return (
          <MoneyPicker money={money} selected={selected}>
            {button(offerLabel(count, broke, people, trade.target), offer, {
              disabled: !canOffer,
            })}
            {button("Terug", () => chooseTrade(null), { primary: false })}
          </MoneyPicker>
        );
      }
      if (browsing || !o.canAuction) {
        const pick = (option: TradeOption) => chooseTrade(option);
        return (
          <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
            <TradePicker
              view={view}
              people={people}
              trades={o.trades}
              onChoose={pick}
            />
            {o.canAuction &&
              button("Terug", () => setBrowsing(false), { primary: false })}
          </div>
        );
      }
      const two = view.quick && view.deck.length > 1;
      return (
        <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
          {button(
            two ? "Veil de 2 bovenste kaarten" : "Veil de bovenste kaart",
            () => act({ type: "auction" }),
          )}
          {o.trades.length > 0 &&
            button("Doe een koehandel", () => setBrowsing(true), {
              primary: false,
            })}
        </div>
      );
    }
    case "bid":
      return (
        <BidControls
          min={o.min}
          max={o.max}
          purse={money.reduce((sum, c) => sum + (c.value ?? 0), 0)}
          onBid={(amount) => act({ type: "bid", amount })}
          onPass={() => act({ type: "pass" })}
        />
      );
    case "decide": {
      const bidder = toName(people, o.bidder);
      const animals = plain(the(auctioned));
      return (
        <div className="flex flex-wrap justify-center gap-2 sm:gap-3">
          <ChoiceButton
            primary
            label={`Verkoop aan ${bidder}`}
            hint={`je krijgt ${o.amount} en geeft ${animals}`}
            onClick={() => act({ type: "sell" })}
          />
          <ChoiceButton
            label="Koop zelf"
            hint={`je betaalt ${bidder} ${o.amount} en houdt ${animals}`}
            disabled={!o.canBuy}
            onClick={() => act({ type: "buy" })}
          />
        </div>
      );
    }
    case "pay":
      return (
        <MoneyPicker money={money} selected={selected}>
          {button(
            total < o.amount
              ? `Nog ${o.amount - total} te weinig`
              : `Betaal ${total}`,
            () => act({ type: "pay", cardIds: selected }),
            { disabled: total < o.amount },
          )}
        </MoneyPicker>
      );
    case "respond":
      return (
        <MoneyPicker money={money} selected={selected}>
          {button("Neem het geld", () => act({ type: "accept" }), {
            primary: count === 0,
          })}
          {button(
            count > 0
              ? `Leg ${count} ${count === 1 ? "kaart" : "kaarten"} als tegenbod`
              : broke
                ? "Bied niets terug"
                : "Leg een tegenbod",
            () => act({ type: "counter", cardIds: selected }),
            { primary: count > 0, disabled: !canOffer },
          )}
        </MoneyPicker>
      );
    case "reoffer":
      return (
        <MoneyPicker money={money} selected={selected}>
          {button(
            offerLabel(count, broke, people, o.target),
            () => act({ type: "reoffer", cardIds: selected }),
            { disabled: !canOffer },
          )}
        </MoneyPicker>
      );
  }
}

/**
 * The status board and, when you have to act, your buttons. `clock` is the hourglass of a table
 * with other people: above the board on a phone, and beside it where there is room.
 */
export function TurnControls({
  view,
  people,
  counting,
  clock,
}: {
  view: GameView;
  people: People;
  /** The cards still have to show how a trade ends. */
  counting: boolean;
  clock?: ReactNode;
}) {
  const selected = useKoehandel((s) => s.selected);
  const trade = useKoehandel((s) => s.trade);
  const sending = useKoehandel((s) => s.sending);
  const chooseTrade = useKoehandel((s) => s.chooseTrade);
  const dealing = useMotion((s) => s.dealing);
  // Looking for a trade belongs to one turn: the next one starts with the first question.
  const [browsingAt, setBrowsingAt] = useState<number | null>(null);
  const browsing = browsingAt === view.turn;
  const setBrowsing = (on: boolean) => setBrowsingAt(on ? view.turn : null);

  const money = view.players[view.me]?.money ?? [];
  const purse = money.reduce((sum, c) => sum + (c.value ?? 0), 0);
  const kind = view.options.kind;
  const acting = !dealing && !counting && kind !== "wait";
  const step = `${view.turn}-${browsing}-${trade?.animal}-${trade?.target}-${acting}`;
  const ref = useStepFocus(step);

  const status: Status = dealing
    ? {
        headline: sentence("Het geld wordt uitgedeeld"),
        // Going on with a game deals the money you had.
        detail:
          view.log.length === 0 ? sentence("Iedereen begint met 90.") : [],
        waiting: true,
      }
    : counting
      ? {
          headline: sentence("Het geld wordt geteld"),
          detail: [],
          waiting: true,
        }
      : statusOf(view, people, {
          cards: selected.length,
          total: pickedTotal(moneyTiles(money, selected)),
          trade,
          browsing,
        });

  return (
    <>
      <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-3">
        {clock}
        <StatusBoard status={status} purse={purse} />
      </div>
      {acting && (
        <fieldset
          ref={ref}
          tabIndex={-1}
          disabled={sending}
          onKeyDown={(e) => {
            if (e.key !== "Escape" || kind !== "choose") return;
            if (trade) chooseTrade(null);
            else setBrowsing(false);
          }}
          className={`w-full min-w-0 outline-none ${sending ? "opacity-60" : ""}`}
        >
          <legend className="sr-only">Wat doe je?</legend>
          <div
            key={`${view.turn}-${browsing}-${trade?.animal}`}
            className="flex animate-fade-in justify-center"
          >
            <StepButtons
              view={view}
              people={people}
              browsing={browsing}
              setBrowsing={setBrowsing}
            />
          </div>
        </fieldset>
      )}
    </>
  );
}
