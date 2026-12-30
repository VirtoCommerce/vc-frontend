import { cloneDeep as clone, isEqual, pick } from "lodash-es";
import { toCSV } from "../common";
import type { AnyAddressType } from "../../types";
import type { InputMemberAddressType, MemberAddressType } from "@/core/api/graphql/types";

export function toInputAddress(address: AnyAddressType): InputMemberAddressType {
  const newAddress = clone(address);

  (newAddress as InputMemberAddressType).key = newAddress.id;

  delete newAddress.id;
  delete newAddress.isDefault;
  delete newAddress.isFavorite;

  return newAddress as InputMemberAddressType;
}

export function getAddressName(address: AnyAddressType): string {
  const { countryCode, regionName, city, line1 } = address;
  return [countryCode, regionName, city, line1].filter(Boolean).join(", ");
}

/** The person of the address, or the address's own name without one. */
export function getAddressRecipient(address: Pick<MemberAddressType, "firstName" | "lastName" | "name">): string {
  return toCSV([address.firstName, address.lastName], " ") || address.name || "";
}

/** The recipient, or the organization without one. */
export function getAddressee(
  address: Pick<MemberAddressType, "firstName" | "lastName" | "name" | "organization">,
): string {
  return getAddressRecipient(address) || address.organization || "";
}

/**
 * Splits an address for a card whose title may be cut: the title is the city and the region, the lines are the rest.
 * Without them the street, then the country, becomes the title. No part is repeated and no line is empty.
 */
export function splitAddress(
  address: Pick<MemberAddressType, "line1" | "line2" | "city" | "regionName" | "postalCode">,
  country?: string | null,
): { title: string; lines: string[] } {
  const [title = "", ...lines] = [
    toCSV([address.city, address.regionName]),
    toCSV([address.line1, address.line2]),
    toCSV([country, address.postalCode]),
  ].filter(Boolean);

  return { title, lines };
}

export function stringifyAddress(address?: AnyAddressType | null): string {
  if (!address) {
    return "";
  }

  return [address.line1, address.line2, address.city, address.regionName, address.countryName, address.postalCode]
    .filter(Boolean)
    .join(" ");
}

export function isEqualAddresses(
  address1: AnyAddressType,
  address2: AnyAddressType,
  options: { skipDescription?: boolean; omitFields?: (keyof MemberAddressType)[] } = {},
): boolean {
  const { skipDescription = true } = options;
  let verifiableProperties: Array<keyof MemberAddressType> = [
    "firstName",
    "lastName",
    "city",
    "line1",
    "line2",
    "countryCode",
    "regionId",
    "postalCode",
    "phone",
    "email",
  ];

  if (!skipDescription) {
    verifiableProperties.push("description");
  }

  if (options.omitFields) {
    verifiableProperties = verifiableProperties.filter((prop) => !options.omitFields?.includes(prop));
  }

  const first = pick(address1, verifiableProperties);
  const second = pick(address2, verifiableProperties);

  return isEqual(first, second);
}

export function isMemberAddressType(address: AnyAddressType): address is MemberAddressType {
  return typeof address === "object" && address !== null && "description" in address;
}
