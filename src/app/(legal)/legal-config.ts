// The legal pages read these. Prasaar is built and run by Artors; env vars can override each value.
export const LEGAL = {
  /** The company that operates Prasaar. */
  company: process.env.NEXT_PUBLIC_COMPANY_NAME ?? "Artors",
  product: "Prasaar",
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "ai@artors.in",
  /** DPDP Act grievance contact. A named person can be set with NEXT_PUBLIC_GRIEVANCE_OFFICER. */
  grievanceOfficer: process.env.NEXT_PUBLIC_GRIEVANCE_OFFICER ?? "Grievance Officer",
  address: process.env.NEXT_PUBLIC_COMPANY_ADDRESS ?? "4th Floor, Sapphire Mall, Gurugram, Haryana, India",
  updated: "17 December 2026",
};
