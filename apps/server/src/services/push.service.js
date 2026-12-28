export async function sendExpoPush(pushTokens, title, body, data = {}) {
  const tokens = [...new Set(pushTokens.filter((token) => typeof token === 'string' && token.startsWith('ExpoPushToken[')))];
  if (!tokens.length) return;
  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(tokens.map((to) => ({ to, title, body, data }))),
  }).catch(() => undefined);
}
