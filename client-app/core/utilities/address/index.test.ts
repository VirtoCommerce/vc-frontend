// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  toInputAddress,
  getAddressee,
  getAddressName,
  getAddressRecipient,
  isEqualAddresses,
  isMemberAddressType,
  splitAddress,
  stringifyAddress,
} from "./index";
import type { AnyAddressType } from "../../types";
import type { MemberAddressType, InputMemberAddressType, OrderAddressType } from "@/core/api/graphql/types";

describe("getAddressRecipient", () => {
  it.each([
    [{ firstName: "Ann", lastName: "Lee", name: "Office" }, "Ann Lee"],
    [{ firstName: "", lastName: undefined, name: "Office" }, "Office"],
    [{}, ""],
  ])("names %o as %s", (address, expected) => {
    expect(getAddressRecipient(address)).toBe(expected);
  });
});

describe("getAddressee", () => {
  it.each([
    [{ firstName: "Ann", lastName: "Lee", name: "Office", organization: "Acme" }, "Ann Lee"],
    [{ firstName: "", name: "Office", organization: "Acme" }, "Office"],
    [{ firstName: "", name: "", organization: "Acme" }, "Acme"],
    [{}, ""],
  ])("names %o as %s", (address, expected) => {
    expect(getAddressee(address)).toBe(expected);
  });
});

describe("splitAddress", () => {
  const empty = { line1: "", postalCode: "" };
  const street = { line1: "Main st 1", line2: "Suite 5" };
  const locality = { city: "Austin", regionName: "Texas" };

  it.each([
    ["the city and the region", { ...street, ...locality }, "Austin, Texas", ["Main st 1, Suite 5", "USA, 78701"]],
    ["the region alone", { ...street, regionName: "Texas" }, "Texas", ["Main st 1, Suite 5", "USA, 78701"]],
    ["the street without them", street, "Main st 1, Suite 5", ["USA, 78701"]],
    ["the country without a street too", {}, "USA, 78701", []],
  ])("titles the address with %s", (_, parts, title, lines) => {
    expect(splitAddress({ ...empty, postalCode: "78701", ...parts }, "USA")).toEqual({ title, lines });
  });

  it("leaves no empty line", () => {
    expect(splitAddress({ ...empty, ...locality })).toEqual({ title: "Austin, Texas", lines: [] });
    expect(splitAddress(empty)).toEqual({ title: "", lines: [] });
  });
});

describe("toInputAddress", () => {
  it("should convert a AnyAddressType to InputMemberAddressType correctly", () => {
    const address: AnyAddressType = {
      id: "123",
      isDefault: true,
      isFavorite: false,
      firstName: "John",
      lastName: "Doe",
      city: "New York",
      countryName: "USA",
      line1: "123 Main St",
      countryCode: "US",
      description: "Home Address",
      postalCode: "10001",
    };

    const expected: InputMemberAddressType = {
      key: "123",
      firstName: "John",
      lastName: "Doe",
      city: "New York",
      countryName: "USA",
      line1: "123 Main St",
      countryCode: "US",
      description: "Home Address",
      postalCode: "10001",
    };

    const result = toInputAddress(address);

    expect(result).toEqual(expected);
  });

  it("should handle addresses with optional fields missing", () => {
    const address: AnyAddressType = {
      id: "456",
      isDefault: false,
      isFavorite: true,
      city: "Los Angeles",
      line1: "456 Elm St",
      countryCode: "US",
      postalCode: "90001",
    };

    const expected: InputMemberAddressType = {
      key: "456",
      city: "Los Angeles",
      line1: "456 Elm St",
      countryCode: "US",
      postalCode: "90001",
    };

    const result = toInputAddress(address);

    expect(result).toEqual(expected);
    expect(result.firstName).toBeUndefined();
    expect(result.lastName).toBeUndefined();
    expect(result.description).toBeUndefined();
  });

  it("should throw an error when address is null", () => {
    expect(() => {
      toInputAddress(null as unknown as AnyAddressType);
    }).toThrow();
  });

  it("should throw an error when address is undefined", () => {
    expect(() => {
      toInputAddress(undefined as unknown as AnyAddressType);
    }).toThrow();
  });
});

describe("getAddressName", () => {
  it("should return a concatenated address name with all fields present", () => {
    const address: AnyAddressType = {
      countryCode: "US",
      regionName: "California",
      city: "San Francisco",
      line1: "789 Market St",
    };

    const result = getAddressName(address);

    expect(result).toBe("US, California, San Francisco, 789 Market St");
  });

  it("should handle address with some missing fields properly", () => {
    const address: AnyAddressType = {
      countryCode: "US",
      regionName: "California",
    };

    const result = getAddressName(address);

    expect(result).toBe("US, California");
  });

  it("should return an empty string if all fields are missing or falsy", () => {
    const address: AnyAddressType = {};

    const result = getAddressName(address);

    expect(result).toBe("");
  });

  it("should throw an error when address is null", () => {
    expect(() => {
      getAddressName(null as unknown as AnyAddressType);
    }).toThrow();
  });

  it("should throw an error when address is undefined", () => {
    expect(() => {
      getAddressName(undefined as unknown as AnyAddressType);
    }).toThrow();
  });
});

describe("stringifyAddress", () => {
  it("should return a single string with all address parts joined by spaces when all fields are present", () => {
    const address: AnyAddressType = {
      line1: "123 Main St",
      line2: "Apt 4B",
      city: "San Francisco",
      regionName: "California",
      countryName: "United States",
      postalCode: "94105",
    };

    const result = stringifyAddress(address);

    expect(result).toBe("123 Main St Apt 4B San Francisco California United States 94105");
  });

  it("should filter out missing fields when joining address parts", () => {
    const address: AnyAddressType = {
      line1: "456 Market St",
      city: "San Francisco",
      countryName: "United States",
      postalCode: "94105",
    };

    const result = stringifyAddress(address);

    expect(result).toBe("456 Market St San Francisco United States 94105");
  });

  it("should handle address with minimal fields properly", () => {
    const address: AnyAddressType = {
      line1: "789 Mission St",
      postalCode: "94103",
    };

    const result = stringifyAddress(address);

    expect(result).toBe("789 Mission St 94103");
  });

  it("should return empty string when address object is empty", () => {
    const address: AnyAddressType = {};

    const result = stringifyAddress(address);

    expect(result).toBe("");
  });

  it("should return empty string when address is undefined", () => {
    const result = stringifyAddress();

    expect(result).toBe("");
  });

  it("should return empty string when address is null", () => {
    const result = stringifyAddress(null);

    expect(result).toBe("");
  });

  it("should handle address with all falsy values and return empty string", () => {
    const address: AnyAddressType = {
      line1: "",
      line2: undefined,
      city: null as unknown as string,
      regionName: "",
      countryName: undefined,
      postalCode: "",
    };

    const result = stringifyAddress(address);

    expect(result).toBe("");
  });
});

describe("isEqualAddresses", () => {
  const baseAddress: AnyAddressType = {
    firstName: "Alice",
    lastName: "Wonderland",
    city: "Wonder City",
    line1: "123 Fantasy Rd",
    line2: "Suite 100",
    countryCode: "FA",
    regionId: "FAN",
    postalCode: "00000",
    phone: "123-456-7890",
    email: "alice@example.com",
    description: "Primary Residence",
  };

  it("should return true for identical addresses with default options", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress };

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(true);
  });

  it("should return false when a verifiable property differs", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress, city: "Different City" };

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(false);
  });

  it("should ignore description by default", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress, description: "Secondary Residence" };

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(true);
  });

  it("should consider description when skipDescription is false", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress, description: "Secondary Residence" };

    const result = isEqualAddresses(address1, address2, { skipDescription: false });

    expect(result).toBe(false);
  });

  it("should handle addresses of different types", () => {
    const address1: MemberAddressType = {
      id: "1",
      isDefault: true,
      isFavorite: false,
      firstName: "Charlie",
      lastName: "Brown",
      city: "Peanuts Town",
      line1: "1 Snoopy St",
      countryCode: "US",
      postalCode: "12345",
    };

    const address2: OrderAddressType = {
      id: "2",
      firstName: "Charlie",
      lastName: "Brown",
      city: "Peanuts Town",
      line1: "1 Snoopy St",
      countryCode: "US",
      postalCode: "12345",
    };

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(true);
  });

  it("should return false if one address lacks a verifiable property", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress };
    delete address2.email;

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(false);
  });

  it("should return true if both addresses are missing the same optional fields", () => {
    const address1 = { ...baseAddress };
    const address2 = { ...baseAddress };
    delete address1.line2;
    delete address2.line2;

    const result = isEqualAddresses(address1, address2);

    expect(result).toBe(true);
  });
});

describe("isMemberAddressType", () => {
  it("should return true if address has a description property", () => {
    const address: AnyAddressType = {
      description: "Office Address",
    };

    const result = isMemberAddressType(address);

    expect(result).toBe(true);
  });

  it("should return false if address lacks the description property", () => {
    const address: AnyAddressType = {
      firstName: "Bob",
      lastName: "Builder",
    };

    const result = isMemberAddressType(address);

    expect(result).toBe(false);
  });

  it("should return true even if description is undefined", () => {
    const addressWithUndefined: AnyAddressType = {
      description: undefined,
    };

    expect(isMemberAddressType(addressWithUndefined)).toBe(true);
  });

  it("should return false when address is null", () => {
    const result = isMemberAddressType(null as unknown as AnyAddressType);
    expect(result).toBe(false);
  });

  it("should return false when address is undefined", () => {
    const result = isMemberAddressType(undefined as unknown as AnyAddressType);
    expect(result).toBe(false);
  });
});
