const { app } = require("@azure/functions");
const { flattenPayload } = require("../lib/flattenCeres");
const { getTableClient } = require("../lib/tableClient");

const TABLE_NAME = "ResponsesCeres";

app.http("submit-assessment-ceres", {
  methods: ["POST"],
  authLevel: "anonymous",
  route: "submit-assessment-ceres",
  handler: async (request, context) => {
    let payload;
    try {
      payload = await request.json();
    } catch {
      return { status: 400, jsonBody: { ok: false, error: "Invalid JSON body" } };
    }

    if (!payload || typeof payload.responseId !== "string" || !payload.responseId) {
      return { status: 400, jsonBody: { ok: false, error: "Missing responseId" } };
    }

    // Defensive: this table must never receive an email address, even if a
    // future client accidentally includes one alongside the payload.
    if ("email" in payload) delete payload.email;

    const entity = flattenPayload(payload);

    try {
      const client = await getTableClient(TABLE_NAME);
      // insertOrReplace: a later validation-questionnaire submission for
      // the same responseId upserts onto the same row rather than erroring.
      await client.upsertEntity(entity, "Replace");
    } catch (err) {
      context.error("Failed to save Ceres response", err);
      return { status: 500, jsonBody: { ok: false, error: "Failed to save response" } };
    }

    context.log(`Saved Ceres response ${payload.responseId}`);
    return { status: 200, jsonBody: { ok: true, responseId: payload.responseId } };
  },
});
