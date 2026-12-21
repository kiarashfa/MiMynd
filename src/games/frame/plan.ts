// Today's plan, as the exercise frame needs it. PlanRunner provides it through Svelte context;
// Setup and Result read it to draw the three segments and the Continue button.
import { getContext } from 'svelte';

export interface PlanInfo {
  /** The names of the exercises, in order. */
  readonly names: string[];
  /** The step now running, from 0. */
  readonly step: number;
}

export const PLAN_KEY = Symbol('mimynd-plan');

/** The plan the exercise is part of, or undefined when it runs on its own. */
export const usePlan = (): PlanInfo | undefined => getContext<PlanInfo | undefined>(PLAN_KEY);
