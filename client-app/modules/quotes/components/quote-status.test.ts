import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import { createI18n } from "vue-i18n";
import { VcChip } from "@/ui-kit/components/molecules";
import QuoteStatus from "./quote-status.vue";

vi.mock("@/core/composables/useThemeContext", () => ({ useThemeContext: () => ({ themeContext: { value: {} } }) }));

const chipProps = (props = {}) =>
  mount(QuoteStatus, {
    props: { status: "New", ...props },
    global: {
      plugins: [createI18n({ legacy: false, locale: "en", messages: { en: {} } })],
      components: { VcChip },
      stubs: { VcIcon: true, VcTooltip: { template: '<div><slot name="trigger" /></div>' } },
    },
  })
    .getComponent(VcChip)
    .props();

describe("QuoteStatus", () => {
  it("cuts a long status by default, keeps it on one line without truncate, and wraps it on request", () => {
    expect(chipProps()).toMatchObject({ truncate: true, nowrap: true });
    expect(chipProps({ truncate: false })).toMatchObject({ truncate: false, nowrap: true });
    expect(chipProps({ wrap: true })).toMatchObject({ truncate: false, nowrap: false });
    expect(chipProps({ wrap: true, truncate: true })).toMatchObject({ truncate: false, nowrap: false });
  });
});
