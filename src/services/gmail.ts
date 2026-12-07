export interface SendGmailParams {
  accessToken: string;
  fromEmail: string;
  to: string;
  subject: string;
  body: string;
  threadId?: string;
}

export interface SendGmailResult {
  id: string;
  threadId: string;
}

function toBase64UrlUtf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeHeaderUtf8(value: string): string {
  if (!/[^\x20-\x7E]/.test(value)) {
    return value;
  }
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return `=?UTF-8?B?${btoa(binary)}?=`;
}

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

export async function sendGmailMessage(
  params: SendGmailParams,
): Promise<SendGmailResult> {
  const cleanTo = sanitizeHeaderValue(params.to);
  const cleanFrom = sanitizeHeaderValue(params.fromEmail);
  const cleanSubject = sanitizeHeaderValue(params.subject);

  if (!cleanTo || !cleanTo.includes('@')) {
    throw new Error('Enter a valid recipient email address before sending.');
  }
  if (!cleanSubject) {
    throw new Error('Email subject is required.');
  }
  if (!params.body.trim()) {
    throw new Error('Email message body cannot be empty.');
  }

  const lines = [
    `From: ${cleanFrom}`,
    `To: ${cleanTo}`,
    `Subject: ${encodeHeaderUtf8(cleanSubject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    params.body.replace(/\r?\n/g, '\r\n'),
  ];

  const raw = toBase64UrlUtf8(lines.join('\r\n'));

  const payload: { raw: string; threadId?: string } = { raw };
  if (params.threadId?.trim()) {
    payload.threadId = params.threadId.trim();
  }

  const response = await fetch(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    },
  );

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const apiMsg =
      typeof data?.error?.message === 'string'
        ? data.error.message
        : `Gmail send failed (${response.status})`;
    if (response.status === 401 || response.status === 403) {
      const err = new Error(
        'Gmail authorization expired or missing send permission. Reconnect Gmail and try again.',
      ) as Error & { code?: string };
      err.code = 'GMAIL_AUTH_REQUIRED';
      throw err;
    }
    throw new Error(apiMsg);
  }

  return {
    id: typeof data.id === 'string' ? data.id : '',
    threadId: typeof data.threadId === 'string' ? data.threadId : '',
  };
}
