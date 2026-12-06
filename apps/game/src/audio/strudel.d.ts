/**
 * The small part of Strudel (https://strudel.cc) that the music uses. The package ships no
 * types of its own.
 */
declare module "@strudel/web" {
  type Value = string | number | Pattern;

  /** A Strudel pattern: every method returns a new pattern, so they chain. */
  export interface Pattern {
    struct(value: Value): Pattern;
    mask(value: Value): Pattern;
    s(value: Value): Pattern;
    n(value: Value): Pattern;
    gain(value: Value): Pattern;
    velocity(value: Value): Pattern;
    pan(value: Value): Pattern;
    attack(value: Value): Pattern;
    decay(value: Value): Pattern;
    sustain(value: Value): Pattern;
    release(value: Value): Pattern;
    lpf(value: Value): Pattern;
    /** How far the low-pass opens at the start of a note, in octaves above `lpf`. */
    lpenv(value: Value): Pattern;
    lpdecay(value: Value): Pattern;
    lpsustain(value: Value): Pattern;
    hpf(value: Value): Pattern;
    /** Starts a note this many seconds late. */
    nudge(value: Value): Pattern;
    room(value: Value): Pattern;
    roomsize(value: Value): Pattern;
    swingBy(amount: number, divisions: number): Pattern;
    range(low: number, high: number): Pattern;
  }

  export interface Repl {
    setPattern(pattern: Pattern, autostart?: boolean): Promise<void>;
    setCps(cps: number): void;
    start(): void;
    stop(): void;
  }

  export function initStrudel(options?: {
    audioContext?: AudioContext;
    prebake?: () => Promise<unknown>;
  }): Promise<Repl>;
  export function initAudio(options?: object): Promise<void>;
  export function samples(
    map: string | Record<string, string[] | Record<string, string>>,
    baseUrl?: string,
  ): Promise<void>;
  export function getSuperdoughAudioController(): {
    output: { destinationGain: GainNode };
  };
  export function note(value: Value): Pattern;
  export function s(value: Value): Pattern;
  export function stack(...patterns: Pattern[]): Pattern;
  export const rand: Pattern;
}
