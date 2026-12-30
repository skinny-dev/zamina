/** Read apart from env(), because pages without secrets need it at build time. */
export const siteUrl = () => process.env.SITE_URL || "http://localhost:4310";
