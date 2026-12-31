import { config } from "../config.js";

export type EmailBlock =
  | { type: "text"; text: string }
  | { type: "details"; rows: Array<[label: string, value: string]> }
  | { type: "list"; title: string; items: string[] }
  | { type: "code"; code: string };

export type EmailContent = {
  /** Shown after the subject in the inbox list. */
  preview: string;
  heading: string;
  name?: string;
  blocks: EmailBlock[];
  button?: { label: string; url: string };
  /** Small print under the button. */
  note?: string;
};

const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
}

export function siteUrl(path: string) {
  return new URL(path, config.primaryClientOrigin).toString();
}

function renderBlock(block: EmailBlock) {
  if (block.type === "text") {
    return `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#475569;">${escapeHtml(block.text)}</p>`;
  }
  if (block.type === "code") {
    return `<div style="margin:8px 0 24px;padding:20px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;text-align:center;font-size:32px;line-height:40px;font-weight:700;letter-spacing:8px;color:#0f172a;">${escapeHtml(block.code)}</div>`;
  }
  if (block.type === "details") {
    const rows = block.rows
      .map(([label, value], index) => {
        const border = index > 0 ? "border-top:1px solid #e2e8f0;" : "";
        return `<tr><td style="${border}padding:12px 16px;font-size:14px;line-height:20px;color:#64748b;">${escapeHtml(label)}</td><td align="right" style="${border}padding:12px 16px;font-size:14px;line-height:20px;font-weight:600;color:#0f172a;">${escapeHtml(value)}</td></tr>`;
      })
      .join("");
    return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;border-collapse:separate;">${rows}</table>`;
  }
  const items = block.items
    .map(
      (item) =>
        `<tr><td valign="top" width="20" style="padding:0 0 8px;font-size:15px;line-height:24px;color:#2563eb;">&bull;</td><td style="padding:0 0 8px;font-size:15px;line-height:24px;color:#475569;">${escapeHtml(item)}</td></tr>`
    )
    .join("");
  return `<p style="margin:0 0 8px;font-size:15px;line-height:24px;font-weight:600;color:#0f172a;">${escapeHtml(block.title)}</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 16px;">${items}</table>`;
}

function renderText(content: EmailContent) {
  const blocks = content.blocks.map((block) => {
    if (block.type === "text") return block.text;
    if (block.type === "code") return block.code;
    if (block.type === "details") return block.rows.map(([label, value]) => `${label}: ${value}`).join("\n");
    return [block.title, ...block.items.map((item) => `- ${item}`)].join("\n");
  });
  return [
    content.heading,
    content.name ? `Hi ${content.name},` : null,
    ...blocks,
    content.button ? `${content.button.label}: ${content.button.url}` : null,
    content.note,
    `LaughingWaffle\n${siteUrl("/")}`
  ]
    .filter(Boolean)
    .join("\n\n");
}

/** Tables and inline styles, because mail apps such as Outlook ignore most modern CSS. */
export function renderEmail(content: EmailContent) {
  const button = content.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;"><tr><td bgcolor="#2563eb" style="border-radius:8px;"><a href="${escapeHtml(content.button.url)}" style="display:inline-block;padding:14px 28px;font-family:${font};font-size:16px;line-height:20px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:8px;">${escapeHtml(content.button.label)}</a></td></tr></table>`
    : "";
  const note = content.note
    ? `<p style="margin:0;font-size:14px;line-height:22px;color:#64748b;">${escapeHtml(content.note)}</p>`
    : "";

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(content.heading)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(content.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#f1f5f9">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:${font};">
<tr><td style="padding:0 4px 20px;">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td><img src="${siteUrl("/laughingwaffle-logo.png")}" width="36" height="36" alt="" style="display:block;border:0;border-radius:50%;"></td>
<td style="padding-left:10px;font-size:18px;line-height:24px;font-weight:700;color:#0f172a;">LaughingWaffle</td>
</tr></table>
</td></tr>
<tr><td bgcolor="#ffffff" style="padding:36px 32px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;">
<h1 style="margin:0 0 20px;font-size:24px;line-height:32px;font-weight:700;color:#0f172a;">${escapeHtml(content.heading)}</h1>
${content.name ? `<p style="margin:0 0 16px;font-size:16px;line-height:26px;color:#475569;">Hi ${escapeHtml(content.name)},</p>` : ""}
${content.blocks.map(renderBlock).join("\n")}
${button}
${note}
</td></tr>
<tr><td style="padding:20px 4px 0;font-size:13px;line-height:20px;color:#64748b;">
You are receiving this because you have a <a href="${siteUrl("/")}" style="color:#64748b;">LaughingWaffle</a> account.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  return { html, text: renderText(content) };
}
