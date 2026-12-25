/** Jeton HTML public fourni par Search Console pour https://www.quickshipdeals.com/. */
export const QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION = "RS8-rHk_i9vSwm9GkjHnnoguNOPWdubDxyQQFeNUOZg";

/** Conserve aussi le jeton éventuellement configuré pour Merchant Center ou un autre compte. */
export function googleVerificationTokens(configured?: string): string[] {
  return [...new Set([configured?.trim(), QUICKSHIPDEALS_SEARCH_CONSOLE_VERIFICATION].filter((token): token is string => Boolean(token)))];
}
