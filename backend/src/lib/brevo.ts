// Brevo Email Service Wrapper
// [Deviation from PRD] Using Brevo instead of Resend — better free tier for MVP budget

interface SendInviteEmailParams {
  to: string;
  inviteLink: string;
  workspaceName: string;
  inviterName: string;
}

/**
 * Send workspace invite email via Brevo API.
 * BREVO_SENDER_EMAIL must be verified in Brevo Dashboard.
 */
export async function sendInviteEmail({
  to,
  inviteLink,
  workspaceName,
  inviterName,
}: SendInviteEmailParams): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderName = process.env.BREVO_SENDER_NAME || 'TaskFlow';
  const senderEmail = process.env.BREVO_SENDER_EMAIL;

  if (!apiKey || !senderEmail) {
    console.warn('[Brevo] Missing BREVO_API_KEY or BREVO_SENDER_EMAIL, skipping email send');
    return;
  }

  const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <style>
        body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; background: #f8fafc; padding: 40px 0; }
        .container { max-width: 560px; margin: 0 auto; background: #fff; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
        .logo { font-size: 24px; font-weight: 700; color: #0F172A; margin-bottom: 24px; }
        .btn { display: inline-block; background: #4F46E5; color: #fff; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; margin: 24px 0; }
        .footer { color: #64748B; font-size: 12px; margin-top: 32px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">TaskFlow</div>
        <p>Xin chào,</p>
        <p><strong>${inviterName}</strong> đã mời bạn tham gia workspace <strong>"${workspaceName}"</strong> trên TaskFlow.</p>
        <a href="${inviteLink}" class="btn">Chấp nhận lời mời</a>
        <p class="footer">Link mời có hiệu lực trong 48 giờ. Nếu bạn không yêu cầu lời mời này, hãy bỏ qua email.</p>
      </div>
    </body>
    </html>
  `;

  try {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: senderName, email: senderEmail },
        to: [{ email: to }],
        subject: `${inviterName} mời bạn tham gia "${workspaceName}" trên TaskFlow`,
        htmlContent,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      console.error('[Brevo] Email send failed:', errorData);
      throw new Error(`Brevo API error: ${response.status}`);
    }

    console.log(`[Brevo] Invite email sent to ${to}`);
  } catch (error) {
    console.error('[Brevo] Failed to send invite email:', error);
    // Don't throw — email failure shouldn't block invite creation
  }
}
