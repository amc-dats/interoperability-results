// Flattens the Ceres-variant frontend's SubmissionPayload into a flat Azure
// Table Storage entity, mirroring flatten.js but for the internal-expert
// survey shape: no business context (every respondent is from Ceres), and
// a different, longer validation questionnaire (Internal Expert Validation
// Survey Plain -- Sections A/B/C) in place of the external 4-question one.
function flattenPayload(payload) {
  const entity = {
    partitionKey: "response",
    rowKey: payload.responseId,
    submittedAt: payload.timestamp ?? new Date().toISOString(),
    consent: !!payload.consent,
    wordingVariant: payload.wordingVariant ?? "",
  };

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
    // Section A -- about you
    if (v.yearsAtCeres) entity.ctx_yearsAtCeres = v.yearsAtCeres;
    if (v.area != null) entity.ctx_area = v.area;
    if (v.roleType != null) entity.ctx_roleType = v.roleType;
    // Section B -- core DSR constructs
    if (v.utility != null) entity.val_utility = v.utility;
    if (v.effectiveness != null) entity.val_effectiveness = v.effectiveness;
    if (v.easeOfUse != null) entity.val_easeOfUse = v.easeOfUse;
    if (v.generality != null) entity.val_generality = v.generality;
    if (v.usefulnessText) entity.val_usefulnessText = v.usefulnessText;
    // Section C -- additional context-expert questions
    if (v.problemValidity != null) entity.val_problemValidity = v.problemValidity;
    if (v.solutionFit != null) entity.val_solutionFit = v.solutionFit;
    if (v.roadmapValidity != null) entity.val_roadmapValidity = v.roadmapValidity;
    if (v.confidence != null) entity.val_confidence = v.confidence;
    if (v.concernsText) entity.val_concernsText = v.concernsText;
  }

  return entity;
}

module.exports = { flattenPayload };
