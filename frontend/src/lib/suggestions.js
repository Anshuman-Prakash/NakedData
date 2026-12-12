const METRIC_ROLES = ["revenue", "profit", "quantity", "cost"];
const GROUP_ROLES = ["category", "region", "product", "status", "label", "customer"];
const MAX_GROUP_VALUES = 50;

function firstByRole(candidates, columns, roles) {
  for (const role of roles) {
    const hit = candidates.find((c) => columns[c]?.role === role);
    if (hit) return hit;
  }
  return candidates[0];
}

// Example questions built from the file's own columns, phrased with the
// keywords the backend's pandas step recognises (highest, share, trend...).
export function suggestQuestions(schema) {
  if (!schema?.columns) return [];
  const columns = schema.columns;
  const metric = firstByRole(schema.numeric_columns || [], columns, METRIC_ROLES);
  if (!metric) return [];

  const groups = (schema.categorical_columns || []).filter((c) => {
    const n = columns[c]?.n_unique ?? 0;
    return n >= 2 && n <= MAX_GROUP_VALUES;
  });
  const group = firstByRole(groups, columns, GROUP_ROLES);
  const otherGroup = groups.find((c) => c !== group);
  const date = (schema.date_columns || [])[0];

  const m = metric.toLowerCase();
  const questions = [`What is the total ${m}?`];
  if (group) questions.push(`Which ${group.toLowerCase()} has the highest ${m}?`);
  if (date) questions.push(`Show the monthly trend of ${m}`);
  if (otherGroup) questions.push(`What share of ${m} comes from each ${otherGroup.toLowerCase()}?`);
  else if (group) questions.push(`What is the average ${m} by ${group.toLowerCase()}?`);
  questions.push(`Are there any unusual values in ${m}?`);
  return questions;
}
