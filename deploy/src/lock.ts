export type DeployLockState = "idle" | "held";

export class DeployLock {
  #state: DeployLockState = "idle";
  #holder: string | null = null;

  tryAcquire(holder: string): boolean {
    if (this.#state === "held") return false;
    this.#state = "held";
    this.#holder = holder;
    return true;
  }

  release(holder: string): boolean {
    if (this.#state !== "held" || this.#holder !== holder) return false;
    this.#state = "idle";
    this.#holder = null;
    return true;
  }

  get state(): DeployLockState {
    return this.#state;
  }

  get holder(): string | null {
    return this.#holder;
  }
}