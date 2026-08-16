// Wraps the frontend-rendered results summary (score table + immediate
// actions -- see webapp/src/lib/emailSummary.ts) in the email shell. The
// Function App has no access to the question/roadmap data needed to
// compute that content itself, so it only supplies the outer template.
function renderResultsEmailHtml(resultsHtml) {
  return `<!doctype html>
<html>
  <body style="font-family: -apple-system, 'Segoe UI', Roboto, sans-serif; color:#0b0b0b; max-width:640px; margin:0 auto; padding:24px;">
    <h1 style="font-size:20px;">Your Interoperability Maturity Self-Assessment results</h1>
    <p style="color:#52514e;font-size:13px;">
      Thank you for completing the self-assessment. Your results are below.
    </p>
    ${resultsHtml || "<p>No results were provided.</p>"}
    <hr style="border:none;border-top:1px solid #e1e0d9;margin:24px 0;" />
    <p style="color:#898781;font-size:12px;">
      This email was sent because you requested your results. Your email
      address was used only to send this message and has not been stored.
    </p>
  </body>
</html>`;
}

module.exports = { renderResultsEmailHtml };
