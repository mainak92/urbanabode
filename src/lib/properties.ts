export const properties = [
  {
    id: "urban-abode",
    name: "Urban Abode",
    area: "Himali Sahid Nagar",
    kind: "5-bedroom duplex",
    label: "Room for your whole world",
    description: "Bring everyone together in a five-bedroom duplex. A private base in Siliguri for a stay shared with family or friends.",
    inventory: ["duplex"],
    accent: "terracotta",
    highlights: ["5 bedrooms", "Entire duplex", "Private group stay"],
  },
  {
    id: "the-nest",
    name: "The Nest",
    area: "ITI More, Jyoti Nagar",
    kind: "6 independent units",
    label: "Your own little corner",
    description: "Find your own space at The Nest. Six independent units, each reserved separately, in Siliguri's Jyoti Nagar neighbourhood.",
    inventory: ["unit-1", "unit-2", "unit-3", "unit-4", "unit-5", "unit-6"],
    accent: "sage",
    highlights: ["Independent units", "Book one unit", "Jyoti Nagar location"],
  },
  {
    id: "serene-villa",
    name: "Serene Villa",
    area: "Dagapur, Gyan Jyoti More",
    kind: "4-bedroom villa",
    label: "A slower kind of getaway",
    description: "Settle into a four-bedroom villa in Dagapur. A whole-property stay with space to reconnect and make time for the people who matter.",
    inventory: ["villa"],
    accent: "sand",
    highlights: ["4 bedrooms", "Entire villa", "Dagapur location"],
  },
] as const;

export type PropertyId = typeof properties[number]["id"];
export type Property = typeof properties[number];
export type PropertySettings = { nightlyRate: number | null; tokenAmount: number | null; maxGuests: number | null };
export type PublicProperty = Property & PropertySettings & { bookable: boolean };

export function findProperty(id: string) {
  return properties.find((property) => property.id === id);
}
