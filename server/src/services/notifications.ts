import type { BaseRole, Prisma, PrismaClient } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../database/prisma';

type Db = PrismaClient | Prisma.TransactionClient;

/**
 * Notification channels are pluggable. In development the console provider logs messages.
 * Implement EmailProvider / SmsProvider for SMTP, SES, Twilio, MSG91, WhatsApp Cloud API etc.
 */
export interface MessageProvider {
  name: string;
  send(to: string, subject: string, body: string): Promise<void>;
}

const consoleProvider: MessageProvider = {
  name: 'console',
  async send(to, subject, body) {
    console.log(`\n✉  [${env.EMAIL_PROVIDER}] to=${to}\n   ${subject}\n   ${body.replace(/\n/g, '\n   ')}\n`);
  },
};

const disabled: MessageProvider = { name: 'none', async send() {} };

export const providers = {
  email: env.EMAIL_PROVIDER === 'console' ? consoleProvider : disabled,
  sms: env.SMS_PROVIDER === 'console' ? consoleProvider : disabled,
  whatsapp: env.WHATSAPP_PROVIDER === 'console' ? consoleProvider : disabled,
};

export interface NotifyInput {
  organizationId?: string | null;
  userId?: string | null;
  audience?: BaseRole;
  kind: string;
  title: string;
  body: string;
  link?: string;
}

/** In-app notification (persisted). External delivery is best-effort and never blocks the request. */
export async function notify(input: NotifyInput, db: Db = prisma, email?: string) {
  await db.notification.create({ data: { ...input } });
  if (email) {
    providers.email.send(email, input.title, input.body).catch((e) => console.error('email delivery failed', e));
  }
}
