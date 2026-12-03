/** Where the AI design mode's sample pictures live in the image bucket: one folder per account and scope. */
export const LIVE_SCOPE = "live";
export const sampleFolder = (accountId: string, scope: string): string => `ai-pages/sample/${accountId}/${scope}/`;
