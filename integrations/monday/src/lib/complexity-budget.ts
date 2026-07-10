import { childLogger } from "../lib/logger.js";

const log = childLogger("complexity-budget");

export class ComplexityBudgetTracker {
  private budget: number;
  private used = 0;
  private resetAt: number;

  constructor() {
    this.budget = Number(process.env.MONDAY_COMPLEXITY_BUDGET_PER_MINUTE ?? 5_000_000);
    this.resetAt = Date.now() + Number(process.env.MONDAY_COMPLEXITY_RESET_MS ?? 60_000);
  }

  private maybeReset() {
    if (Date.now() >= this.resetAt) {
      this.used = 0;
      this.resetAt = Date.now() + Number(process.env.MONDAY_COMPLEXITY_RESET_MS ?? 60_000);
      log.debug("Complexity budget reset");
    }
  }

  canSpend(cost: number): boolean {
    this.maybeReset();
    return this.used + cost <= this.budget;
  }

  spend(cost: number): void {
    this.maybeReset();
    if (!this.canSpend(cost)) {
      throw new Error(`monday.com complexity budget exceeded (used: ${this.used}, cost: ${cost}, budget: ${this.budget})`);
    }
    this.used += cost;
    log.debug({ used: this.used, cost, remaining: this.budget - this.used }, "Complexity spent");
  }

  getStatus() {
    this.maybeReset();
    return { budget: this.budget, used: this.used, remaining: this.budget - this.used, resets_at: new Date(this.resetAt).toISOString() };
  }
}

export const complexityBudget = new ComplexityBudgetTracker();
