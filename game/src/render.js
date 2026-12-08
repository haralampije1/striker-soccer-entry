// Soccer game renderer - draws pitch, players, ball, UI
import { FIELD, PALETTE, FONT, TEAM, MATCH, PLAYER as PLAYER_CFG, BALL } from './config.js';
import { MATCH_STATE } from './world.js';
import { Vec2 } from './math.js';

const _tmp = Vec2.create();
const _tmp2 = Vec2.create();

/** Cached text labels */
function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Cached labels
  const homeScoreLabel = cachedLabel('');
  const awayScoreLabel = cachedLabel('');
  const timeLabel = cachedLabel('');
  const possessionHomeLabel = cachedLabel('');
  const possessionAwayLabel = cachedLabel('');

  // Font cache
  const fonts = new Map();
  function getFont(size) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    return fonts.get(size);
  }

  function drawText(text, x, y, size, color, align = 'left', baseline = 'top') {
    ctx.font = getFont(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = baseline;
    ctx.fillText(text, x, y);
  }

  function drawTextStroke(text, x, y, size, color, strokeColor, align = 'left') {
    ctx.font = getFont(size);
    ctx.fillStyle = color;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = size * 0.15;
    ctx.textAlign = align;
    ctx.textBaseline = 'top';
    ctx.strokeText(text, x, y);
    ctx.fillText(text, x, y);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Transform to game coordinates */
  function setGameTransform() {
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
  }

  /** Transform to screen coordinates (for UI) */
  function setScreenTransform() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /** Draw the soccer pitch */
  function drawPitch() {
    const pitch = FIELD.pitch;

    // Grass background
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(pitch.x, pitch.y, pitch.w, pitch.h);

    // Grass stripes (mowing pattern)
    const stripeCount = 20;
    for (let i = 0; i < stripeCount; i++) {
      const x = pitch.x + (pitch.w / stripeCount) * i;
      const isEven = i % 2 === 0;
      ctx.fillStyle = isEven ? PALETTE.grassLight : PALETTE.grassDark;
      ctx.fillRect(x, pitch.y, pitch.w / stripeCount, pitch.h);
    }

    // Pitch markings
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.lineCap = 'butt';

    // Outline
    ctx.strokeRect(pitch.x, pitch.y, pitch.w, pitch.h);

    // Center line
    ctx.beginPath();
    ctx.moveTo(pitch.x + pitch.w / 2, pitch.y);
    ctx.lineTo(pitch.x + pitch.w / 2, pitch.y + pitch.h);
    ctx.stroke();

    // Center circle
    ctx.beginPath();
    ctx.arc(pitch.x + pitch.w / 2, pitch.y + pitch.h / 2, FIELD.centerCircle.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Center spot
    ctx.beginPath();
    ctx.arc(pitch.x + pitch.w / 2, pitch.y + pitch.h / 2, 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.line;
    ctx.fill();

    // Penalty areas
    const penW = FIELD.penaltyArea.width;
    const penH = FIELD.penaltyArea.height;
    const penY = pitch.y + (pitch.h - penH) / 2;

    // Left penalty area
    ctx.strokeRect(pitch.x, penY, penW, penH);
    // Left goal area
    const goalAW = FIELD.goalArea.width;
    const goalAH = FIELD.goalArea.height;
    const goalAY = pitch.y + (pitch.h - goalAH) / 2;
    ctx.strokeRect(pitch.x, goalAY, goalAW, goalAH);
    // Left penalty spot
    ctx.beginPath();
    ctx.arc(pitch.x + 140, pitch.y + pitch.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Right penalty area
    ctx.strokeRect(pitch.x + pitch.w - penW, penY, penW, penH);
    // Right goal area
    ctx.strokeRect(pitch.x + pitch.w - goalAW, goalAY, goalAW, goalAH);
    // Right penalty spot
    ctx.beginPath();
    ctx.arc(pitch.x + pitch.w - 140, pitch.y + pitch.h / 2, 4, 0, Math.PI * 2);
    ctx.fill();

    // Corner arcs
    const cornerR = 12;
    for (const corner of [
      { x: pitch.x, y: pitch.y },
      { x: pitch.x + pitch.w, y: pitch.y },
      { x: pitch.x, y: pitch.y + pitch.h },
      { x: pitch.x + pitch.w, y: pitch.y + pitch.h },
    ]) {
      ctx.beginPath();
      ctx.arc(corner.x, corner.y, cornerR, 0, Math.PI / 2);
      ctx.stroke();
    }

    // Goals
    drawGoal(pitch.x - FIELD.goal.depth, pitch.y + (pitch.h - FIELD.goal.height) / 2, 'left');
    drawGoal(pitch.x + pitch.w, pitch.y + (pitch.h - FIELD.goal.height) / 2, 'right');
  }

  function drawGoal(x, y, side) {
    const g = FIELD.goal;
    const posts = 4;

    // Net
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    if (side === 'left') {
      ctx.fillRect(x, y, g.depth, g.height);
    } else {
      ctx.fillRect(x, y, g.depth, g.height);
    }

    // Posts and crossbar
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = posts;
    ctx.lineCap = 'round';

    if (side === 'left') {
      // Left post
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + g.height);
      ctx.stroke();
      // Right post (goal line)
      ctx.beginPath();
      ctx.moveTo(x + g.depth, y);
      ctx.lineTo(x + g.depth, y + g.height);
      ctx.stroke();
      // Crossbar
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + g.depth, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + g.height);
      ctx.lineTo(x + g.depth, y + g.height);
      ctx.stroke();
    } else {
      // Left post (goal line)
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + g.height);
      ctx.stroke();
      // Right post
      ctx.beginPath();
      ctx.moveTo(x + g.depth, y);
      ctx.lineTo(x + g.depth, y + g.height);
      ctx.stroke();
      // Crossbar
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + g.depth, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + g.height);
      ctx.lineTo(x + g.depth, y + g.height);
      ctx.stroke();
    }
  }

  /** Draw the ball */
  function drawBall(ball) {
    const r = ball.radius;
    const x = ball.pos.x;
    const y = ball.pos.y;

    // Ball shadow
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.8, r * 0.9, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Ball body
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Ball panels (pentagon pattern)
    ctx.strokeStyle = PALETTE.ballPanel;
    ctx.lineWidth = 1.5;

    // Simple panel lines
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const x1 = x + Math.cos(angle) * r * 0.3;
      const y1 = y + Math.sin(angle) * r * 0.3;
      const x2 = x + Math.cos(angle) * r;
      const y2 = y + Math.sin(angle) * r;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Possession indicator
    if (ball.possession) {
      ctx.strokeStyle = PALETTE.uiAccent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  /** Draw a player */
  function drawPlayer(player, controlled) {
    if (!player.active) return;

    const x = player.pos.x;
    const y = player.pos.y;
    const r = player.radius;
    const team = player.team;
    const isHome = team === 'home';

    const kitColor = isHome ? PALETTE.homeKit : PALETTE.awayKit;
    const kitLight = isHome ? PALETTE.homeKitLight : PALETTE.awayKitLight;
    const skinColor = TEAM.colors[isHome ? 'home' : 'away'].skin;
    const numberColor = isHome ? '#ffffff' : '#ffffff';

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.7, r * 0.8, r * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();

    // Body (kit)
    ctx.fillStyle = kitColor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Kit detail - stripe
    ctx.fillStyle = kitLight;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.2, r * 0.7, Math.PI * 0.1, Math.PI * 0.9);
    ctx.fill();

    // Number on back
    drawTextStroke(player.number.toString(), x, y - r * 0.1, r * 0.8, numberColor, '#000000', 'center');

    // Head
    ctx.fillStyle = skinColor;
    ctx.beginPath();
    ctx.arc(x, y - r * 0.85, r * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Hair (small detail)
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath();
    ctx.arc(x, y - r * 1.1, r * 0.5, Math.PI, 0);
    ctx.fill();

    // Facing direction indicator
    if (controlled) {
      // Controlled player gets a bright outline
      ctx.strokeStyle = PALETTE.uiAccent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 2, 0, Math.PI * 2);
      ctx.stroke();

      // Direction arrow
      const arrowLen = r * 1.5;
      const ax = x + Math.cos(player.angle) * arrowLen;
      const ay = y + Math.sin(player.angle) * arrowLen;
      ctx.fillStyle = PALETTE.uiAccent;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - Math.cos(player.angle - 2.5) * 8, ay - Math.sin(player.angle - 2.5) * 8);
      ctx.lineTo(ax - Math.cos(player.angle + 2.5) * 8, ay - Math.sin(player.angle + 2.5) * 8);
      ctx.fill();
    }

    // Stamina bar above player
    if (player.controlled || player.isSprinting) {
      const barW = r * 2.5;
      const barH = 4;
      const bx = x - barW / 2;
      const by = y - r - 14;

      const pct = player.stamina / PLAYER_CFG.maxStamina;
      let staminaColor = PALETTE.staminaFull;
      if (pct < 0.3) staminaColor = PALETTE.staminaLow;
      else if (pct < 0.6) staminaColor = PALETTE.staminaMid;

      // Background
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(bx, by, barW, barH);
      // Fill
      ctx.fillStyle = staminaColor;
      ctx.fillRect(bx, by, barW * pct, barH);
    }

    // Role label (small)
    if (controlled) {
      drawText(player.role, x, y + r + 12, 10, PALETTE.uiText, 'center');
    }
  }

  /** Draw the scoreboard */
  function drawScoreboard(world) {
    const pad = 16;
    const boxW = 280;
    const boxH = 100;
    const x = (FIELD.width - boxW) / 2;
    const y = 12;

    // Background
    ctx.fillStyle = PALETTE.uiBg;
    ctx.fillRect(x, y, boxW, boxH);
    ctx.strokeStyle = PALETTE.lineFaded;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, boxW, boxH);

    // Team names and scores
    const midX = x + boxW / 2;

    // Home (left)
    drawText('STRIKERS FC', x + 20, y + 18, 16, PALETTE.homeKitLight, 'left');
    drawText(homeScoreLabel(world.score.home), x + 20, y + 40, 36, PALETTE.homeKitLight, 'left');

    // Away (right)
    drawText('RED DEVILS', x + boxW - 20, y + 18, 16, PALETTE.awayKitLight, 'right');
    drawText(awayScoreLabel(world.score.away), x + boxW - 20, y + 40, 36, PALETTE.awayKitLight, 'right');

    // VS / Time in middle
    drawText(timeLabel(world.getTimeString()), midX, y + 30, 24, PALETTE.uiText, 'center');
    drawText(`${MATCH_STATE_LABELS[world.state] || ''}`, midX, y + 60, 12, PALETTE.muted, 'center');

    // Possession
    const poss = world.getPossessionPct();
    drawText(`${possessionHomeLabel(poss.home)}%`, x + 20, y + 78, 11, PALETTE.homeKitLight, 'left');
    drawText(`${possessionAwayLabel(poss.away)}%`, x + boxW - 20, y + 78, 11, PALETTE.awayKitLight, 'right');
  }

  /** Draw mini-map */
  function drawMiniMap(world) {
    const mapW = 180;
    const mapH = 100;
    const x = FIELD.width - mapW - 12;
    const y = 12;

    ctx.fillStyle = 'rgba(10,20,10,0.9)';
    ctx.fillRect(x, y, mapW, mapH);
    ctx.strokeStyle = PALETTE.lineFaded;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, mapW, mapH);

    // Scale
    const scaleX = mapW / FIELD.width;
    const scaleY = mapH / FIELD.height;
    const cx = x + mapW / 2;
    const cy = y + mapH / 2;

    // Center line
    ctx.strokeStyle = PALETTE.lineFaded;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx, y + mapH);
    ctx.stroke();

    // Ball
    const bx = x + world.ball.pos.x * scaleX;
    const by = y + world.ball.pos.y * scaleY;
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(bx, by, 3, 0, Math.PI * 2);
    ctx.fill();

    // Players
    for (const player of world.players) {
      if (!player.active) continue;
      const px = x + player.pos.x * scaleX;
      const py = y + player.pos.y * scaleY;
      ctx.fillStyle = player.team === 'home' ? PALETTE.homeKit : PALETTE.awayKit;
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();

      if (player.controlled) {
        ctx.strokeStyle = PALETTE.uiAccent;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  /** Draw stamina bar for controlled player */
  function drawStaminaBar(world) {
    const controlled = world.getControlledPlayer();
    if (!controlled) return;

    const barW = 200;
    const barH = 16;
    const x = 20;
    const y = FIELD.height - 40;

    ctx.fillStyle = PALETTE.uiBg;
    ctx.fillRect(x, y, barW, barH);
    ctx.strokeStyle = PALETTE.lineFaded;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, barW, barH);

    const pct = controlled.stamina / PLAYER_CFG.maxStamina;
    let color = PALETTE.staminaFull;
    if (pct < 0.3) color = PALETTE.staminaLow;
    else if (pct < 0.6) color = PALETTE.staminaMid;

    ctx.fillStyle = color;
    ctx.fillRect(x, y, barW * pct, barH);

    drawText('STAMINA', x + barW / 2, y - 14, 11, PALETTE.uiText, 'center');
    drawText(`${Math.round(pct * 100)}%`, x + barW + 10, y + 2, 11, PALETTE.uiText, 'left');
  }

  /** Draw controls hint */
  function drawControls() {
    const hints = [
      'Arrow keys Move',
      'Space Pass',
      'Shift Shoot',
      'C Switch',
      'Ctrl Sprint',
      'P Pause',
    ];
    const x = 20;
    const y = FIELD.height - 140;
    ctx.fillStyle = PALETTE.uiBg;
    ctx.fillRect(x - 8, y - 8, 160, hints.length * 18 + 16);
    ctx.strokeStyle = PALETTE.lineFaded;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 8, y - 8, 160, hints.length * 18 + 16);

    for (let i = 0; i < hints.length; i++) {
      drawText(hints[i], x, y + i * 18, 11, PALETTE.muted, 'left');
    }
  }

  /** Draw match state overlay */
  function drawStateOverlay(world) {
    if (world.state === MATCH_STATE.KICK_OFF) {
      drawCenterMessage('KICK OFF', `${world.kickOffTeam === 'home' ? 'Strikers FC' : 'Red Devils'} to start`);
    } else if (world.state === MATCH_STATE.GOAL) {
      const teamName = world.goalScorer.team === 'home' ? 'STRIKERS FC' : 'RED DEVILS';
      drawCenterMessage('GOAL!', `${teamName} scores!`, PALETTE.uiAccent);
    } else if (world.state === MATCH_STATE.HALF_TIME) {
      drawCenterMessage('HALF TIME', `Score: ${world.score.home} - ${world.score.away}`);
    } else if (world.state === MATCH_STATE.FULL_TIME) {
      const winner = world.score.home > world.score.away ? 'STRIKERS FC WIN!' :
                     world.score.away > world.score.home ? 'RED DEVILS WIN!' : 'DRAW!';
      drawCenterMessage('FULL TIME', `Final: ${world.score.home} - ${world.score.away}  ${winner}`, PALETTE.uiAccent);
    } else if (world.state === MATCH_STATE.PAUSED) {
      drawCenterMessage('PAUSED', 'Press P to resume');
    }
  }

  function drawCenterMessage(title, subtitle, titleColor = PALETTE.uiText) {
    const cx = FIELD.width / 2;
    const cy = FIELD.height / 2;

    // Semi-transparent background
    ctx.fillStyle = 'rgba(10, 20, 10, 0.9)';
    ctx.fillRect(cx - 250, cy - 100, 500, 200);

    drawText(title, cx, cy - 40, 48, titleColor, 'center');
    drawText(subtitle, cx, cy + 20, 22, PALETTE.muted, 'center');
  }

  const MATCH_STATE_LABELS = {
    [MATCH_STATE.KICK_OFF]: 'KICK OFF',
    [MATCH_STATE.PLAYING]: '',
    [MATCH_STATE.GOAL]: 'GOAL!',
    [MATCH_STATE.HALF_TIME]: 'HALF TIME',
    [MATCH_STATE.FULL_TIME]: 'FULL TIME',
    [MATCH_STATE.PAUSED]: 'PAUSED',
    [MATCH_STATE.SET_PIECE]: 'SET PIECE',
  };

  /** Main draw function */
  function draw(world) {
    // Clear screen
    setScreenTransform();
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Game view
    setGameTransform();

    // Draw pitch
    drawPitch();

    // Draw ball
    drawBall(world.ball);

    // Draw players (farther first for proper overlap)
    const sortedPlayers = [...world.players].sort((a, b) => a.pos.y - b.pos.y);
    for (const player of sortedPlayers) {
      drawPlayer(player, player.controlled);
    }

    // Draw UI overlays (in screen space)
    setScreenTransform();
    drawScoreboard(world);
    drawMiniMap(world);
    drawStaminaBar(world);
    drawControls();
    drawStateOverlay(world);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}