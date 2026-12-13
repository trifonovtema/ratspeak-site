import { addLines, addOutput, emptyLog, type LogState } from "./logModel.ts";

/** What the features write to the log with. */
export interface BoardLog {
  /** One line of the site's own (a newline inside makes several). */
  line: (text: string) => void;
  /** A failure; opens the log so the user sees what happened. */
  error: (text: string) => void;
  /** esptool's terminal output, in the pieces it comes in. */
  output: (chunk: string) => void;
  /** Opens the log: a flash starts and is worth watching. */
  show: () => void;
  /** Folds it away: a flash finished well (the user can open it again). */
  fold: () => void;
  clear: () => void;
}

export interface BoardLogSnapshot extends LogState {
  /** Whether the log panel is open; the user's toggle and show/fold/error set it. */
  open: boolean;
}

/**
 * The page session's log, outside React so that every line does not
 * re-render the features that write it; the panel subscribes with
 * useSyncExternalStore. `now` is injectable for tests.
 */
export class BoardLogStore implements BoardLog {
  private snapshot: BoardLogSnapshot = { ...emptyLog, open: false };
  private readonly listeners = new Set<() => void>();
  private readonly now: () => number;

  constructor(now: () => number = Date.now) {
    this.now = now;
  }

  readonly getSnapshot = (): BoardLogSnapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private set(next: BoardLogSnapshot) {
    if (next === this.snapshot) return;
    this.snapshot = next;
    for (const listener of this.listeners) listener();
  }

  readonly line = (text: string) =>
    this.set(addLines(this.snapshot, text, "info", this.now()));

  readonly error = (text: string) =>
    this.set({
      ...addLines(this.snapshot, text, "error", this.now()),
      open: true,
    });

  readonly output = (chunk: string) =>
    this.set(addOutput(this.snapshot, chunk, this.now()));

  readonly setOpen = (open: boolean) => {
    if (open !== this.snapshot.open) this.set({ ...this.snapshot, open });
  };

  readonly show = () => this.setOpen(true);

  readonly fold = () => this.setOpen(false);

  readonly clear = () => this.set({ ...emptyLog, open: this.snapshot.open });
}
