// Main game world - manages match state, teams, ball, scoring

import { FIELD, MATCH, TEAM, PLAYER as PLAYER_CFG } from './config.js';
import { Ball } from './physics.js';
import { Player } from './physics.js';
import { createTeam } from './formation.js';
import { Vec2 } from './math.js';

export const MATCH_STATE = {
  KICK_OFF: 'kick_off',
  PLAYING: 'playing',
  GOAL: 'goal',
  HALF_TIME: 'half_time',
  FULL_TIME: 'full_time',
  PAUSED: 'paused',
  SET_PIECE: 'set_piece', // goal kick, corner, throw-in
};

export class World {
  constructor() {
    this.state = MATCH_STATE.KICK_OFF;
    this.ball = new Ball();
    this.players = [];
    this.score = { home: 0, away: 0 };
    this.matchTime = 0;
    this.halfTime = 1; // 1 or 2
    this.halfDuration = MATCH.halfDuration;
    this.goalScorer = null;
    this.goalReplayTimer = 0;
    this.kickOffTeam = 'home';
    this.controlledPlayerId = null;

    // Stats
    this.shots = { home: 0, away: 0 };
    this.passes = { home: 0, away: 0 };
    this.possession = { home: 0, away: 0 };
    this.possessionTimer = 0;
    this.lastPossessionTeam = 'home';

    this.initTeams();
  }

  initTeams() {
    this.players = [];

    // Create home team
    const homeDefs = createTeam('home', TEAM.formation);
    for (const def of homeDefs) {
      const player = new Player(def.id, 'home', def.role, def.startPos);
      player.number = def.number;
      this.players.push(player);
    }

    // Create away team
    const awayDefs = createTeam('away', TEAM.formation);
    for (const def of awayDefs) {
      const player = new Player(def.id, 'away', def.role, def.startPos);
      player.number = def.number;
      this.players.push(player);
    }

    // Set initial controlled player (home team striker)
    const homeST = this.players.find(p => p.team === 'home' && p.role === 'ST');
    if (homeST) {
      this.controlledPlayerId = homeST.id;
      homeST.controlled = true;
    }
  }

  /** Get player by ID */
  getPlayer(id) {
    return this.players.find(p => p.id === id);
  }

  /** Get controlled player */
  getControlledPlayer() {
    return this.getPlayer(this.controlledPlayerId);
  }

  /** Switch controlled player */
  switchControlledPlayer() {
    const current = this.getControlledPlayer();
    if (!current) return;

    // Find closest teammate to ball
    const teammates = this.players.filter(p =>
      p.team === current.team && p.active && p.id !== current.id
    );

    if (teammates.length === 0) return;

    let closest = teammates[0];
    let minDist = Vec2.distanceSq(teammates[0].pos, this.ball.pos);
    for (const p of teammates) {
      const d = Vec2.distanceSq(p.pos, this.ball.pos);
      if (d < minDist) {
        minDist = d;
        closest = p;
      }
    }

    current.controlled = false;
    closest.controlled = true;
    this.controlledPlayerId = closest.id;
  }

  /** Start kick-off */
  startKickOff(team) {
    this.kickOffTeam = team;
    this.state = MATCH_STATE.KICK_OFF;

    // Reset positions
    for (const player of this.players) {
      player.pos.x = player.homePos.x;
      player.pos.y = player.homePos.y;
      player.vel.x = 0;
      player.vel.y = 0;
      player.stamina = PLAYER_CFG.maxStamina;
      player.active = true;
    }

    // Ball at center
    this.ball.reset(team);

    // Set possession to kick-off team's center midfielder
    const cm = this.players.find(p => p.team === team && p.role === 'CM');
    if (cm) {
      this.ball.setPossession(cm);
    }

    this.state = MATCH_STATE.PLAYING;
  }

  /** Handle goal scored */
  handleGoal(team, pos) {
    this.score[team]++;
    this.goalScorer = { team, pos, time: this.matchTime };
    this.goalReplayTimer = 2.0; // Show replay for 2 seconds
    this.state = MATCH_STATE.GOAL;
    this.shots[team]++;

    // Update possession stats
    this.updatePossessionStats();

    // Schedule kick-off for other team
    this.kickOffTeam = team === 'home' ? 'away' : 'home';
  }

  /** Update match */
  update(dt, input) {
    // Handle pause
    const actions = input.takeActions();
    if (actions & 8) { // ACTION_PAUSE
      if (this.state === MATCH_STATE.PLAYING) {
        this.state = MATCH_STATE.PAUSED;
      } else if (this.state === MATCH_STATE.PAUSED) {
        this.state = MATCH_STATE.PLAYING;
      }
    }

    if (this.state === MATCH_STATE.PAUSED) return;

    // Match timer
    if (this.state === MATCH_STATE.PLAYING) {
      this.matchTime += dt;

      // Check half time
      if (this.matchTime >= this.halfDuration) {
        if (this.halfTime === 1) {
          this.state = MATCH_STATE.HALF_TIME;
          this.halfTime = 2;
          this.matchTime = 0;
        } else {
          this.state = MATCH_STATE.FULL_TIME;
        }
      }
    }

    // Handle state transitions
    if (this.state === MATCH_STATE.KICK_OFF) {
      this.startKickOff(this.kickOffTeam);
    }

    if (this.state === MATCH_STATE.GOAL) {
      this.goalReplayTimer -= dt;
      if (this.goalReplayTimer <= 0) {
        this.startKickOff(this.kickOffTeam);
      }
      return;
    }

    if (this.state === MATCH_STATE.HALF_TIME) {
      // Auto-resume after short delay
      if (this.matchTime > 3) {
        this.startKickOff(this.kickOffTeam === 'home' ? 'away' : 'home');
      }
      return;
    }

    if (this.state === MATCH_STATE.FULL_TIME) return;

    // Handle switch player
    if (actions & 4) { // ACTION_SWITCH
      this.switchControlledPlayer();
    }

    // Handle pass/shoot for controlled player
    const controlled = this.getControlledPlayer();
    if (controlled && this.state === MATCH_STATE.PLAYING) {
      if (actions & 1) { // ACTION_PASS
        controlled.kick(this.ball, PLAYER_CFG.passPower, false);
      }
      if (actions & 2) { // ACTION_SHOOT
        controlled.kick(this.ball, PLAYER_CFG.shootPower, true);
      }
    }

    // Update ball
    const goal = this.ball.update(dt);
    if (goal) {
      this.handleGoal(goal.team, goal.pos);
    }

    // Update possession tracking
    this.trackPossession(dt);

    // Update all players
    for (const player of this.players) {
      player.update(dt, input, this.ball, this.players);
    }

    // Handle ball-player collisions
    this.handleCollisions();

    // Update ball possession timer
    this.ball.updatePossession(dt);
  }

  trackPossession(dt) {
    if (this.ball.possession) {
      const player = this.getPlayer(this.ball.possession);
      if (player) {
        this.possession[player.team] += dt;
        this.lastPossessionTeam = player.team;
      }
    }
    this.possessionTimer += dt;
  }

  updatePossessionStats() {
    // Called on goal - could track more stats
  }

  handleCollisions() {
    // Player-ball collisions
    for (const player of this.players) {
      if (!player.active) continue;

      const dist = Vec2.distance(player.pos, this.ball.pos);
      const minDist = player.radius + this.ball.radius;

      if (dist < minDist && dist > 0.001) {
        // Push player away from ball
        const nx = (player.pos.x - this.ball.pos.x) / dist;
        const ny = (player.pos.y - this.ball.pos.y) / dist;
        const overlap = minDist - dist;

        player.pos.x += nx * overlap * 0.5;
        player.pos.y += ny * overlap * 0.5;

        // If player doesn't have possession and is close, they can get it
        if (this.ball.possession !== player.id && this.ball.possessionTimer > 0.3) {
          // Check if this player is the closest to ball
          let closest = player;
          let minD = dist;
          for (const p of this.players) {
            if (p.id !== player.id && p.active) {
              const d = Vec2.distance(p.pos, this.ball.pos);
              if (d < minD) {
                minD = d;
                closest = p;
              }
            }
          }
          if (closest.id === player.id) {
            this.ball.setPossession(player);
          }
        }
      }
    }

    // Player-player collisions (gentle push)
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.active || !b.active) continue;

        const dist = Vec2.distance(a.pos, b.pos);
        const minDist = a.radius + b.radius;

        if (dist < minDist && dist > 0.001) {
          const nx = (a.pos.x - b.pos.x) / dist;
          const ny = (a.pos.y - b.pos.y) / dist;
          const overlap = minDist - dist;
          const push = overlap * 0.5;

          a.pos.x += nx * push;
          a.pos.y += ny * push;
          b.pos.x -= nx * push;
          b.pos.y -= ny * push;
        }
      }
    }
  }

  /** Get match time formatted as MM:SS */
  getTimeString() {
    const mins = Math.floor(this.matchTime / 60);
    const secs = Math.floor(this.matchTime % 60);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }

  /** Get possession percentage */
  getPossessionPct() {
    const total = this.possession.home + this.possession.away;
    if (total === 0) return { home: 50, away: 50 };
    return {
      home: Math.round((this.possession.home / total) * 100),
      away: Math.round((this.possession.away / total) * 100),
    };
  }
}