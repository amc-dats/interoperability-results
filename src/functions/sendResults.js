const { app } = require("@azure/functions");
const sgMail = require("@sendgrid/mail");
const { renderResultsEmailHtml } = require("../lib/emailTemplate");

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.http("send-results", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "send-results",
  handler: async (request, context) => {
    let body;
    try {
      body = await request.json();
    } catch {
      return { status: 400, jsonBody: { ok: false, error: "Invalid JSON body" } };
    }

    const { email, resultsHtml } = body || {};
    if (!email || typeof email !== "string" || !EMAIL_RE.test(email)) {
      return { status: 400, jsonBody: { ok: false, error: "Missing or invalid email address" } };
    }

    const apiKey = process.env.SENDGRID_API_KEY;
    const fromEmail = process.env.SENDGRID_FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      context.warn(
        "send-results called but SendGrid is not configured (SENDGRID_API_KEY / SENDGRID_FROM_EMAIL app settings missing)",
      );
      return {
        status: 503,
        jsonBody: { ok: false, error: "Email delivery is not configured yet" },
      };
    }

    sgMail.setApiKey(apiKey);
    const html = renderResultsEmailHtml(resultsHtml);

    try {
      await sgMail.send({
        to: email,
        from: fromEmail,
        subject: "Your Interoperability Maturity Self-Assessment results",
        html,
      });
    } catch (err) {
      context.error("Failed to send results email", err);
      return { status: 500, jsonBody: { ok: false, error: "Failed to send email" } };
    }

    // `email` and `body` fall out of scope here once the handler returns --
    // never written to storage or logged.
    context.log("Results email sent");
    return { status: 200, jsonBody: { ok: true } };
  },
});
