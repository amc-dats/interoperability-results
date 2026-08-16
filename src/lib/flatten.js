// Flattens the frontend's nested SubmissionPayload into a flat Azure Table
// Storage entity -- per the brief's data model: "flat structure, no nested
// objects" so it exports cleanly to Excel/Power BI. Table Storage has no
// array type, so the one array field (regulatory environment) is joined
// into a single string. Nullable validation fields are omitted entirely
// rather than written as null, which is how Table Storage naturally shows
// up blank in an Excel/CSV export.
function flattenPayload(payload) {
  const entity = {
    partitionKey: "response",
    rowKey: payload.responseId,
    submittedAt: payload.timestamp ?? new Date().toISOString(),
    consent: !!payload.consent,
    wordingVariant: payload.wordingVariant ?? "",
  };

  const bc = payload.businessContext ?? {};
  entity.bc_productsOrServices = bc.productsOrServices ?? "";
  entity.bc_industrySector = bc.industrySector ?? "";
  entity.bc_industrySectorOther = bc.industrySectorOther ?? "";
  entity.bc_siteStructure = bc.siteStructure ?? "";
  entity.bc_geographicReach = bc.geographicReach ?? "";
  entity.bc_portfolioRange = bc.portfolioRange ?? "";
  entity.bc_regulatoryEnvironment = Array.isArray(bc.regulatoryEnvironment)
    ? bc.regulatoryEnvironment.join("; ")
    : "";
  entity.bc_regulatoryEnvironmentOther = bc.regulatoryEnvironmentOther ?? "";
  entity.bc_otEstateAgeDiversity = bc.otEstateAgeDiversity ?? "";
  entity.bc_sizeHeadcountBand = bc.sizeHeadcountBand ?? "";

  const assessment = payload.assessment ?? {};
  for (const [questionId, level] of Object.entries(assessment)) {
    entity[`q_${questionId}`] = level;
  }

  const scores = payload.scores ?? {};
  for (const [dim, score] of Object.entries(scores)) {
    entity[`score_${dim}`] = score;
  }

  const goals = payload.goals ?? {};
  for (const [key, level] of Object.entries(goals)) {
    entity[`goal_${key}`] = level;
  }

  const v = payload.validation;
  if (v) {
    if (v.utility != null) entity.val_utility = v.utility;
    if (v.effectiveness != null) entity.val_effectiveness = v.effectiveness;
    if (v.easeOfUse != null) entity.val_easeOfUse = v.easeOfUse;
    if (v.generality != null) entity.val_generality = v.generality;
    if (v.openText) entity.val_openText = v.openText;
  }

  return entity;
}

module.exports = { flattenPayload };
