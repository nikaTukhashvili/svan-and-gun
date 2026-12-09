/**
 * Dash (GDD: Controls > Dash): a short burst of speed in the direction the player is moving (or
 * aiming, when standing still), with a cooldown. While dashing the player ignores hits, so a
 * well-timed dash goes through an enemy, a projectile or a boss slam.
 *
 * Pure rule: the scene feeds it input and delta and moves the body with `dirX/dirY × speed`.
 */
export interface DashOptions {
  /** Distance covered by one dash (any length unit; `speed` comes out in the same unit per second). */
  distance: number;
  durationSec: number;
  /** Counted from the start of the dash. */
  cooldownSec: number;
}

export class Dash {
  /** Seconds of dash left (0 = not dashing). */
  activeLeft = 0;
  /** Seconds until the next dash is allowed. */
  cooldownLeft = 0;
  dirX = 0;
  dirY = 0;

  constructor(private readonly opts: DashOptions) {}

  get active(): boolean {
    return this.activeLeft > 0;
  }

  get ready(): boolean {
    return this.activeLeft <= 0 && this.cooldownLeft <= 0;
  }

  /** 0 right after a dash, 1 when ready (for the HUD). */
  get readiness(): number {
    if (this.opts.cooldownSec <= 0) return 1;
    return 1 - Math.min(1, this.cooldownLeft / this.opts.cooldownSec);
  }

  /** Speed while dashing: distance over duration. */
  get speed(): number {
    return this.opts.distance / this.opts.durationSec;
  }

  /**
   * Start a dash if ready. Direction: the move input, or the aim angle when standing still.
   * Returns true if a dash started.
   */
  tryStart(moveX: number, moveY: number, aimAngle: number): boolean {
    if (!this.ready) return false;
    const len = Math.hypot(moveX, moveY);
    if (len > 1e-6) {
      this.dirX = moveX / len;
      this.dirY = moveY / len;
    } else {
      this.dirX = Math.cos(aimAngle);
      this.dirY = Math.sin(aimAngle);
    }
    this.activeLeft = this.opts.durationSec;
    this.cooldownLeft = this.opts.cooldownSec;
    return true;
  }

  update(dt: number): void {
    if (this.activeLeft > 0) this.activeLeft = Math.max(0, this.activeLeft - dt);
    if (this.cooldownLeft > 0) this.cooldownLeft = Math.max(0, this.cooldownLeft - dt);
  }

  /** Cancel a running dash (e.g. a modal screen opened or the run ended). */
  stop(): void {
    this.activeLeft = 0;
  }
}
