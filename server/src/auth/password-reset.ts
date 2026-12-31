import { config } from "../config.js";
import { prisma } from "../db.js";
import { sendEmail } from "../email/send-email.js";
import { renderEmail } from "../email/template.js";
import { createToken, hashToken } from "../utils/crypto.js";

export async function createAndSendPasswordReset(user: { id: string; email: string; name: string }) {
  const token = createToken();
  const expiresAt = new Date(Date.now() + config.passwordResetTtlMinutes * 60 * 1000);
  const resetUrl = new URL("/reset-password", config.primaryClientOrigin);
  resetUrl.searchParams.set("token", token);

  await prisma.passwordResetToken.updateMany({
    where: {
      userId: user.id,
      consumedAt: null
    },
    data: {
      consumedAt: new Date()
    }
  });

  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt
    }
  });

  await sendEmail({
    to: user.email,
    subject: "Reset your LaughingWaffle password",
    ...renderEmail({
      preview: `This link expires in ${config.passwordResetTtlMinutes} minutes.`,
      heading: "Reset your password",
      name: user.name,
      blocks: [{ type: "text", text: "Use the button below to choose a new password for your LaughingWaffle account." }],
      button: { label: "Reset password", url: resetUrl.toString() },
      note: `The link expires in ${config.passwordResetTtlMinutes} minutes. If you did not ask for this, you can ignore this email and your password stays the same.`
    })
  });
}
