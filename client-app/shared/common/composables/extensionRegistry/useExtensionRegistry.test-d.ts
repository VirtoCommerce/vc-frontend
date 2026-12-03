import { describe, expectTypeOf, it } from "vitest";
import { defineComponent } from "vue";
import { useExtensionRegistry } from "./useExtensionRegistry";
import type { Product } from "@/core/api/graphql/types";
import type { ExtensionCategoryType } from "@/shared/common/types/extensionRegistry";

const { register, registerContribution } = useExtensionRegistry();

const Widget = defineComponent({ template: "<span />" });

describe("register", () => {
  it("takes a component for any category but a decorate-only one, and refuses a contribution", () => {
    expectTypeOf(register).parameter(0).toEqualTypeOf<ExtensionCategoryType>();

    register("accountMenu", "name", { component: Widget });
    register("mobileMenu", "name", { component: Widget });

    // @ts-expect-error -- a contribution goes through registerContribution
    register("mobileMenu", "name", { use: () => ({ count: 1 }) });

    // @ts-expect-error -- signInMethods renders only contributions, so a component would never show
    register("signInMethods", "name", { component: Widget });

    // @ts-expect-error -- productMenu renders only contributions, so a component would never show
    register("productMenu", "name", { component: Widget });
  });

  it("gives a product action's condition the product", () => {
    register("productActions", "name", { component: Widget, condition: (product) => product.isConfigurable });

    expectTypeOf<Parameters<typeof register<"productActions">>[2]["condition"]>().toEqualTypeOf<
      ((product: Product) => boolean) | undefined
    >();

    // @ts-expect-error -- product actions are buttons the plugin draws, not data the host renders
    registerContribution("productActions", "name", { use: () => ({ count: 1 }) });
  });
});

describe("registerContribution", () => {
  it("takes only a category that declared a contributed shape — today, the two menus, signInMethods and productMenu", () => {
    expectTypeOf(registerContribution)
      .parameter(0)
      .toEqualTypeOf<"headerMenu" | "mobileMenu" | "signInMethods" | "productMenu">();

    registerContribution("headerMenu", "name", { use: () => ({ count: 1 }) });
    registerContribution("mobileMenu", "name", { use: () => ({ count: 1 }) });

    // @ts-expect-error -- accountMenu declares no contributed shape, so nothing would read this
    registerContribution("accountMenu", "name", { use: () => ({ count: 1 }) });
  });

  it("cannot be reached through a widened category", () => {
    const category = "accountMenu" as ExtensionCategoryType;

    expectTypeOf(category).not.toEqualTypeOf<"mobileMenu">();

    // @ts-expect-error -- the whole union is not a decorate-capable category
    registerContribution(category, "name", { use: () => ({ count: 1 }) });
  });

  it("takes only the shape the category declared", () => {
    expectTypeOf<Parameters<typeof registerContribution<"mobileMenu">>[2]>().toExtend<{ use: unknown }>();

    registerContribution("mobileMenu", "name", { use: () => ({}) });

    // @ts-expect-error -- mobileMenu contributes a count, not a label
    registerContribution("mobileMenu", "name", { use: () => ({ label: "x" }) });
    // @ts-expect-error -- headerMenu contributes a count, not a label
    registerContribution("headerMenu", "name", { use: () => ({ label: "x" }) });

    registerContribution("productMenu", "name", {
      use: () => ({ icon: "heart", label: (product: Product) => product.name, select: () => undefined }),
    });

    // @ts-expect-error -- a productMenu item carries an icon, a label and select, not a count
    registerContribution("productMenu", "name", { use: () => ({ count: 1 }) });
  });
});
