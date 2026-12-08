/**
 * Funny desi messages for HTTP status codes
 * The heart and soul of log-bhai 🥳
 */

const FUNNY_MESSAGES = {
  // 2xx Success
  200: "Wah bhai, request successful! 🥳",
  201: "Bhai ne naya resource bana diya! 🚀",
  202: "Request accept kar liya bhai, process hoga! ⏳",
  204: "Kaam ho gaya, par kuch dikhane ko nahi hai! 🤷",

  // 3xx Redirect
  301: "Bhai, doosre raste se jao! 🏃 (Permanent)",
  302: "Bhai, doosre raste se jao! 🏃 (Temporary)",
  304: "Kuch nahi badla bhai, cache se kaam chala lo! 💾",

  // 4xx Client Errors
  400: "Bhai, request mein kuch gadbad hai! 😭",
  401: "Pehle login kar bhai! 🔐",
  403: "Entry nahi milegi bhai! 🚫",
  404: "Bhai, ye endpoint toh mila hi nahi! 💀",
  405: "Ye method allow nahi hai bhai! 🚷",
  408: "Bhai, tu deri se aaya, timeout ho gaya! ⏰",
  409: "Conflict ho gaya bhai, dobara try kar! ⚔️",
  410: "Ye toh gaya bhai, ab wapas nahi aayega! 👋",
  413: "Arre bhai, itna bada payload? Kam kar! 📦",
  422: "Bhai, data samajh nahi aaya! 🤔",
  429: "Arre bhai, kitna spam karega? 🐢",

  // 5xx Server Errors
  500: "Bhai, server ki tabiyat kharab hai! 💀",
  501: "Ye feature abhi nahi bana bhai! 🚧",
  502: "Gateway confused hai bhai! 🤯",
  503: "Server abhi chai break pe hai! ☕",
  504: "Gateway timeout - upstream bhai so gaya! 😴",
  507: "Storage full hai bhai, jagah bana! 💾",
};

/**
 * Get funny message for status code
 * @param {number} statusCode
 * @returns {string}
 */
function getFunnyMessage(statusCode) {
  return FUNNY_MESSAGES[statusCode] || `Status ${statusCode} - Bhai, ye kya ho gaya? 🤷`;
}

/**
 * Check if status code has a custom funny message
 * @param {number} statusCode
 * @returns {boolean}
 */
function hasCustomMessage(statusCode) {
  return statusCode in FUNNY_MESSAGES;
}

module.exports = {
  FUNNY_MESSAGES,
  getFunnyMessage,
  hasCustomMessage,
};