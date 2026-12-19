import test from 'node:test';
import assert from 'node:assert/strict';

process.env.RESEND_API_KEY = process.env.RESEND_API_KEY || 'test-key';
delete process.env.EMAIL_FROM;

const { sendWelcomeEmail, sendPasswordResetEmail, sendMaintenanceReminderEmail } = await import('../src/email/send.js');
const { EMAIL_FROM, EMAIL_REPLY_TO } = await import('../src/email/resendClient.js');

const ADDRESS = 'hello@boatscrubcalendar.com';

const captureSend = async (fn) => {
  const originalFetch = globalThis.fetch;
  let payload;
  globalThis.fetch = async (_url, init) => {
    payload = JSON.parse(init.body);
    return { ok: true, json: async () => ({ id: 'email_test' }) };
  };
  try {
    await fn();
  } finally {
    globalThis.fetch = originalFetch;
  }
  return payload;
};

test('the contact address is the only sender and reply-to address', () => {
  assert.equal(EMAIL_FROM, `BoatScrubCalendar <${ADDRESS}>`);
  assert.equal(EMAIL_REPLY_TO, ADDRESS);
});

test('every outgoing email is sent from and replies to the contact address', async () => {
  const sends = [
    () => sendWelcomeEmail({ to: 'skipper@example.com', resetUrl: 'https://boatscrubcalendar.com/reset?token=x' }),
    () => sendPasswordResetEmail({ to: 'skipper@example.com', resetUrl: 'https://boatscrubcalendar.com/reset?token=x' }),
    () => sendMaintenanceReminderEmail({ to: 'skipper@example.com', subject: 'Maintenance reminder', text: 'Antifoul due tomorrow.' }),
  ];
  for (const send of sends) {
    const payload = await captureSend(send);
    assert.equal(payload.from, `BoatScrubCalendar <${ADDRESS}>`);
    assert.equal(payload.reply_to, ADDRESS);
    const body = `${payload.text || ''}${payload.html || ''}`;
    assert.match(body, new RegExp(ADDRESS.replace('.', '\\.')));
    assert.doesNotMatch(body, /alert@|boatscrub\.com|Tidal Calendar/);
    assert.doesNotMatch(payload.subject, /Tidal Calendar/);
  }
});
