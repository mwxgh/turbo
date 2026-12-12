/**
 * Ko-fi page of "Buy me a coffee" (public; donations go to the owner's PayPal, no key in the app).
 * Empty: the account menu shows no "Buy me a coffee".
 */
export const SUPPORT_URL = 'https://ko-fi.com/novamei'

/** Only a Ko-fi page is linked: a typo or another host shows nothing. */
export const supportUrl = (url: string = SUPPORT_URL): string | null =>
  /^https:\/\/ko-fi\.com\/[\w-]+$/.test(url) ? url : null

/** Ko-fi's own donation panel of a page, for an iframe (no feed, no page chrome). */
export const supportEmbedUrl = (url: string) =>
  `${url}/?hidefeed=true&widget=true&embed=true&preview=true`
