import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import PrintDocumentAddress from "./print-document-address.vue";
import type { AnyAddressType } from "@/core/types";

function getLines(address: AnyAddressType): string[] {
  return mount(PrintDocumentAddress, { props: { address } })
    .findAll("span")
    .map((line) => line.text());
}

describe("PrintDocumentAddress", () => {
  it("prints the company above the person", () => {
    expect(getLines({ organization: "Acme", firstName: "Ann", lastName: "Lee", city: "Austin" })).toEqual([
      "Acme",
      "Ann Lee",
      "Austin",
    ]);
  });

  it("prints a company named like the address once", () => {
    expect(getLines({ organization: "Acme", name: "Acme", city: "Austin" })).toEqual(["Acme", "Austin"]);
  });
});
