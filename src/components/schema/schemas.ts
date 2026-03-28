/**
 * Pre-built JSON-LD schema objects for structured data
 */

export const organizationSchema = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  name: 'The Gym Dietitian',
  url: 'https://thegymdietitian.com',
  logo: 'https://thegymdietitian.com/logo.png',
  sameAs: [
    'https://www.instagram.com/thegymdietitian',
    'https://www.facebook.com/thegymdietitian',
  ],
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Raleigh',
    addressLocality: 'Raleigh',
    addressRegion: 'NC',
    postalCode: '27601',
    addressCountry: 'US',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    contactType: 'Customer Service',
    email: 'hello@thegymdietitian.com',
  },
};

export const personSchema = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Sandra Gaemmerler',
  url: 'https://thegymdietitian.com/about',
  image: 'https://thegymdietitian.com/sandra.jpg',
  jobTitle: 'Registered Dietitian',
  worksFor: {
    '@type': 'Organization',
    name: 'The Gym Dietitian',
  },
  knowsAbout: [
    'Nutrition',
    'Dietetics',
    'Fitness',
    'Sports Nutrition',
    'Meal Planning',
  ],
  sameAs: [
    'https://www.instagram.com/thegymdietitian',
    'https://www.linkedin.com/in/sandra-gaemmerler',
  ],
};

export const medicalBusinessSchema = {
  '@context': 'https://schema.org',
  '@type': 'MedicalBusiness',
  name: 'The Gym Dietitian',
  url: 'https://thegymdietitian.com',
  medicalSpecialty: 'Dietetics',
  knowsAbout: [
    'Medical Nutrition Therapy',
    'Personalized Nutrition',
    'Evidence-Based Nutrition',
  ],
};

export function webApplicationSchema(name: string, description: string) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name,
    description,
    url: 'https://thegymdietitian.com',
    applicationCategory: 'HealthApplication',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}
