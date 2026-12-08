// Team formations and positioning

import { FIELD, TEAM } from './config.js';
import { Vec2 } from './math.js';

/** Formation definitions - positions relative to pitch center (0,0) */
const FORMATIONS = {
  '4-4-2': {
    home: [
      // GK
      { role: 'GK', pos: { x: -520, y: 0 } },
      // Defense
      { role: 'CB', pos: { x: -400, y: -140 } },
      { role: 'CB', pos: { x: -400, y: 140 } },
      { role: 'LB', pos: { x: -380, y: -280 } },
      { role: 'RB', pos: { x: -380, y: 280 } },
      // Midfield
      { role: 'CM', pos: { x: -200, y: -100 } },
      { role: 'CM', pos: { x: -200, y: 100 } },
      { role: 'LM', pos: { x: -150, y: -280 } },
      { role: 'RM', pos: { x: -150, y: 280 } },
      // Attack
      { role: 'ST', pos: { x: 50, y: -80 } },
      { role: 'CF', pos: { x: 50, y: 80 } },
    ],
    away: [
      // GK (mirrored)
      { role: 'GK', pos: { x: 520, y: 0 } },
      // Defense
      { role: 'CB', pos: { x: 400, y: -140 } },
      { role: 'CB', pos: { x: 400, y: 140 } },
      { role: 'LB', pos: { x: 380, y: -280 } },
      { role: 'RB', pos: { x: 380, y: 280 } },
      // Midfield
      { role: 'CM', pos: { x: 200, y: -100 } },
      { role: 'CM', pos: { x: 200, y: 100 } },
      { role: 'LM', pos: { x: 150, y: -280 } },
      { role: 'RM', pos: { x: 150, y: 280 } },
      // Attack
      { role: 'ST', pos: { x: -50, y: -80 } },
      { role: 'CF', pos: { x: -50, y: 80 } },
    ],
  },
};

/** Create players for a team in formation */
export function createTeam(teamName, formationName = '4-4-2') {
  const formation = FORMATIONS[formationName];
  if (!formation) throw new Error(`Unknown formation: ${formationName}`);

  const teamData = formation[teamName];
  const centerX = FIELD.width / 2;
  const centerY = FIELD.height / 2;

  const players = [];
  for (let i = 0; i < teamData.length; i++) {
    const def = teamData[i];
    const startPos = Vec2.create(
      centerX + def.pos.x,
      centerY + def.pos.y
    );
    players.push({
      id: `${teamName}-${i}`,
      team: teamName,
      role: def.role,
      startPos,
      number: i + 1,
    });
  }
  return players;
}

/** Get defensive positions (when defending) */
export function getDefensivePositions(teamName, formationName = '4-4-2') {
  const formation = FORMATIONS[formationName];
  const teamData = formation[teamName];
  const centerX = FIELD.width / 2;
  const centerY = FIELD.height / 2;

  // Shift everyone back
  return teamData.map(def => ({
    role: def.role,
    pos: Vec2.create(
      centerX + def.pos.x * 0.7,
      centerY + def.pos.y * 0.5
    ),
  }));
}

/** Get attacking positions (when attacking) */
export function getAttackingPositions(teamName, formationName = '4-4-2') {
  const formation = FORMATIONS[formationName];
  const teamData = formation[teamName];
  const centerX = FIELD.width / 2;
  const centerY = FIELD.height / 2;

  // Shift forwards up
  return teamData.map(def => {
    const factor = def.role === 'ST' || def.role === 'CF' ? 1.3 :
                   def.role === 'LM' || def.role === 'RM' ? 1.2 : 1.1;
    return {
      role: def.role,
      pos: Vec2.create(
        centerX + def.pos.x * factor,
        centerY + def.pos.y * 0.8
      ),
    };
  });
}

/** Adjust positions based on ball location */
export function adjustForBall(positions, ballPos, teamName) {
  const adjusted = positions.map(p => Vec2.copy(p.pos));
  const ballRelX = (ballPos.x - FIELD.width / 2) / (FIELD.pitch.w / 2); // -1 to 1
  const ballRelY = (ballPos.y - FIELD.height / 2) / (FIELD.pitch.h / 2);

  for (let i = 0; i < adjusted.length; i++) {
    const p = positions[i];
    // Shift towards ball horizontally
    if (p.role !== 'GK') {
      adjusted[i].x += ballRelX * 80 * (p.role.startsWith('S') ? 1.5 : 1);
    }
    // Slight vertical shift
    adjusted[i].y += ballRelY * 40;
  }
  return adjusted;
}

/** Get role display name */
export function getRoleName(role) {
  const names = {
    GK: 'GK',
    CB: 'CB',
    LB: 'LB',
    RB: 'RB',
    CM: 'CM',
    LM: 'LM',
    RM: 'RM',
    ST: 'ST',
    CF: 'CF',
  };
  return names[role] || role;
}