// Physics simulation for ball and players

import { FIELD, BALL, PLAYER } from './config.js';
import { Vec2, clamp, normalizeAngle, angleDiff } from './math.js';

const _tmp = Vec2.create();
const _tmp2 = Vec2.create();

/** Ball physics */
export class Ball {
  constructor() {
    this.pos = Vec2.create(FIELD.width / 2, FIELD.height / 2);
    this.vel = Vec2.create(0, 0);
    this.radius = BALL.radius;
    this.inPlay = true;
    this.lastTouch = null; // { team: 'home'|'away', playerId, time }
    this.possession = null; // player id who has possession
    this.possessionTimer = 0;
  }

  reset(kickOffTeam = 'home') {
    this.pos.x = FIELD.width / 2;
    this.pos.y = FIELD.height / 2;
    this.vel.x = 0;
    this.vel.y = 0;
    this.inPlay = true;
    this.lastTouch = null;
    this.possession = null;
    this.possessionTimer = 0;
  }

  update(dt) {
    if (!this.inPlay) return;

    // Apply air friction
    this.vel.x *= Math.pow(BALL.airFriction, dt * 60);
    this.vel.y *= Math.pow(BALL.airFriction, dt * 60);

    // Update position
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    // Clamp to max speed
    const speed = Vec2.length(this.vel);
    if (speed > BALL.maxSpeed) {
      const scale = BALL.maxSpeed / speed;
      this.vel.x *= scale;
      this.vel.y *= scale;
    }

    // Pitch boundary collision
    this.handlePitchBounds();

    // Goal detection
    return this.checkGoals();
  }

  handlePitchBounds() {
    const pitch = FIELD.pitch;
    const r = this.radius;

    // Left and right walls (goals handled separately)
    if (this.pos.x - r < pitch.x) {
      // Left side - check if in goal area
      const goalY = FIELD.height / 2;
      const goalHalfH = FIELD.goal.height / 2;
      if (this.pos.y < goalY - goalHalfH || this.pos.y > goalY + goalHalfH) {
        this.pos.x = pitch.x + r;
        this.vel.x *= -BALL.restitution;
      }
    }
    if (this.pos.x + r > pitch.x + pitch.w) {
      const goalY = FIELD.height / 2;
      const goalHalfH = FIELD.goal.height / 2;
      if (this.pos.y < goalY - goalHalfH || this.pos.y > goalY + goalHalfH) {
        this.pos.x = pitch.x + pitch.w - r;
        this.vel.x *= -BALL.restitution;
      }
    }

    // Top and bottom walls
    if (this.pos.y - r < pitch.y) {
      this.pos.y = pitch.y + r;
      this.vel.y *= -BALL.restitution;
    }
    if (this.pos.y + r > pitch.y + pitch.h) {
      this.pos.y = pitch.y + pitch.h - r;
      this.vel.y *= -BALL.restitution;
    }
  }

  checkGoals() {
    const goalY = FIELD.height / 2;
    const goalHalfH = FIELD.goal.height / 2;
    const goalLeft = FIELD.pitch.x;
    const goalRight = FIELD.pitch.x + FIELD.pitch.w;

    // Left goal (away team scores)
    if (this.pos.x - this.radius < goalLeft &&
        this.pos.y > goalY - goalHalfH &&
        this.pos.y < goalY + goalHalfH) {
      return { team: 'away', pos: Vec2.copy(this.pos) };
    }

    // Right goal (home team scores)
    if (this.pos.x + this.radius > goalRight &&
        this.pos.y > goalY - goalHalfH &&
        this.pos.y < goalY + goalHalfH) {
      return { team: 'home', pos: Vec2.copy(this.pos) };
    }

    return null;
  }

  /** Kick the ball */
  kick(power, direction, kicker) {
    this.vel.x = direction.x * power;
    this.vel.y = direction.y * power;
    this.possession = null;
    this.lastTouch = { team: kicker.team, playerId: kicker.id, time: 0 };
    this.possessionTimer = 0;
  }

  /** Set possession */
  setPossession(player) {
    this.possession = player.id;
    this.possessionTimer = 0;
    this.lastTouch = { team: player.team, playerId: player.id, time: 0 };
  }

  /** Update possession timer */
  updatePossession(dt) {
    if (this.possession !== null) {
      this.possessionTimer += dt;
    }
  }
}

/** Player physics and state */
export class Player {
  constructor(id, team, role, startPos) {
    this.id = id;
    this.team = team; // 'home' or 'away'
    this.role = role; // 'GK', 'CB', 'LB', 'RB', 'CM', 'LM', 'RM', 'ST', 'CF'
    this.pos = Vec2.copy(startPos);
    this.vel = Vec2.create(0, 0);
    this.angle = 0; // facing direction
    this.targetAngle = 0;

    // State
    this.stamina = PLAYER.maxStamina;
    this.isSprinting = false;
    this.kickCooldown = 0;
    this.controlled = false;
    this.active = true; // on pitch

    // Assignment
    this.homePos = Vec2.copy(startPos); // formation position
    this.assignment = null; // 'attack', 'defend', 'support', 'mark', 'intercept'
    this.markTarget = null; // player id being marked

    // AI
    this.aiTimer = 0;
    this.decision = null;
  }

  update(dt, input, ball, allPlayers) {
    if (!this.active) return;

    // Update kick cooldown
    if (this.kickCooldown > 0) this.kickCooldown -= dt;

    // Handle input or AI
    if (this.controlled) {
      this.handleInput(input, dt);
    } else {
      this.handleAI(dt, ball, allPlayers);
    }

    // Apply physics
    this.applyPhysics(dt);

    // Pitch bounds
    this.clampToPitch();

    // Stamina
    this.updateStamina(dt);
  }

  handleInput(input, dt) {
    const dir = input.direction();
    const sprinting = input.isSprinting() && this.stamina > PLAYER.minStaminaForSprint;

    this.isSprinting = sprinting;

    if (dir.x !== 0 || dir.y !== 0) {
      // Calculate target angle
      this.targetAngle = Math.atan2(dir.y, dir.x);

      // Smoothly rotate towards target
      const diff = angleDiff(this.targetAngle, this.angle);
      const maxTurn = PLAYER.turnSpeed * dt;
      if (Math.abs(diff) < maxTurn) {
        this.angle = this.targetAngle;
      } else {
        this.angle += diff > 0 ? maxTurn : -maxTurn;
      }
      this.angle = normalizeAngle(this.angle);

      // Accelerate in facing direction
      const accel = sprinting ? PLAYER.acceleration * 1.3 : PLAYER.acceleration;
      this.vel.x += Math.cos(this.angle) * accel * dt;
      this.vel.y += Math.sin(this.angle) * accel * dt;
    } else {
      // No input - slow down
      this.vel.x *= Math.pow(0.9, dt * 60);
      this.vel.y *= Math.pow(0.9, dt * 60);
    }

    // Clamp speed
    const maxSpeed = sprinting ? PLAYER.maxSpeed * 1.25 : PLAYER.maxSpeed;
    const speed = Vec2.length(this.vel);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      this.vel.x *= scale;
      this.vel.y *= scale;
    }
  }

  handleAI(dt, ball, allPlayers) {
    this.aiTimer -= dt;
    if (this.aiTimer <= 0) {
      this.makeDecision(ball, allPlayers);
      this.aiTimer = AI.reactionDelay + Math.random() * 0.1;
    }

    if (this.decision) {
      this.executeDecision(dt, ball, allPlayers);
    }
  }

  makeDecision(ball, allPlayers) {
    const myTeam = this.team;
    const oppTeam = myTeam === 'home' ? 'away' : 'home';

    // Find closest opponent to ball
    let closestOppToBall = null;
    let minDistOpp = Infinity;
    for (const p of allPlayers) {
      if (p.team === oppTeam && p.active) {
        const d = Vec2.distanceSq(p.pos, ball.pos);
        if (d < minDistOpp) {
          minDistOpp = d;
          closestOppToBall = p;
        }
      }
    }

    // Find closest teammate to ball
    let closestTeamToBall = null;
    let minDistTeam = Infinity;
    for (const p of allPlayers) {
      if (p.team === myTeam && p.active && p.id !== this.id) {
        const d = Vec2.distanceSq(p.pos, ball.pos);
        if (d < minDistTeam) {
          minDistTeam = d;
          closestTeamToBall = p;
        }
      }
    }

    const ballDist = Vec2.distance(this.pos, ball.pos);
    const hasPossession = ball.possession === this.id;

    // Goalkeeper logic
    if (this.role === 'GK') {
      this.goalkeeperDecision(ball, ballDist);
      return;
    }

    // If we have possession
    if (hasPossession) {
      this.attackingDecision(ball, allPlayers, closestTeamToBall);
      return;
    }

    // If opponent has possession - defend
    if (ball.possession && ball.lastTouch && ball.lastTouch.team === oppTeam) {
      this.defendingDecision(ball, closestOppToBall, allPlayers);
      return;
    }

    // Ball loose - intercept or support
    if (ballDist < AI.pressureRange) {
      this.assignment = 'intercept';
      this.decision = { type: 'intercept', target: Vec2.copy(ball.pos) };
    } else if (closestTeamToBall && Vec2.distance(this.pos, closestTeamToBall.pos) < AI.supportRange) {
      this.assignment = 'support';
      this.decision = { type: 'support', target: Vec2.copy(closestTeamToBall.pos) };
    } else {
      this.assignment = 'position';
      this.decision = { type: 'position', target: Vec2.copy(this.homePos) };
    }
  }

  goalkeeperDecision(ball, ballDist) {
    const goalX = this.team === 'home' ? FIELD.pitch.x + FIELD.pitch.w : FIELD.pitch.x;
    const goalY = FIELD.height / 2;

    // Position on goal line based on ball position
    const t = (ball.pos.y - (FIELD.pitch.y + 50)) / (FIELD.pitch.h - 100);
    const targetY = clamp(goalY + (t - 0.5) * 200, goalY - 100, goalY + 100);

    if (ballDist < 100 && Math.abs(ball.pos.x - goalX) < 80) {
      // Close shot - dive
      this.assignment = 'save';
      this.decision = { type: 'save', target: { x: goalX, y: targetY } };
    } else {
      this.assignment = 'position';
      this.decision = { type: 'position', target: { x: goalX + (this.team === 'home' ? -30 : 30), y: targetY } };
    }
  }

  attackingDecision(ball, allPlayers, closestTeammate) {
    const goalX = this.team === 'home' ? FIELD.pitch.x + FIELD.pitch.w : FIELD.pitch.x;
    const toGoal = goalX - this.pos.x;
    const distToGoal = Math.abs(toGoal);

    // Look for pass
    if (closestTeammate) {
      const passDist = Vec2.distance(this.pos, closestTeammate.pos);
      const oppPressure = this.countOpponentsNear(closestTeammate, allPlayers, 100);

      if (passDist < AI.passThreshold && oppPressure === 0 && Math.random() < 0.3) {
        this.assignment = 'pass';
        this.decision = { type: 'pass', target: closestTeammate.id };
        return;
      }
    }

    // Shoot if in good position
    if (distToGoal < AI.shootThreshold && Math.abs(this.pos.y - FIELD.height / 2) < 150) {
      this.assignment = 'shoot';
      this.decision = { type: 'shoot', target: { x: goalX, y: FIELD.height / 2 } };
      return;
    }

    // Move towards goal
    this.assignment = 'attack';
    const targetX = this.team === 'home'
      ? Math.min(this.pos.x + 100, goalX - 50)
      : Math.max(this.pos.x - 100, goalX + 50);
    this.decision = {
      type: 'move',
      target: { x: targetX, y: this.pos.y + (Math.random() - 0.5) * 50 }
    };
  }

  defendingDecision(ball, closestOpponent, allPlayers) {
    if (closestOpponent) {
      const dist = Vec2.distance(this.pos, closestOpponent.pos);
      if (dist < AI.pressureRange) {
        this.assignment = 'press';
        this.decision = { type: 'press', target: closestOpponent.id };
        return;
      }
    }

    // Mark assignment
    this.assignment = 'mark';
    this.decision = { type: 'position', target: Vec2.copy(this.homePos) };
  }

  countOpponentsNear(player, allPlayers, range) {
    let count = 0;
    const oppTeam = player.team === 'home' ? 'away' : 'home';
    for (const p of allPlayers) {
      if (p.team === oppTeam && p.active && p.id !== player.id) {
        if (Vec2.distanceSq(p.pos, player.pos) < range * range) count++;
      }
    }
    return count;
  }

  executeDecision(dt, ball, allPlayers) {
    if (!this.decision) return;

    switch (this.decision.type) {
      case 'move':
      case 'position':
      case 'intercept':
      case 'support':
      case 'attack':
        this.moveTowards(this.decision.target, dt, true);
        break;
      case 'press':
        this.pressOpponent(this.decision.target, dt, allPlayers);
        break;
      case 'pass':
        this.attemptPass(this.decision.target, ball, allPlayers);
        break;
      case 'shoot':
        this.attemptShoot(this.decision.target, ball);
        break;
      case 'save':
        this.moveTowards(this.decision.target, dt, true);
        break;
    }
  }

  moveTowards(target, dt, sprint = false) {
    const dx = target.x - this.pos.x;
    const dy = target.y - this.pos.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 5) return;

    this.targetAngle = Math.atan2(dy, dx);
    const diff = angleDiff(this.targetAngle, this.angle);
    const maxTurn = PLAYER.turnSpeed * dt;
    if (Math.abs(diff) < maxTurn) {
      this.angle = this.targetAngle;
    } else {
      this.angle += diff > 0 ? maxTurn : -maxTurn;
    }
    this.angle = normalizeAngle(this.angle);

    const accel = sprint ? PLAYER.acceleration * 1.3 : PLAYER.acceleration;
    this.vel.x += Math.cos(this.angle) * accel * dt;
    this.vel.y += Math.sin(this.angle) * accel * dt;

    const maxSpeed = sprint ? PLAYER.maxSpeed * 1.25 : PLAYER.maxSpeed;
    const speed = Vec2.length(this.vel);
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      this.vel.x *= scale;
      this.vel.y *= scale;
    }
  }

  pressOpponent(opponentId, dt, allPlayers) {
    const opponent = allPlayers.find(p => p.id === opponentId);
    if (opponent) {
      this.moveTowards(opponent.pos, dt, true);
    }
  }

  attemptPass(targetId, ball, allPlayers) {
    const target = allPlayers.find(p => p.id === targetId);
    if (!target || ball.possession !== this.id) return;

    const dx = target.pos.x - this.pos.x;
    const dy = target.pos.y - this.pos.y;
    const dist = Math.hypot(dx, dy);

    if (dist > AI.passThreshold) return;

    const dir = Vec2.create(dx / dist, dy / dist);
    ball.kick(PLAYER.passPower, dir, this);
    this.kickCooldown = PLAYER.kickCooldown;
  }

  attemptShoot(target, ball) {
    if (ball.possession !== this.id || this.kickCooldown > 0) return;

    const dx = target.x - this.pos.x;
    const dy = target.y - this.pos.y;
    const dist = Math.hypot(dx, dy);

    // Add some randomness to shot
    const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 0.3;
    const dir = Vec2.fromAngle(Vec2.create(), angle);
    ball.kick(PLAYER.shootPower, dir, this);
    this.kickCooldown = PLAYER.kickCooldown;
  }

  applyPhysics(dt) {
    // Update position
    this.pos.x += this.vel.x * dt;
    this.pos.y += this.vel.y * dt;

    // Friction
    const friction = 0.92;
    this.vel.x *= Math.pow(friction, dt * 60);
    this.vel.y *= Math.pow(friction, dt * 60);
  }

  clampToPitch() {
    const pitch = FIELD.pitch;
    const margin = PLAYER.radius + 2;

    this.pos.x = clamp(this.pos.x, pitch.x + margin, pitch.x + pitch.w - margin);
    this.pos.y = clamp(this.pos.y, pitch.y + margin, pitch.y + pitch.h - margin);
  }

  updateStamina(dt) {
    if (this.isSprinting) {
      this.stamina = Math.max(0, this.stamina - PLAYER.staminaDrain * dt);
    } else {
      this.stamina = Math.min(PLAYER.maxStamina, this.stamina + PLAYER.staminaRegen * dt);
    }
  }

  /** Check if can kick ball */
  canKick(ball) {
    if (this.kickCooldown > 0) return false;
    const dist = Vec2.distance(this.pos, ball.pos);
    return dist < PLAYER.kickRange;
  }

  /** Perform kick (pass or shoot) */
  kick(ball, power, isShoot) {
    if (!this.canKick(ball)) return false;

    // Direction based on facing angle
    const dir = Vec2.fromAngle(Vec2.create(), this.angle);

    // Add slight variation for passes
    if (!isShoot) {
      const variation = (Math.random() - 0.5) * 0.15;
      const newAngle = this.angle + variation;
      dir.x = Math.cos(newAngle);
      dir.y = Math.sin(newAngle);
    }

    ball.kick(power, dir, this);
    this.kickCooldown = PLAYER.kickCooldown;
    return true;
  }
}

// Import AI config
import { AI } from './config.js';