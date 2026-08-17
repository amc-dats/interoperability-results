const { app } = require("@azure/functions");
const { renderResultsEmailHtml } = require("../lib/emailTemplate");

const SMTP2GO_ENDPOINT = "https://api.smtp2go.com/v3/email/send";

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

    const apiKey = process.env.SMTP2GO_API_KEY;
    const fromEmail = process.env.SMTP2GO_FROM_EMAIL;
    if (!apiKey || !fromEmail) {
      context.warn(
        "send-results called but SMTP2GO is not configured (SMTP2GO_API_KEY / SMTP2GO_FROM_EMAIL app settings missing)",
      );
      return {
        status: 503,
        jsonBody: { ok: false, error: "Email delivery is not configured yet" },
      };
    }

    const html = renderResultsEmailHtml(resultsHtml);

    try {
      const response = await fetch(SMTP2GO_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          "X-Smtp2go-Api-Key": apiKey,
        },
        body: JSON.stringify({
          sender: fromEmail,
          to: [email],
          subject: "Your Interoperability Maturity Self-Assessment results",
          html_body: html,
        }),
      });

      const result = await response.json();
      if (!response.ok || result?.data?.failed || result?.data?.failures?.length) {
        context.error("SMTP2GO rejected the send request", result);
        return { status: 500, jsonBody: { ok: false, error: "Failed to send email" } };
      }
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
