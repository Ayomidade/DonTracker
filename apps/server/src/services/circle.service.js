import crypto from 'node:crypto';
import Circle from '../models/circle.model.js';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateInviteCode() {
  let code = '';
  while (code.length < 8) {
    code += alphabet[crypto.randomInt(0, alphabet.length)];
  }
  return code;
}

export async function uniqueInviteCode() {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = generateInviteCode();
    if (!(await Circle.exists({ inviteCode: code }))) return code;
  }
  throw new Error('Could not generate a unique invite code');
}

export function inviteExpiry() {
  return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
}

export function memberIn(circle, userId) {
  return circle.members.find((member) => member.user.toString() === userId.toString());
}
