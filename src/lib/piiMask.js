/**
 * PII Masking Library for TVS Credit Agentic Ticketing
 *
 * Masks sensitive information before sending to external AI services.
 * Supports Indian mobile numbers, transaction IDs, amounts, PAN, and email.
 */

/**
 * PII patterns for Indian financial context
 */
const PII_PATTERNS = {
  // Transaction IDs: TXN followed by alphanumeric
  TXN: /TXN[0-9A-Z-]+/gi,

  // Indian mobile numbers (10 digits, may have +91 prefix)
  PHONE: /(\+91[\s-]?)?[6-9]\d{9}(?![0-9])/g,

  // Amounts with currency symbols
  AMOUNT: /(?:₹|Rs\.?|INR\s?)[\d,]+(?:\.\d{2})?/gi,

  // PAN numbers (10 character alphanumeric)
  PAN: /[A-Z]{5}[0-9]{4}[A-Z]{1}/g,

  // Email addresses
  EMAIL: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g,

  // Account numbers (8-18 digits, not starting with 6-9 to avoid phone conflicts)
  ACCOUNT: /\b[0-5]\d{7,17}\b/g,

  // Credit card numbers (16 digits with optional spaces/dashes)
  CARD: /\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}/g,
};

/**
 * Mask PII in text and return both masked text and token mapping
 * @param {string} text - Input text containing potential PII
 * @returns {Object} - { maskedText, tokens }
 */
function maskPII(text) {
  if (!text || typeof text !== "string") {
    return { maskedText: text || "", tokens: {} };
  }

  let maskedText = text;
  const tokens = {};
  let tokenCounter = 1;

  /**
   * NEW RULE:
   * Mask plain numeric amounts appearing after common keywords:
   * Matches: "amount 1540", "amt: 1540", "rs 1540", "rupee 1540", "inr 1540"
   *
   * This runs BEFORE the main currency-aware AMOUNT regex so cases without a currency symbol are handled.
   * We preserve the keyword and replace only the numeric portion with a token, e.g.:
   *   "amount [AMOUNT_1]"  (keeps context readable in logs/panel but masks value)
   *
   * Heuristic: capture 2-6 digit numbers (adjust if you expect larger values).
   */
  const amountKeywordRegex =
    /\b(?:amount|amt|rs|rupee|inr)\b[\s:\-]*([₹]?\s?\d{1,3}(?:,\d{3})*(?:\.\d{1,2})?|\d{2,6})/gi;
  maskedText = maskedText.replace(
    amountKeywordRegex,
    (fullMatch, numCapture) => {
      const tokenKey = `[AMOUNT_${tokenCounter}]`;
      // Store the original numeric substring (or the whole match if capture missing)
      tokens[tokenKey] = numCapture || fullMatch;
      tokenCounter++;
      // Replace only the numeric capture inside the fullMatch with token while keeping keyword
      // Example: "amount 1540" -> "amount [AMOUNT_1]"
      return fullMatch.replace(numCapture, tokenKey);
    }
  );

  // Process each PII type (existing logic preserved)

  // Process TXN first
  {
    const regex = new RegExp(PII_PATTERNS.TXN.source, PII_PATTERNS.TXN.flags);
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[TXN_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  // Phone
  {
    const regex = new RegExp(
      PII_PATTERNS.PHONE.source,
      PII_PATTERNS.PHONE.flags
    );
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[PHONE_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  // Amounts with currency symbol (original AMOUNT pattern)
  {
    const regex = new RegExp(
      PII_PATTERNS.AMOUNT.source,
      PII_PATTERNS.AMOUNT.flags
    );
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[AMOUNT_${tokenCounter}]`;
        // Avoid duplicating tokens for amounts already masked by keyword rule:
        if (!Object.values(tokens).includes(match)) {
          tokens[tokenKey] = match;
          maskedText = maskedText.replace(match, tokenKey);
          tokenCounter++;
        }
      });
    }
  }

  // Email
  {
    const regex = new RegExp(
      PII_PATTERNS.EMAIL.source,
      PII_PATTERNS.EMAIL.flags
    );
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[EMAIL_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  // PAN
  {
    const regex = new RegExp(PII_PATTERNS.PAN.source, PII_PATTERNS.PAN.flags);
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[PAN_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  // Account numbers
  {
    const regex = new RegExp(
      PII_PATTERNS.ACCOUNT.source,
      PII_PATTERNS.ACCOUNT.flags
    );
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[ACCOUNT_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  // Card numbers
  {
    const regex = new RegExp(PII_PATTERNS.CARD.source, PII_PATTERNS.CARD.flags);
    const matches = maskedText.match(regex);
    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[CARD_${tokenCounter}]`;
        tokens[tokenKey] = match;
        maskedText = maskedText.replace(match, tokenKey);
        tokenCounter++;
      });
    }
  }

  return {
    maskedText,
    tokens,
  };
}

/**
 * Restore PII from masked text using token mapping
 * @param {string} maskedText - Text with PII tokens
 * @param {Object} tokens - Token mapping from maskPII
 * @returns {string} - Text with PII restored
 */
function restorePII(maskedText, tokens) {
  if (!maskedText || !tokens) {
    return maskedText || "";
  }

  let restoredText = maskedText;

  Object.entries(tokens).forEach(([token, originalValue]) => {
    const regex = new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g");
    restoredText = restoredText.replace(regex, originalValue);
  });

  return restoredText;
}

/**
 * Extract PII tokens from text without masking
 * @param {string} text - Input text
 * @returns {Object} - PII tokens found
 */
function extractPII(text) {
  if (!text || typeof text !== "string") {
    return {};
  }

  const tokens = {};
  let tokenCounter = 1;

  Object.entries(PII_PATTERNS).forEach(([type, pattern]) => {
    const matches = text.match(pattern);

    if (matches) {
      matches.forEach((match) => {
        const tokenKey = `[${type}_${tokenCounter}]`;
        tokens[tokenKey] = match;
        tokenCounter++;
      });
    }
  });

  return tokens;
}

/**
 * Validate if text contains PII
 * @param {string} text - Input text
 * @returns {boolean} - True if PII detected
 */
function containsPII(text) {
  if (!text || typeof text !== "string") {
    return false;
  }

  return Object.values(PII_PATTERNS).some((pattern) => pattern.test(text));
}

export { maskPII, restorePII, extractPII, containsPII, PII_PATTERNS };
