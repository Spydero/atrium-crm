export type Portal = { portal: string; status: string };
export type Listing = {
  id: string;
  title: string;
  community: string;
  city: string;
  address?: string | null;
  lat?: number | null;
  lng?: number | null;
  placeId?: string | null;
  priceAed: number;
  beds: number;
  baths: number;
  areaSqft: number;
  status: string;
  propertyType: string;
  coverUrl?: string | null;
  portals: Portal[];
};

export const EMPTY_LISTINGS: Listing[] = [];

export const PROPERTY_TYPES = [
  { value: "APARTMENT", label: "Apartment" },
  { value: "VILLA", label: "Villa" },
  { value: "TOWNHOUSE", label: "Townhouse" },
  { value: "PENTHOUSE", label: "Penthouse" },
  { value: "OFFICE", label: "Office" },
  { value: "LAND", label: "Land" },
];

export function livePortalCount(portals: Portal[]) {
  return portals.filter((p) => p.status === "LIVE").length;
}

export function statusClass(status: string) {
  if (status === "ACTIVE") return "bg-accent-soft text-accent";
  if (status === "DRAFT") return "bg-[#eef1f4] text-muted";
  if (status === "SOLD" || status === "RESERVED") return "bg-mark-soft text-mark";
  return "bg-[#eef1f4] text-muted";
}
