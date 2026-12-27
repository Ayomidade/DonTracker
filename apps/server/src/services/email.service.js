import { Resend } from 'resend';

export async function sendOtpEmail(email, code, purpose) {
  if (!process.env.RESEND_API_KEY) {
    throw new Error('RESEND_API_KEY is not configured');
  }

  const resend = new Resend(process.env.RESEND_API_KEY);
  const isReset = purpose === 'reset-password';
  const subject = isReset ? 'Reset your DonReach password' : 'Verify your DonReach account';

  const { error } = await resend.emails.send({
    from: process.env.RESEND_FROM_EMAIL || 'DonReach <onboarding@resend.dev>',
    to: [email],
    subject,
    text: `${isReset ? 'Your password reset code' : 'Your verification code'} is ${code}. It expires in 10 minutes.`,
  });

  if (error) {
    throw new Error(error.message || 'Failed to send email');
  }
}
