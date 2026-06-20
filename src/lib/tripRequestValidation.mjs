const CITY_MAX_LENGTH = 100;
const INTERESTS_MAX_LENGTH = 1_000;
const MAX_HISTORY_MESSAGES = 10;
const MAX_CONTEXT_BYTES = 100_000;

function cleanString(value, field, maxLength, { allowEmpty = false } = {}) {
  if (typeof value !== "string") throw new Error(`${field} must be a string.`);
  const cleaned = value.trim();
  if (!allowEmpty && cleaned.length < 2) throw new Error(`${field} is required.`);
  if (cleaned.length > maxLength) throw new Error(`${field} is too long.`);
  return cleaned;
}

export function validateTripRequest(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new Error("The request body must be a JSON object.");
  }
  const days = Number(input.days);
  if (!Number.isInteger(days) || days < 1 || days > 7) {
    throw new Error("days must be an integer between 1 and 7.");
  }
  const history = input.history ?? [];
  if (!Array.isArray(history) || history.length > MAX_HISTORY_MESSAGES) {
    throw new Error(`history may contain at most ${MAX_HISTORY_MESSAGES} messages.`);
  }
  for (const message of history) {
    if (!message || typeof message !== "object" || Array.isArray(message)) {
      throw new Error("Each history entry must be an object.");
    }
    if (message.sender !== "user" && message.sender !== "bot") {
      throw new Error("Each history sender must be user or bot.");
    }
    if (typeof message.text !== "string" || message.text.length > 2_000) {
      throw new Error("Each history message must contain bounded text.");
    }
  }
  const previousOptions = input.previousOptions ?? null;
  if (previousOptions !== null && (typeof previousOptions !== "object" || Array.isArray(previousOptions))) {
    throw new Error("previousOptions must be an object or null.");
  }
  if (Buffer.byteLength(JSON.stringify({ history, previousOptions }), "utf8") > MAX_CONTEXT_BYTES) {
    throw new Error("Planner context is too large.");
  }
  return {
    fromCity: cleanString(input.fromCity, "fromCity", CITY_MAX_LENGTH),
    toCity: cleanString(input.toCity, "toCity", CITY_MAX_LENGTH),
    days,
    interests: cleanString(input.interests ?? "", "interests", INTERESTS_MAX_LENGTH, { allowEmpty: true }),
    history,
    previousOptions,
  };
}
