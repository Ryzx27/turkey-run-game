// farmer.js — Farmer Bram, who chases the turkey, searches the bushes when he
// loses sight of it, and corners it when he gets close. His gap to the turkey
// is the real danger meter: when it hits zero, the turkey is caught.

export class Farmer {
  constructor() {
    this.reset();
  }

  reset() {
    this.gap = 150; // pixels behind the turkey's x
    this.state = 'chase'; // 'chase' | 'search' | 'corner'
    this.searchTime = 0;
    this.runPhase = 0;
    this.suspicion = 0; // 0..1, shown as "!" when he spots the turkey
  }

  get x() {
    return 210 - this.gap;
  }

  // dt seconds; playerSpeed px/s; hiding true while the turkey is in a bush.
  update(dt, playerSpeed, hiding, obstacleNear) {
    this.runPhase += dt * 12;
    if (this.state === 'search') {
      this.searchTime -= dt;
      this.gap = Math.max(this.gap, 60);
      if (this.searchTime <= 0) {
        this.state = 'chase';
        this.suspicion = 0.4;
      }
      return;
    }
    if (hiding) {
      // He loses the trail, stops and peers into the bushes.
      this.state = 'search';
      this.searchTime = 1.6;
      this.suspicion = 1;
      return;
    }
    // He is always a little slower than the turkey at full speed, but every
    // stumble lets him close in — and he sprints when the turkey is hurt.
    const baseClose = 4 + (obstacleNear ? 10 : 0);
    this.gap -= baseClose * dt;
    this.gap += (playerSpeed - 300) * 0.045 * dt;
    if (this.gap < 95) {
      this.state = 'corner';
      this.suspicion = 1;
    } else if (this.state === 'corner' && this.gap > 130) {
      this.state = 'chase';
      this.suspicion = 0.4;
    }
    this.gap = Math.max(0, Math.min(260, this.gap));
  }

  // Called when the turkey stumbles: he lunges forward.
  lunge(amount) {
    this.gap = Math.max(0, this.gap - amount);
    this.suspicion = 1;
  }
  // Called when the turkey grabs corn or dashes: it slips a little further away.
  slipAway(amount) {
    this.gap = Math.min(260, this.gap + amount);
  }

  get caught() {
    return this.gap <= 0;
  }

  draw(ctx, groundY, t) {
    const x = this.x;
    if (x < -80) return;
    ctx.save();
    ctx.translate(x, groundY);
    const legSwing = Math.sin(this.runPhase) * 11;
    const angry = this.state === 'corner';
    // Legs (overalls)
    ctx.strokeStyle = '#2e4a7a';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -30);
    ctx.lineTo(-6 + legSwing, 0);
    ctx.moveTo(6, -30);
    ctx.lineTo(6 - legSwing, 0);
    ctx.stroke();
    // Body: red plaid shirt
    ctx.fillStyle = '#b8322a';
    ctx.beginPath();
    ctx.ellipse(0, -48, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a1f1a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -52);
    ctx.lineTo(16, -52);
    ctx.moveTo(-18, -42);
    ctx.lineTo(18, -42);
    ctx.stroke();
    // Overalls straps
    ctx.strokeStyle = '#2e4a7a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-10, -66);
    ctx.lineTo(-8, -46);
    ctx.moveTo(10, -66);
    ctx.lineTo(8, -46);
    ctx.stroke();
    // Arm reaching forward + pitchfork
    const reach = angry ? 14 : 8;
    ctx.strokeStyle = '#e8b07a';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(8, -56);
    ctx.lineTo(24 + reach, -48);
    ctx.stroke();
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(28 + reach, -78);
    ctx.lineTo(28 + reach, -28);
    ctx.stroke();
    ctx.strokeStyle = '#c0c0c0';
    ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(28 + reach + i * 6, -78);
      ctx.lineTo(28 + reach + i * 6, -90);
      ctx.stroke();
    }
    // Head + straw hat
    ctx.fillStyle = '#f0c08a';
    ctx.beginPath();
    ctx.arc(2, -78, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8c96a';
    ctx.beginPath();
    ctx.ellipse(2, -86, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#d9b45a';
    ctx.beginPath();
    ctx.ellipse(2, -90, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // Moustache + angry eyes
    ctx.fillStyle = '#5d3413';
    ctx.fillRect(-2, -74, 12, 3);
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(6, -80, 1.8, 0, Math.PI * 2);
    ctx.arc(12, -80, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (angry) {
      ctx.strokeStyle = '#1a1a1a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(3, -84);
      ctx.lineTo(9, -82);
      ctx.moveTo(15, -84);
      ctx.lineTo(9, -82);
      ctx.stroke();
    }
    // "!" when he has spotted the turkey
    if (this.suspicion > 0.6) {
      const bob = Math.sin(t * 6) * 3;
      ctx.fillStyle = '#ffdf2e';
      ctx.strokeStyle = '#7a1f1a';
      ctx.lineWidth = 3;
      ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText('!', 2, -116 + bob);
      ctx.fillText('!', 2, -116 + bob);
    }
    ctx.restore();
  }
}
