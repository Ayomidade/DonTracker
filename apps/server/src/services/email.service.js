import { Resend } from "resend";

// export async function sendOtpEmail(email, code, purpose) {
//   if (!process.env.RESEND_API_KEY) {
//     throw new Error('RESEND_API_KEY is not configured');
//   }

//   const resend = new Resend(process.env.RESEND_API_KEY);
//   const isReset = purpose === 'reset-password';
//   const subject = isReset ? 'Reset your DonReach password' : 'Verify your DonReach account';

//   const { error } = await resend.emails.send({
//     from: process.env.RESEND_FROM_EMAIL || 'DonReach <onboarding@resend.dev>',
//     to: [email],
//     subject,
//     text: `${isReset ? 'Your password reset code' : 'Your verification code'} is ${code}. It expires in 10 minutes.`,
//   });

//   if (error) {
//     throw new Error(error.message || 'Failed to send email');
//   }
// }

export async function sendOtpEmail(email, code, purpose) {
  if (process.env.LOG_OTP === "true") {
    console.warn(`TEST ONLY code for ${email}: ${code}`);
    return;
  }

  if (!process.env.BREVO_API_KEY || !process.env.EMAIL_FROM) {
    throw new Error("BREVO_API_KEY and EMAIL_FROM are required");
  }

  const isReset = purpose === "reset-password";

  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": process.env.BREVO_API_KEY,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      sender: { name: "DonReach", email: process.env.EMAIL_FROM },
      to: [{ email }],
      subject: isReset
        ? "Reset your DonReach password"
        : "Verify your DonReach account",
      textContent: `${isReset ? "Your password reset code" : "Your verification code"} is ${code}. It expires in 10 minutes.`,
    }),
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    console.error(
      `Brevo failed (${response.status}): ${await response.text()}`,
    );
    const error = new Error(
      "We couldn't send your code right now. Please try again later.",
    );
    error.statusCode = 503;
    error.expose = true;
    throw error;
  }
}
