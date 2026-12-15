export const SEO_ORIGIN = 'https://www.rifkando.com';
export const DEFAULT_SEO_IMAGE = `${SEO_ORIGIN}/rifkando-app-icon-512.png`;

export const getHomepageSchema = (description) => [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'rifKANDO',
    url: SEO_ORIGIN,
    logo: DEFAULT_SEO_IMAGE,
    description,
    // An origin story, not a postal address or a customer-facing location.
    foundingLocation: { '@type': 'Place', name: 'Kassita, Rif, Morocco' },
  },
  { '@context': 'https://schema.org', '@type': 'WebSite', name: 'rifKANDO', url: SEO_ORIGIN },
];
