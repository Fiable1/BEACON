import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Job, Worker } from 'bullmq';
import nodemailer, { Transporter } from 'nodemailer';
import { QueueService } from '../queue/queue.service';

export interface MailPayload {
  to: string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}

interface EmailRow {
  label: string;
  value: string;
}

const MAIL_QUEUE = 'mail';

@Injectable()
export class MailService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly enabled: boolean;
  private readonly from: string;
  private transporter: Transporter | null = null;
  private worker: Worker | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly queue: QueueService,
  ) {
    this.enabled = this.config.get<boolean>('MAIL_ENABLED') ?? false;
    this.from = this.config.get<string>('MAIL_FROM') ?? 'BEACON Tech Rwanda <no-reply@example.com>';
  }

  async onModuleInit(): Promise<void> {
    if (!this.enabled) {
      this.logger.warn('Email delivery is disabled. Set MAIL_ENABLED=true and SMTP settings to enable it.');
      return;
    }

    const host = this.config.get<string>('SMTP_HOST');
    if (!host) {
      this.logger.error('MAIL_ENABLED is true but SMTP_HOST is empty. Email delivery is unavailable.');
      return;
    }

    this.transporter = nodemailer.createTransport({
      host,
      port: this.config.get<number>('SMTP_PORT') ?? 587,
      secure: this.config.get<boolean>('SMTP_SECURE') ?? false,
      auth: this.config.get<string>('SMTP_USER')
        ? {
            user: this.config.get<string>('SMTP_USER'),
            pass: this.config.get<string>('SMTP_PASSWORD'),
          }
        : undefined,
    });

    this.worker = this.queue.createWorker(MAIL_QUEUE, (job: Job) => this.processJob(job));
    this.logger.log('Email delivery enabled');
  }

  async onModuleDestroy(): Promise<void> {
    await this.worker?.close().catch(() => undefined);
  }

  async send(payload: MailPayload): Promise<void> {
    if (!this.enabled || !this.transporter) {
      this.logger.debug(`Email suppressed (delivery disabled): ${payload.subject}`);
      return;
    }
    const queued = await this.queue.add(MAIL_QUEUE, 'send', payload as unknown as Record<string, unknown>);
    if (!queued) {
      void this.sendDirect(payload);
    }
  }

  private async processJob(job: Job): Promise<void> {
    await this.sendDirect(job.data as MailPayload);
  }

  private async sendDirect(payload: MailPayload): Promise<boolean> {
    if (!this.transporter) return false;
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: payload.to.join(', '),
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
        replyTo: payload.replyTo,
      });
      this.logger.log(`Email sent: ${payload.subject}`);
      return true;
    } catch (error) {
      this.logger.error(`Email delivery failed: ${(error as Error).message}`);
      return false;
    }
  }

  async health(): Promise<boolean> {
    if (!this.enabled) return true;
    if (!this.transporter) return false;
    try {
      await this.transporter.verify();
      return true;
    } catch {
      return false;
    }
  }

  buildEnquiryEmail(input: {
    reference: string;
    name: string;
    email: string;
    phone?: string | null;
    company?: string | null;
    service?: string | null;
    timeline?: string | null;
    message: string;
  }): Pick<MailPayload, 'subject' | 'text' | 'html'> {
    const rows: EmailRow[] = [
      { label: 'Reference', value: input.reference },
      { label: 'Name', value: input.name },
      { label: 'Email', value: input.email },
      { label: 'Phone', value: input.phone || 'Not provided' },
      { label: 'Company', value: input.company || 'Not provided' },
      { label: 'Service', value: input.service || 'Not specified' },
      { label: 'Timeline', value: input.timeline || 'Not specified' },
    ];
    return {
      subject: `New website enquiry — ${input.name} (${input.reference})`,
      text: [
        'New enquiry received through the BEACON website.',
        '',
        ...rows.map((row) => `${row.label}: ${row.value}`),
        '',
        'Message:',
        input.message,
      ].join('\n'),
      html: this.layout(
        'New website enquiry',
        `An enquiry was submitted through the BEACON website. Reference ${input.reference}.`,
        rows,
        'Message',
        input.message,
      ),
    };
  }

  buildApplicationEmail(input: {
    reference: string;
    name: string;
    email: string;
    phone?: string | null;
    role: string;
    portfolioUrl?: string | null;
    coverLetter?: string | null;
    cvAttached: boolean;
  }): Pick<MailPayload, 'subject' | 'text' | 'html'> {
    const rows: EmailRow[] = [
      { label: 'Reference', value: input.reference },
      { label: 'Candidate', value: input.name },
      { label: 'Email', value: input.email },
      { label: 'Phone', value: input.phone || 'Not provided' },
      { label: 'Role', value: input.role },
      { label: 'Portfolio', value: input.portfolioUrl || 'Not provided' },
      { label: 'CV', value: input.cvAttached ? 'Attached in the admin dashboard' : 'No file attached' },
    ];
    return {
      subject: `New job application — ${input.name} for ${input.role}`,
      text: [
        'A new job application was submitted through the BEACON website.',
        '',
        ...rows.map((row) => `${row.label}: ${row.value}`),
        '',
        'Cover letter:',
        input.coverLetter || 'Not provided',
      ].join('\n'),
      html: this.layout(
        'New job application',
        `${input.name} applied for ${input.role}. Reference ${input.reference}.`,
        rows,
        'Cover letter',
        input.coverLetter || 'Not provided',
      ),
    };
  }

  buildApplicationConfirmation(input: { name: string; role: string; reference: string }): Pick<MailPayload, 'subject' | 'text' | 'html'> {
    return {
      subject: `We received your application — ${input.role}`,
      text: [
        `Hello ${input.name},`,
        '',
        `Thank you for applying for ${input.role} at BEACON Tech Rwanda.`,
        `Your application reference is ${input.reference}.`,
        'Our team will review your application and contact you if your profile matches the role.',
        '',
        'BEACON Tech Rwanda',
      ].join('\n'),
      html: this.layout(
        'Application received',
        `Thank you for applying for ${input.role}.`,
        [
          { label: 'Reference', value: input.reference },
          { label: 'Role', value: input.role },
        ],
        'What happens next',
        'Our team will review your application and contact you if your profile matches the role.',
      ),
    };
  }

  buildPasswordReset(input: { name: string; resetUrl: string; expiresMinutes: number }): Pick<MailPayload, 'subject' | 'text' | 'html'> {
    return {
      subject: 'Reset your BEACON admin password',
      text: [
        `Hello ${input.name},`,
        '',
        'A password reset was requested for your BEACON administrator account.',
        `Open this link within ${input.expiresMinutes} minutes: ${input.resetUrl}`,
        '',
        'If you did not request this, you can ignore this email.',
      ].join('\n'),
      html: this.layout(
        'Reset your password',
        `A password reset was requested for your account. This link expires in ${input.expiresMinutes} minutes.`,
        [],
        'Reset link',
        input.resetUrl,
      ),
    };
  }

  buildNewsletterConfirmation(input: { confirmUrl: string }): Pick<MailPayload, 'subject' | 'text' | 'html'> {
    return {
      subject: 'Confirm your BEACON newsletter subscription',
      text: [
        'Please confirm your subscription to BEACON Tech Rwanda updates:',
        input.confirmUrl,
        '',
        'If you did not request this, ignore this email.',
      ].join('\n'),
      html: this.layout(
        'Confirm your subscription',
        'Please confirm that you would like to receive occasional updates from BEACON Tech Rwanda.',
        [],
        'Confirm subscription',
        input.confirmUrl,
      ),
    };
  }

  private layout(title: string, intro: string, rows: EmailRow[], sectionTitle?: string, sectionBody?: string): string {
    const rowHtml = rows
      .map(
        (row) =>
          `<tr><td style="padding:8px 12px;color:#64748B;font-size:13px;width:140px">${this.escape(row.label)}</td><td style="padding:8px 12px;color:#081220;font-size:14px">${this.escape(row.value)}</td></tr>`,
      )
      .join('');
    const section = sectionTitle
      ? `<h2 style="font-size:16px;color:#081220;margin:24px 0 8px">${this.escape(sectionTitle)}</h2><p style="font-size:14px;line-height:1.65;color:#334155;white-space:pre-wrap;margin:0">${this.escape(sectionBody ?? '')}</p>`
      : '';
    return `<!doctype html><html><body style="margin:0;background:#F7F9FC;font-family:Arial,sans-serif">
      <div style="max-width:600px;margin:0 auto;padding:28px 16px">
        <div style="background:#081220;color:#fff;border-radius:18px 18px 0 0;padding:24px 28px">
          <div style="font-family:Arial,sans-serif;font-size:12px;letter-spacing:.18em;color:#82E65A;text-transform:uppercase">BEACON Tech Rwanda</div>
          <h1 style="font-size:22px;margin:8px 0 0">${this.escape(title)}</h1>
        </div>
        <div style="background:#fff;border:1px solid #e4eaf3;border-top:0;border-radius:0 0 18px 18px;padding:28px">
          <p style="font-size:14px;line-height:1.65;color:#334155;margin:0 0 18px">${this.escape(intro)}</p>
          ${rowHtml ? `<table style="width:100%;border-collapse:collapse;background:#F7F9FC;border-radius:12px">${rowHtml}</table>` : ''}
          ${section}
          <p style="font-size:12px;color:#64748B;margin:28px 0 0">This message was generated by the BEACON platform.</p>
        </div>
      </div>
    </body></html>`;
  }

  private escape(value: string): string {
    return value.replace(/[&<>"']/g, (character) => {
      const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
      return map[character] ?? character;
    });
  }
}
