import type { FirmwareFileRole } from "@/entities/Release";

import type { FlashFailure } from "./errors.ts";
import type { FlashPlan, FlashStepId } from "./plan.ts";

export type StepStatus = "pending" | "active" | "done";

export interface ImageProgress {
  role: FirmwareFileRole;
  name: string;
  written: number;
  total: number;
}

export interface FlashOutcome {
  chip: string;
  /** "written": the board had no device info and got a new one. */
  deviceInfo: "kept" | "written";
}

export interface FlashState {
  status: "idle" | "running" | "waitingForPort" | "done" | "failed";
  plan: FlashPlan | null;
  steps: Partial<Record<FlashStepId, StepStatus>>;
  images: ImageProgress[];
  outcome: FlashOutcome | null;
  failure: FlashFailure | null;
  log: string[];
}

export type FlashEvent =
  | { type: "started"; plan: FlashPlan }
  | { type: "step"; step: FlashStepId }
  | { type: "progress"; index: number; written: number; total: number }
  | { type: "waitingForPort" }
  | { type: "portPicked" }
  | { type: "log"; line: string }
  | { type: "finished"; outcome: FlashOutcome }
  | { type: "failed"; failure: FlashFailure }
  | { type: "reset" };

export const initialFlashState: FlashState = {
  status: "idle",
  plan: null,
  steps: {},
  images: [],
  outcome: null,
  failure: null,
  log: [],
};

const MAX_LOG_LINES = 400;

/** Marks `step` active and every step before it in the plan done. */
const advance = (state: FlashState, step: FlashStepId): FlashState => {
  const order = state.plan?.steps ?? [];
  const index = order.indexOf(step);
  if (index < 0) return state;
  const steps = { ...state.steps };
  order.forEach((id, i) => {
    if (i < index) steps[id] = "done";
  });
  steps[step] = "active";
  return { ...state, steps };
};

export const flashReducer = (
  state: FlashState,
  event: FlashEvent,
): FlashState => {
  switch (event.type) {
    case "started":
      return {
        ...initialFlashState,
        status: "running",
        plan: event.plan,
        steps: Object.fromEntries(
          event.plan.steps.map((id) => [id, "pending"]),
        ),
        images: event.plan.images.map(({ role, name, size }) => ({
          role,
          name,
          written: 0,
          total: size,
        })),
      };
    case "step":
      return advance(state, event.step);
    case "progress":
      return {
        ...state,
        images: state.images.map((image, index) =>
          index === event.index
            ? { ...image, written: event.written, total: event.total }
            : image,
        ),
      };
    case "waitingForPort":
      return { ...state, status: "waitingForPort" };
    case "portPicked":
      return { ...state, status: "running" };
    case "log":
      return {
        ...state,
        log: [...state.log, event.line].slice(-MAX_LOG_LINES),
      };
    case "finished": {
      const steps = { ...state.steps };
      for (const id of state.plan?.steps ?? []) steps[id] = "done";
      return { ...state, status: "done", steps, outcome: event.outcome };
    }
    case "failed":
      return {
        ...state,
        status: "failed",
        failure: event.failure,
        log: [...state.log, event.failure.detail].slice(-MAX_LOG_LINES),
      };
    case "reset":
      return initialFlashState;
  }
};
