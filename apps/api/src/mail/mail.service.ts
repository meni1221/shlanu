import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { MailMessage } from './messages';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';
const DEFAULT_FROM = 'שלנו <no-reply@shlanu.app>';

/**
 * Sending mail, through Resend when an API key is configured, through SMTP when
 * a host is.
 *
 * Mail is optional on purpose: an installation without either must still boot.
 * `send` therefore answers whether the message left, instead of throwing, and
 * the caller decides what a `false` means — an invitation still has its link to
 * fall back on, a password reset is logged as a failure.
 */
@Injectable()
export class MailService implements OnModuleInit {
  private readonly logger = new Logger(MailService.name);
  private readonly transport: Transporter | null;
  private readonly resendKey: string | undefined;
  private readonly from: string;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>('SMTP_HOST');
    const user = this.config.get<string>('SMTP_USER');

    this.from =
      this.config.get<string>('MAIL_FROM') ??
      this.config.get<string>('SMTP_FROM') ??
      DEFAULT_FROM;
    this.resendKey = this.config.get<string>('RESEND_API_KEY');
    this.transport = host
      ? createTransport({
          host,
          port: Number(this.config.get('SMTP_PORT') ?? 587),
          secure: this.config.get('SMTP_SECURE') === 'true',
          auth: user
            ? { user, pass: this.config.get<string>('SMTP_PASS') ?? '' }
            : undefined,
        })
      : null;
  }

  onModuleInit(): void {
    if (this.resendKey) {
      this.logger.log('Mail is sent through Resend.');
      return;
    }

    if (this.transport) {
      this.logger.log(`Mail is configured through ${this.config.get<string>('SMTP_HOST')}`);
      return;
    }

    this.logger.warn(
      'Mail is not configured: set RESEND_API_KEY (recommended) or SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS.',
    );
  }

  get isConfigured(): boolean {
    return Boolean(this.resendKey) || this.transport !== null;
  }

  /** Resolves to whether the message was accepted for delivery. */
  async send(to: string, message: MailMessage): Promise<boolean> {
    if (this.resendKey) {
      return this.sendWithResend(to, message);
    }

    if (!this.transport) return false;

    try {
      await this.transport.sendMail({ from: this.from, to, ...message });
      return true;
    } catch (error) {
      this.logger.error(
        `Sending mail to ${to} over SMTP failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return false;
    }
  }

  private async sendWithResend(to: string, message: MailMessage): Promise<boolean> {
    try {
      const response = await fetch(RESEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.from,
          to: [to],
          subject: message.subject,
          text: message.text,
          html: message.html,
        }),
      });

      if (!response.ok) {
        const detail = await response.text();
        this.logger.error(`Resend refused a message to ${to} (${response.status}): ${detail}`);
        return false;
      }

      return true;
    } catch (error) {
      this.logger.error(
        `Sending mail to ${to} through Resend failed: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
      return false;
    }
  }
}
