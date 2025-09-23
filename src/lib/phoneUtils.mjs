/**
 * Phone utilities for normalization and masking
 */

/**
 * Normalize phone number to standard format
 * @param {string} phone - Raw phone number
 * @returns {string} - Normalized phone number
 */
export function normalizePhone(phone) {
  if (!phone) return '';
  
  // Remove all non-digit characters
  const digits = phone.replace(/\D/g, '');
  
  // Handle Indian mobile numbers
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+${digits}`;
  }
  
  // Handle 10-digit numbers (assume Indian)
  if (digits.length === 10) {
    return `+91${digits}`;
  }
  
  // Return as-is if already in correct format
  return phone;
}

/**
 * Mask phone number for display (keep first 3 and last 2 digits)
 * @param {string} phone - Phone number to mask
 * @returns {string} - Masked phone number
 */
export function maskPhone(phone) {
  if (!phone) return '';
  
  const normalized = normalizePhone(phone);
  
  // Handle +91XXXXXXXXXX format
  if (normalized.startsWith('+91') && normalized.length === 13) {
    const digits = normalized.slice(3); // Remove +91
    return `+91 ${digits.slice(0, 2)}*****${digits.slice(-2)}`;
  }
  
  // Handle other formats
  if (normalized.length >= 6) {
    const start = normalized.slice(0, 3);
    const end = normalized.slice(-2);
    const middle = '*'.repeat(Math.max(1, normalized.length - 5));
    return `${start}${middle}${end}`;
  }
  
  return normalized;
}

/**
 * Extract phone number from text using PII masking patterns
 * @param {string} text - Text to search for phone numbers
 * @returns {string|null} - Extracted phone number or null
 */
export function extractPhoneFromText(text) {
  if (!text) return null;
  
  // Common Indian phone number patterns
  const patterns = [
    /\+91[\s-]?[6-9]\d{9}/g,
    /\+91[\s-]?[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}/g,
    /[6-9]\d{9}/g,
    /[6-9]\d{2}[\s-]?\d{3}[\s-]?\d{4}/g
  ];
  
  for (const pattern of patterns) {
    const matches = text.match(pattern);
    if (matches && matches.length > 0) {
      return normalizePhone(matches[0]);
    }
  }
  
  return null;
}
