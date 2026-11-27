// turkey.js — the player: a plucky turkey called Gobbles. Physics, drawing and
// the jump / hide / dash moves live here and nowhere else.

export const GROUND_Y = 452;
export const TURKEY_X = 210;

export class Turkey {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = TURKEY_X;
    this.y = GROUND_Y;
    this.vy = 0;
    this.grounded = true;
    this.hiding = false;
    this.dashing = false;
    this.dashTime = 0;
    this.dashCooldown = 0;
    this.runPhase = 0;
    this.squash = 0;
    this.invulnerable = 0;
  }

  jump() {
    if (this.hiding) return false;
    if (!this.grounded) return false;
    this.vy = -560;
    this.grounded = false;
    this.squash = -0.25;
    return true;
  }

  startHide() {
    if (!this.grounded) return;
    this.hiding = true;
  }

  stopHide() {
    this.hiding = false;
  }

  dash() {
    if (this.dashCooldown > 0 || this.dashing) return false;
    this.dashing = true;
    this.dashTime = 0.28;
    this.dashCooldown = 1.6;
    return true;
  }

  update(dt, speed) {
    this.runPhase += dt * (this.dashing ? 26 : 14);
    if (this.squash < 0) this.squash = Math.min(0, this.squash + dt * 1.6);
    if (this.invulnerable > 0) this.invulnerable -= dt;
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      if (this.dashTime <= 0) this.dashing = false;
    }
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (!this.grounded) {
      this.vy += 1500 * dt;
      this.y += this.vy * dt;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.grounded = true;
        this.squash = 0.22;
      }
    } else if (this.squash > 0) {
      this.squash = Math.max(0, this.squash - dt * 1.4);
    }
    void speed;
  }

  // Bounding box used for collisions; smaller while hiding.
  bounds() {
    if (this.hiding) return { x: this.x - 26, y: this.y - 26, w: 52, h: 26 };
    return { x: this.x - 24, y: this.y - 58, w: 48, h: 58 };
  }

  draw(ctx, t) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const blink = this.invulnerable > 0 && Math.floor(t * 14) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.35;
    const squashY = 1 + this.squash;
    const squashX = 1 - this.squash * 0.6;
    ctx.scale(squashX, squashY);

    if (this.hiding) {
      // Crouched low, tucked into a bush: only the tail fan pokes out.
      this.drawTail(ctx, -14, -16, 0.7);
      ctx.fillStyle = '#7a4a21';
      ctx.beginPath();
      ctx.ellipse(0, -12, 30, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.ellipse(16, -20, 11, 9, -0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6c453';
      ctx.beginPath();
      ctx.arc(24, -26, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const legSwing = this.grounded ? Math.sin(this.runPhase) * 10 : 6;
    // Legs
    ctx.strokeStyle = '#e8862e';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -14);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(6, -14);
    ctx.lineTo(6 - legSwing, 0);
    ctx.stroke();
    // Tail fan
    this.drawTail(ctx, -20, -34, 1);
    // Body
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath();
    ctx.ellipse(0, -32, 26, 22, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b5a2b';
    ctx.beginPath();
    ctx.ellipse(2, -28, 20, 15, -0.15, 0, Math.PI * 2);
    ctx.fill();
    // Wing
    const wingFlap = this.grounded ? Math.sin(this.runPhase) * 3 : -8;
    ctx.fillStyle = '#5d3413';
    ctx.beginPath();
    ctx.ellipse(-4, -30 + wingFlap, 14, 9, -0.5, 0, Math.PI * 2);
    ctx.fill();
    // Neck + head
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(18, -44);
    ctx.quadraticCurveTo(26, -58, 24, -66);
    ctx.stroke();
    ctx.fillStyle = '#e8e0d0';
    ctx.beginPath();
    ctx.arc(24, -70, 11, 0, Math.PI * 2);
    ctx.fill();
    // Beak + wattle + eye
    ctx.fillStyle = '#f39c12';
    ctx.beginPath();
    ctx.moveTo(32, -72);
    ctx.lineTo(42, -68);
    ctx.lineTo(32, -65);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d62e2e';
    ctx.beginPath();
    ctx.ellipse(30, -62, 3.5, 6, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(27, -73, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Little red head tuft
    ctx.strokeStyle = '#d62e2e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(22, -80);
    ctx.lineTo(20, -86);
    ctx.moveTo(25, -81);
    ctx.lineTo(25, -87);
    ctx.stroke();
    ctx.restore();
  }

  drawTail(ctx, ox, oy, scale) {
    const colors = ['#a0522d', '#c97b2d', '#e8862e', '#8b4513', '#d2691e'];
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      ctx.save();
      ctx.rotate(a);
      ctx.fillStyle = colors[i];
      ctx.beginPath();
      ctx.ellipse(0, -22, 7, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f6d493';
      ctx.beginPath();
      ctx.ellipse(0, -38, 3.5, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
