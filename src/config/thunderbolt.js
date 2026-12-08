// This is the public visitor link issued in the Thunderbolt dashboard, not
// an account token. Set VITE_THUNDERBOLT_ENABLED=false to omit all chat links.
export const THUNDERBOLT_CHAT_URL = import.meta.env.VITE_THUNDERBOLT_ENABLED === 'false'
  ? null
  : 'https://widget.thunderbolt.com/widget/?agent=2cf23072a84c1a5a6048f47a87ea9e877d4ad12a7678713429950e3e1f031b48'
