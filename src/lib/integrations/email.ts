import nodemailer from "nodemailer";
import type { EmailNotificationLog } from "@/lib/types/domain";

export async function dispatchNotificationEmail(params: {
  orderId?: string | null;
  recipientEmail: string;
  eventType: EmailNotificationLog["eventType"];
  subject: string;
  bodyPreview: string;
}): Promise<Omit<EmailNotificationLog, "id" | "createdAt">> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || "587");
  const from =
    process.env.EMAIL_FROM ||
    "Digital Heroes Printworks <noreply@digitalheroes.co.in>";

  if (host && user && pass) {
    try {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });
      await transporter.sendMail({
        from,
        to: params.recipientEmail,
        subject: params.subject,
        text: params.bodyPreview,
      });
      return {
        orderId: params.orderId ?? null,
        recipientEmail: params.recipientEmail,
        eventType: params.eventType,
        subject: params.subject,
        bodyPreview: params.bodyPreview,
        status: "sent",
      };
    } catch (err) {
      console.warn("SMTP dispatch fallback to sandbox log:", err);
      return {
        orderId: params.orderId ?? null,
        recipientEmail: params.recipientEmail,
        eventType: params.eventType,
        subject: params.subject,
        bodyPreview: params.bodyPreview,
        status: "failed",
      };
    }
  }

  return {
    orderId: params.orderId ?? null,
    recipientEmail: params.recipientEmail,
    eventType: params.eventType,
    subject: params.subject,
    bodyPreview: params.bodyPreview,
    status: "logged_sandbox",
  };
}
