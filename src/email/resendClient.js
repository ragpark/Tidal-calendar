const RESEND_API_KEY = process.env.RESEND_API_KEY;

const RESEND_API_BASE = 'https://api.resend.com';

const sendEmail = async (payload) => {
  if (!RESEND_API_KEY) {
    return {
      error: {
        message: 'RESEND_API_KEY is required to send transactional emails.',
        statusCode: 500,
      },
    };
  }

  const res = await fetch(`${RESEND_API_BASE}/emails`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    return {
      error: {
        message: data?.message || `Resend API error (${res.status})`,
        statusCode: res.status,
      },
    };
  }

  return { data };
};

export const resend = {
  emails: {
    send: sendEmail,
  },
};

import { CONTACT_EMAIL } from '../seo/content.js';
import { SITE_NAME } from '../seo/routes.js';

// One address for everything: enquiries, account mail and alerts all come from and reply to
// CONTACT_EMAIL. EMAIL_FROM may override the display name but should keep the same address.
export const EMAIL_FROM = process.env.EMAIL_FROM || `${SITE_NAME} <${CONTACT_EMAIL}>`;
export const EMAIL_REPLY_TO = CONTACT_EMAIL;

export const RESEND_USE_TEMPLATES = process.env.RESEND_USE_TEMPLATES === 'true';

export const RESEND_WELCOME_TEMPLATE_ID =
  process.env.RESEND_WELCOME_TEMPLATE_ID || '';

export const RESEND_RESET_TEMPLATE_ID =
  process.env.RESEND_RESET_TEMPLATE_ID || '';
