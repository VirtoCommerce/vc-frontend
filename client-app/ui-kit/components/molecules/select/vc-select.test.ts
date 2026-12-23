import { enableAutoUnmount, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, expectTypeOf, it, onTestFinished, vi } from "vitest";
import { computed, defineComponent, h, nextTick, reactive, ref } from "vue";
import * as UIKitComponents from "@/ui-kit/components";
import { describeScrollBox } from "@/ui-kit/test-mocks/describe-scroll-box.mock";
import {
  ANSWERS,
  ITEMS,
  MOUNT_OPTIONS,
  SEARCH_DEBOUNCE_MS,
  SELECTED,
  WITH_MESSAGES,
  announced,
  isSelectAllDisabled,
  mountWithReactiveProps,
  noop,
  selectAllProps,
  unhandledSelectAllProps,
} from "@/ui-kit/test-mocks/vc-select-harness.mock";
import { createWrapperFactory } from "@/ui-kit/test-mocks/wrapper-factory";
import { focusFirstElement } from "@/ui-kit/utilities/focus";
import VcSelect from "./vc-select.vue";
import type { SelectMountOptionsType } from "@/ui-kit/test-mocks/vc-select-harness.mock";
import type { VueWrapper } from "@vue/test-utils";
import type { ComponentProps } from "vue-component-type-helpers";

// VcScrollbar debounces its edge measurement by 100 ms.
const SCROLLBAR_SETTLE_MS = 160;

function useFakeTimersInTest() {
  vi.useFakeTimers();
  onTestFinished(() => {
    vi.useRealTimers();
  });
}

async function afterContentSettles() {
  await vi.advanceTimersByTimeAsync(SCROLLBAR_SETTLE_MS);
}

const OBJECT_ITEMS = [
  { id: "1", name: "Albania" },
  { id: "2", name: "Belgium" },
];

// "bel" prefixes Belgium and sits inside Abel: tells includes from startsWith and pins the
// order in which prefix matches are hoisted.
const AFFIX_ITEMS = ["Abel", "Belgium"];

enableAutoUnmount(afterEach);

const mountSelect = createWrapperFactory(mount, VcSelect, MOUNT_OPTIONS);

// Mounted untyped, items are `unknown`, which has no keys to name; the fixtures name real ones.
type HarnessPropsType = Omit<NonNullable<SelectMountOptionsType["props"]>, "textField" | "valueField"> &
  Partial<Record<"textField" | "valueField", string | ((item: never) => unknown)>>;

function createWrapper(props: HarnessPropsType, slots?: SelectMountOptionsType["slots"]) {
  return mountSelect({ props: props as SelectMountOptionsType["props"], slots });
}

function createWrapperWithMessages(props: HarnessPropsType) {
  return mountSelect({ props: props as SelectMountOptionsType["props"], global: WITH_MESSAGES });
}

function spyOnWarn() {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
  onTestFinished(() => warn.mockRestore());

  return warn;
}

describe("VcSelect", () => {
  describe("rendering", () => {
    it("renders a combobox input and one option per item", () => {
      const wrapper = createWrapper({ items: ITEMS });

      expect(wrapper.get("input").attributes("role")).toBe("combobox");
      expect(wrapper.findAll('[role="option"]')).toHaveLength(ITEMS.length);
    });

    it("shows the no-options row for an empty item list", () => {
      const wrapper = createWrapper({ items: [] });

      expect(wrapper.get('[role="option"]').text()).toBe("ui_kit.select.no_options");
    });

    it.each([
      ["the options", { items: ITEMS }],
      ["the no-options row", { items: [] }],
      ["the loading row", { items: [], loading: true }],
    ])("draws the separators through the divider of %s", (_label, props) => {
      const wrapper = createWrapper(props);
      const rows = wrapper.findAllComponents(UIKitComponents.VcMenuItem);

      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((row) => row.props("withDivider"))).toBe(true);
    });

    it("labels a falsy option with itself under textField", () => {
      const wrapper = createWrapper({ items: [0, 1], textField: "name" });

      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["0", ""]);
    });
  });

  describe("single selection", () => {
    it("emits the item itself when no valueField is set", async () => {
      const wrapper = createWrapper({ items: ITEMS });

      await wrapper.findAll('[role="option"]')[1].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([["Belgium"]]);
      expect(wrapper.emitted("change")).toEqual([["Belgium"]]);
    });

    it("emits the valueField value when valueField is set", async () => {
      const wrapper = createWrapper({ items: OBJECT_ITEMS, textField: "name", valueField: "id" });

      await wrapper.findAll('[role="option"]')[1].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([["2"]]);
    });

    it("does not re-emit when the same value is picked twice", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });

      await wrapper.findAll('[role="option"]')[1].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    });

    it("re-emits for a deep-equal but distinct object", async () => {
      const items = [{ code: "al" }, { code: "be" }];
      const wrapper = createWrapper({ items, textField: "code", modelValue: { code: "be" } });

      await wrapper.findAll('[role="option"]')[1].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[items[1]]]);
    });

    it("shows the placeholder for an empty model value", () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        modelValue: "",
        placeholder: "Pick one",
      });

      expect(wrapper.get("input").attributes("placeholder")).toBe("Pick one");
    });

    it("does not leak an unmatched valueField model into the field", () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        modelValue: "does-not-exist",
        placeholder: "Pick one",
      });

      expect(wrapper.get("input").attributes("placeholder")).toBe("Pick one");
    });

    it("keeps the label of a valueField selection that the next items no longer carry", async () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        modelValue: "2",
        placeholder: "Pick one",
      });

      await wrapper.setProps({ items: [{ id: "3", name: "China" }] });

      expect(wrapper.get<HTMLInputElement>("input").element.value).toBe("Belgium");
    });

    it("drops the remembered label once the model moves to a value the items do not carry", async () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        modelValue: "2",
        placeholder: "Pick one",
      });

      await wrapper.setProps({ items: [{ id: "3", name: "China" }], modelValue: "does-not-exist" });

      expect(wrapper.get<HTMLInputElement>("input").element.value).toBe("");
      expect(wrapper.get("input").attributes("placeholder")).toBe("Pick one");
    });

    it("marks the selected option with aria-selected", () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });

      const flags = wrapper.findAll('[role="option"]').map((option) => option.attributes("aria-selected"));

      expect(flags).toEqual(["false", "true", "false"]);
    });
  });

  describe("multiple selection", () => {
    it("treats a valueless multiple attribute as true", () => {
      const wrapper = createWrapper({
        items: ITEMS,
        multiple: "",
        modelValue: [],
      });

      expect(wrapper.findAll('[role="option"] .vc-checkbox')).toHaveLength(ITEMS.length);
    });

    it.each([
      ["primitive values by value", ITEMS, ["Belgium"], ["false", "true", "false"]],
      [
        "object values deeply",
        [{ code: "al" }, { code: "be" }, { code: "cn" }],
        [{ code: "be" }],
        ["false", "true", "false"],
      ],
      [
        "a mixed model by kind",
        [{ code: "al" }, "Belgium", { code: "cn" }],
        [{ code: "al" }, "Belgium"],
        ["true", "true", "false"],
      ],
    ])("checks the rows the model holds, matching %s", (_label, items, modelValue, expected) => {
      const wrapper = createWrapper({ items, multiple: true, modelValue, textField: (item: unknown) => String(item) });

      expect(wrapper.findAll('[role="option"]').map((option) => option.attributes("aria-selected"))).toEqual(expected);
    });

    it("adds an item to the array", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: ["Albania"] });

      await wrapper.findAll('[role="option"]')[1].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[["Albania", "Belgium"]]]);
    });

    it("removes an already selected item", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: ["Albania", "Belgium"] });

      await wrapper.findAll('[role="option"]')[0].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[["Belgium"]]]);
    });

    it("shows the selected count as the placeholder instead of item text", () => {
      const wrapper = createWrapperWithMessages({
        items: ITEMS,
        multiple: true,
        modelValue: ["Albania", "Belgium"],
      });

      expect(wrapper.get("input").attributes("placeholder")).toBe("2 items selected");
    });

    it("marks an item selected by its valueField, whatever object the model holds it in", () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        multiple: true,
        modelValue: [{ id: "2", name: "Belgium, as loaded before" }],
      });

      const flags = wrapper.findAll('[role="option"]').map((option) => option.attributes("aria-selected"));

      expect(flags).toEqual(["false", "true"]);
    });

    it("emits whole items with valueField set", async () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        multiple: true,
        modelValue: [],
      });

      await wrapper.findAll('[role="option"]')[0].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[OBJECT_ITEMS[0]]]]);
      expect(wrapper.emitted("change")).toEqual([[[OBJECT_ITEMS[0]]]]);
    });

    it("removes an item by its valueField when a refetch holds it in a new object", async () => {
      const stale = { id: "1", name: "Albania, as loaded before" };
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        valueField: "id",
        multiple: true,
        modelValue: [stale, OBJECT_ITEMS[1]],
      });

      await wrapper.findAll('[role="option"]')[0].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[OBJECT_ITEMS[1]]]]);
    });

    it("removes an item deeply equal to the option without valueField", async () => {
      const wrapper = createWrapper({
        items: OBJECT_ITEMS,
        textField: "name",
        multiple: true,
        modelValue: [{ ...OBJECT_ITEMS[0] }],
      });

      await wrapper.findAll('[role="option"]')[0].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[]]]);
    });

    it("types the model as the items with any valueField, whatever the value type", () => {
      type BuyerType = { id: string; rank: number };
      type MultiplePropsType<T> = ComponentProps<typeof VcSelect<T, string, true>>;

      expectTypeOf<{
        items: BuyerType[];
        multiple: true;
        valueField: "rank";
        modelValue: BuyerType[];
      }>().toExtend<MultiplePropsType<BuyerType>>();
      expectTypeOf<{ items: BuyerType[]; multiple: true; valueField: "id"; modelValue: string[] }>().not.toExtend<
        Pick<MultiplePropsType<BuyerType>, "modelValue">
      >();

      function checkMultipleProps<T>(props: MultiplePropsType<T>) {
        return props;
      }

      const buyers: BuyerType[] = [];
      const picked: BuyerType[] = [];
      const ids: string[] = [];

      checkMultipleProps({ items: buyers, multiple: true, valueField: "id", modelValue: picked });
      checkMultipleProps({
        items: buyers,
        multiple: true,
        valueField: "id",
        // @ts-expect-error -- a multiple model holds items, not valueField ids
        modelValue: ids,
      });
    });

    it("treats an uninitialised model as empty", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true });

      await wrapper.findAll('[role="option"]')[0].trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[["Albania"]]]);
    });

    it("marks the listbox as multiselectable", () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: [] });

      expect(wrapper.get('[role="listbox"]').attributes("aria-multiselectable")).toBe("true");
    });

    it("leaves aria-multiselectable off in single mode", () => {
      const wrapper = createWrapper({ items: ITEMS });

      expect(wrapper.get('[role="listbox"]').attributes("aria-multiselectable")).toBeUndefined();
    });

    describe("a primitive model over object items without valueField", () => {
      const primitiveWarning = "the model holds a primitive but the items are objects";
      const warned = (warn: ReturnType<typeof spyOnWarn>) =>
        warn.mock.calls.some(([message]) => String(message).includes(primitiveWarning));

      it.each([
        ["a single id", { modelValue: "1" }, true],
        ["the item itself", { modelValue: OBJECT_ITEMS[0] }, false],
        ["no model yet", { modelValue: undefined }, false],
        ["an id with valueField", { valueField: "id", modelValue: "1" }, false],
      ])(
        "warns for %s only when the model holds ids and no valueField maps the object items",
        (_label, props, warns) => {
          const warn = spyOnWarn();

          createWrapper({ items: OBJECT_ITEMS, textField: "name", ...props });

          expect(warned(warn)).toBe(warns);
        },
      );

      it("stays quiet for a primitive that is one of mixed items", () => {
        const warn = spyOnWarn();

        createWrapper({ items: ["Other", ...OBJECT_ITEMS], modelValue: "Other" });

        expect(warned(warn)).toBe(false);
      });

      it("warns once, and also for objects pushed into the same items array", async () => {
        const warn = spyOnWarn();
        const items = reactive<unknown[]>(["Other"]);
        const model = ref<unknown>("1");

        mountWithReactiveProps(() => ({ items, modelValue: model.value }));
        await nextTick();

        expect(warned(warn)).toBe(false);

        items.push(...OBJECT_ITEMS);
        await nextTick();

        expect(warned(warn)).toBe(true);

        model.value = "2";
        await nextTick();

        expect(warn.mock.calls.filter(([message]) => String(message).includes(primitiveWarning))).toHaveLength(1);
      });

      it("stays quiet for primitive items", () => {
        const warn = spyOnWarn();

        createWrapper({ items: ITEMS, modelValue: "Albania" });

        expect(warned(warn)).toBe(false);
      });
    });

    describe("a multiple model of values instead of items", () => {
      const valuesWarning = "a `multiple` model holds items, not `value-field` values";
      const warned = (warn: ReturnType<typeof spyOnWarn>) =>
        warn.mock.calls.filter(([message]) => String(message).includes(valuesWarning)).length;

      it.each([
        ["with valueField", { valueField: "id" }],
        ["without valueField", {}],
      ])("warns once in development %s", async (_label, props) => {
        const warn = spyOnWarn();
        const wrapper = createWrapper({
          items: OBJECT_ITEMS,
          textField: "name",
          multiple: true,
          modelValue: ["1"],
          ...props,
        });

        await wrapper.setProps({ modelValue: ["1", "2"] });

        expect(warn).toHaveBeenCalledOnce();
        expect(warned(warn)).toBe(1);
      });

      it.each([
        ["the items themselves", [...OBJECT_ITEMS]],
        ["an item that is not on the loaded page", [{ id: "9", name: "Zambia" }]],
        ["a null entry", [null]],
      ])("stays quiet for %s", (_label, modelValue) => {
        const warn = spyOnWarn();

        expect(() =>
          createWrapper({ items: OBJECT_ITEMS, textField: "name", valueField: "id", multiple: true, modelValue }),
        ).not.toThrow();
        expect(warn).not.toHaveBeenCalled();
      });

      it("stays quiet for items under an accessor valueField", () => {
        const warn = spyOnWarn();

        createWrapper({
          items: OBJECT_ITEMS,
          textField: "name",
          valueField: (item: { id: string }) => item.id,
          multiple: true,
          modelValue: [OBJECT_ITEMS[0]],
        });

        expect(warn).not.toHaveBeenCalled();
      });

      it.each([
        ["objects pushed into the items", ["Other"], ["1"], (items: unknown[]) => items.push(...OBJECT_ITEMS)],
        ["an item replaced by an object", ["Other"], ["1"], (items: unknown[]) => (items[0] = OBJECT_ITEMS[0])],
        [
          "an id pushed into the model",
          ["Other", ...OBJECT_ITEMS],
          ["Other"],
          (_items: unknown[], model: unknown[]) => model.push("1"),
        ],
        [
          "a model entry replaced by an id",
          ["Other", ...OBJECT_ITEMS],
          ["Other"],
          (_items: unknown[], model: unknown[]) => (model[0] = "1"),
        ],
      ])("warns after %s in place", async (_label, startItems, startModel, change) => {
        const warn = spyOnWarn();
        const items = reactive<unknown[]>([...startItems]);
        const model = reactive<unknown[]>([...startModel]);

        mountWithReactiveProps(() => ({ items, valueField: "id", multiple: true, modelValue: model }));
        await nextTick();

        expect(warned(warn)).toBe(0);

        change(items, model);
        await nextTick();

        expect(warned(warn)).toBe(1);
      });
    });
  });

  describe("select all", () => {
    // The consumer answers the query with the options it already holds.
    async function typeAnsweredQuery(wrapper: VueWrapper, query: string) {
      useFakeTimersInTest();
      await wrapper.get("input").setValue(query);
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
      await wrapper.setProps({ answeredQuery: query });
    }

    it.each([
      ["an empty list", { items: [] }, ""],
      ["a query that matches nothing", {}, "zzz"],
    ])("ignores Select all over %s", async (_label, props, query) => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: ["Albania"], autocomplete: true, ...props });
      const input = wrapper.get("input");

      await input.trigger("click");

      if (query) {
        await input.setValue(query);
      }

      // A disabled checkbox fires no change, so the guard behind it is reached through the event itself.
      wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
      expect(wrapper.emitted("selectAll")).toBeUndefined();
    });

    it("is absent unless asked for", () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: [] });

      expect(wrapper.find(".vc-select-all").exists()).toBe(false);
    });

    it("is ignored in single mode, with a warning", () => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({ items: ITEMS, withSelectAll: true });

      expect(wrapper.find(".vc-select-all").exists()).toBe(false);
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("only applies to `multiple`"));
    });

    it("selects every visible option and announces itself", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });

      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[ITEMS]]);
      expect(wrapper.emitted("selectAll")).toHaveLength(1);
    });

    it("clears the visible options when everything is already selected", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [...ITEMS] });

      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[]]]);
    });

    it("reports mixed state for a partial selection", () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: ["Albania"] });

      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("mixed");
    });

    it("reports checked state once everything is selected", () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [...ITEMS] });

      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");
    });

    it("counts against the whole set, not the loaded page", () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, modelValue: ["Albania"], total: 3000 });

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 3000");
    });

    it("falls back to the option count when no total is given", () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, modelValue: ["Albania"] });

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 3");
    });

    it("stays partial while a fully selected page is only part of a counted set", () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        modelValue: [...ITEMS],
        total: 3000,
        selectedCount: 3,
      });

      expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 3000");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("mixed");
    });

    it("asks for the rest when a fully selected page is only part of a counted set", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [...ITEMS], total: 100, selectedCount: 3 });

      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[...ITEMS]]]);
      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "" }]]);
    });

    it("shows a fully selected page of an uncounted set as checked, and clears it on a press", async () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, modelValue: [...ITEMS], total: 100 });
      const checkbox = wrapper.get(".vc-select-all input");

      expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 100");
      expect(checkbox.attributes("aria-checked")).toBe("true");

      await checkbox.trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[]]]);
      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "deselect-all", query: "" }]]);
    });

    it("asks for the rest of a server-side query's counted matches when only the loaded ones are selected", async () => {
      const wrapper = createWrapper({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 20,
        selectedCount: 3,
        modelValue: [...ITEMS],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();
      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("mixed");
      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "a" }]]);
    });

    describe("over object items, refetched as new objects", () => {
      const COUNTRIES = [
        { id: "1", name: "Albania" },
        { id: "2", name: "Belgium" },
        { id: "3", name: "China" },
      ];

      // The same countries as an earlier page or query loaded them: equal ids, other objects.
      const loadedBefore = (index: number) => ({
        ...COUNTRIES[index],
        name: `${COUNTRIES[index].name}, loaded before`,
      });

      it("adds each loaded item once, by its valueField, next to its earlier object", async () => {
        const wrapper = createWrapper({
          ...selectAllProps,
          items: COUNTRIES,
          textField: "name",
          valueField: "id",
          total: 10,
          selectedCount: 1,
          modelValue: [loadedBefore(0)],
        });

        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("update:modelValue")).toEqual([[[loadedBefore(0), COUNTRIES[1], COUNTRIES[2]]]]);
        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "" }]]);
      });

      it("adds each match of a server-side query once, deeply equal items without valueField", async () => {
        const wrapper = createWrapper({
          ...selectAllProps,
          items: COUNTRIES,
          textField: "name",
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          modelValue: [{ ...COUNTRIES[0] }],
        });

        await wrapper.get("input").trigger("click");
        await typeAnsweredQuery(wrapper, "a");
        await wrapper.setProps({ items: [{ ...COUNTRIES[0] }, { ...COUNTRIES[2] }], total: 2, selectedCount: 1 });
        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("update:modelValue")).toEqual([[[COUNTRIES[0], COUNTRIES[2]]]]);
        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "a" }]]);
      });

      it("merges a server-side Select all by valueField when every answer returns new objects", async () => {
        function matchesOf(query: string) {
          return COUNTRIES.filter((country) => country.name.includes(query)).map((country) => ({ ...country }));
        }

        const items = ref(matchesOf("").slice(0, 2));
        const selected = ref([{ ...COUNTRIES[2] }]);
        const selectedMatchCount = computed(() => {
          const selectedIds = new Set(selected.value.map((buyer) => buyer.id));
          return matchesOf("").filter((buyer) => selectedIds.has(buyer.id)).length;
        });

        function onSelectAll({ action, query }: VcSelectSelectAllPayloadType) {
          const matches = matchesOf(query);
          const matchIds = new Set(matches.map((buyer) => buyer.id));
          const rest = selected.value.filter((buyer) => !matchIds.has(buyer.id));
          selected.value = action === "select-all" ? [...rest, ...matches] : rest;
        }

        const wrapper = mountWithReactiveProps(
          () => ({
            ...selectAllProps,
            items: items.value,
            textField: "name",
            valueField: "id",
            autocomplete: true,
            serverFilter: true,
            onSearch: noop,
            answeredQuery: "",
            total: COUNTRIES.length,
            selectedCount: selectedMatchCount.value,
            modelValue: selected.value,
            onSelectAll,
          }),
          undefined,
          WITH_MESSAGES,
        );

        await wrapper.get(".vc-select-all input").trigger("change");

        expect(selected.value.map((buyer) => buyer.id)).toEqual(["1", "2", "3"]);
        expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 3");
        expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");
      });

      it("clears the matches of a query by their valueField and keeps the items it hides", async () => {
        const wrapper = createWrapper({
          ...selectAllProps,
          items: COUNTRIES,
          textField: "name",
          valueField: "id",
          autocomplete: true,
          modelValue: [loadedBefore(0), loadedBefore(1), loadedBefore(2)],
        });

        await wrapper.get("input").trigger("click");
        await wrapper.get("input").setValue("bel");
        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("update:modelValue")).toEqual([[[loadedBefore(0), loadedBefore(2)]]]);
        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "deselect-all", query: "bel" }]]);
      });
    });

    it("acts on the filtered subset only", async () => {
      const wrapper = createWrapper({ ...selectAllProps, autocomplete: true, modelValue: ["China"] });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");
      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[["China", "Belgium"]]]);
    });

    it("counts only what the filter leaves visible", async () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, autocomplete: true, modelValue: ["Albania"] });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("bel");
      await nextTick();

      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["Belgium"]);
      expect(wrapper.get(".vc-select-all__count").text()).toBe("0 of 1");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("false");
    });

    it("counts only the matches under a local query, whatever the total", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        total: 30,
        modelValue: ["Belgium"],
        onSelectAll: noop,
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("bel");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 1");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");
    });

    it("clears the whole selection, loaded or not, when nothing narrows the list", async () => {
      const wrapper = createWrapper({ ...selectAllProps, total: 5, modelValue: [...ITEMS, "Denmark", "Egypt"] });

      await wrapper.get(".vc-select-all input").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[]]]);
    });

    it("clears an uncounted server-side query whose matches the consumer has all selected", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 20,
        modelValue: [...ITEMS, ...Array.from({ length: 17 }, (_, index) => `Match ${index}`)],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 20");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");

      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "deselect-all", query: "a" }]]);
    });

    it("tells the consumer which query narrowed the options it acted on", async () => {
      const wrapper = createWrapper({ ...selectAllProps, autocomplete: true, modelValue: [] });

      await wrapper.get("input").trigger("click");
      await wrapper.get("input").setValue("bel");
      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "bel" }]]);
    });

    describe("development warnings", () => {
      const pagedWarning = expect.stringContaining("without a `@select-all` handler");

      it.each([
        ["a total beyond the loaded options", { total: 30 }],
        ["a next page", { hasNextPage: true }],
      ])("warns about a paged select-all with no handler, paged by %s", (_label, props) => {
        const warn = spyOnWarn();

        createWrapper({ ...unhandledSelectAllProps, modelValue: [], ...props });

        expect(warn).toHaveBeenCalledWith(pagedWarning);
      });

      it.each([
        ["once, which a paged list outgrows after one press", { onSelectAllOnce: () => undefined }, true],
        ["bound to undefined", { onSelectAll: undefined }, true],
      ])("warns about a paged select-all with a handler %s, as with no handler", (_label, listener, warns) => {
        const warn = spyOnWarn();

        createWrapper({ ...unhandledSelectAllProps, modelValue: [], total: 30, ...listener });

        expect(warn.mock.calls.some(([message]) => String(message).includes("without a `@select-all` handler"))).toBe(
          warns,
        );
      });

      it("stays quiet for a paged select-all with a handler", () => {
        const warn = spyOnWarn();

        createWrapper({ ...selectAllProps, modelValue: [], total: 30 });

        expect(warn).not.toHaveBeenCalledWith(pagedWarning);
      });

      it.each([
        ["a single select", { multiple: false, modelValue: undefined }, 1, false],
        ["a multiple select", {}, 0, false],
        ["a single select paged past its items", { multiple: false, modelValue: undefined, total: 30 }, 1, false],
        ["a total equal to the loaded options", { total: ITEMS.length }, 0, false],
      ])(
        "warns about select-all on %s that it needs `multiple` only for a single select, never that it is paged",
        (_label, props, singleWarnings, paged) => {
          const warn = spyOnWarn();

          createWrapper({ ...unhandledSelectAllProps, modelValue: [], ...props });

          expect(
            warn.mock.calls.filter(([message]) => String(message).includes("only applies to `multiple`")),
          ).toHaveLength(singleWarnings);
          expect(warn.mock.calls.some(([message]) => String(message).includes("without a `@select-all` handler"))).toBe(
            paged,
          );
        },
      );

      it("warns about a select-all with no handler once a total pages it", async () => {
        const warn = spyOnWarn();
        const wrapper = createWrapper({ ...unhandledSelectAllProps, modelValue: [] });

        await wrapper.setProps({ total: 30 });

        expect(warn).toHaveBeenCalledWith(pagedWarning);
      });

      it("warns about a paged select-all with no handler once", async () => {
        const warn = spyOnWarn();
        const wrapper = createWrapper({ ...unhandledSelectAllProps, modelValue: [], total: 30 });

        await wrapper.setProps({ total: 3 });
        await wrapper.setProps({ total: 30 });

        expect(warn.mock.calls.filter(([message]) => String(message).includes("without a `@select-all`"))).toHaveLength(
          1,
        );
      });

      it("stays quiet for a select-all over the whole set", () => {
        const warn = spyOnWarn();

        createWrapper({ ...unhandledSelectAllProps, modelValue: [] });

        expect(warn).not.toHaveBeenCalledWith(pagedWarning);
      });

      it.each([
        ["a total", { total: 30 }, true],
        ["a select-all handler", { onSelectAll: noop }, true],
        ["both, with the row", { total: 30, onSelectAll: noop, withSelectAll: true }, false],
        ["both, with the row bound off for now", { total: 30, onSelectAll: noop, withSelectAll: false }, false],
        ["both, with the row in kebab case", { total: 30, onSelectAll: noop, "with-select-all": "" }, false],
        [
          "a total under a server filter",
          { autocomplete: true, serverFilter: true, onSearch: noop, answeredQuery: "", total: 30 },
          false,
        ],
        [
          "a select-all handler under a server filter",
          { autocomplete: true, serverFilter: true, onSearch: noop, answeredQuery: "", onSelectAll: noop },
          true,
        ],
      ])(
        "warns about %s only when neither a bound Select all row nor a server filter reads it",
        (_label, props, warns) => {
          const warn = spyOnWarn();

          createWrapper({ items: ITEMS, multiple: true, modelValue: [], ...props });

          expect(warn.mock.calls.some(([message]) => String(message).includes("belong to the Select all row"))).toBe(
            warns,
          );
        },
      );

      it("warns about a selected-count that nothing reads", () => {
        const warn = spyOnWarn();
        const counted = { items: ITEMS, multiple: true, withSelectAll: true, modelValue: [], selectedCount: 2 };

        const serverSide = {
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          onSelectAll: noop,
        };

        createWrapper(counted);
        createWrapper({ ...counted, ...serverSide, multiple: false, modelValue: undefined });
        createWrapper({ ...counted, ...serverSide, withSelectAll: false });
        createWrapper({ ...counted, ...serverSide });

        expect(warn.mock.calls.filter(([message]) => String(message).includes("`selected-count`"))).toHaveLength(2);
      });

      it.each([
        ["a total beyond the loaded options", { total: 30 }, true],
        ["a total and a selected count", { total: 30, selectedCount: 0 }, false],
        ["a total and a selected count that is not a number", { total: 30, selectedCount: Number.NaN }, true],
        [
          "a server filter with a total",
          { autocomplete: true, serverFilter: true, onSearch: noop, answeredQuery: "", total: 3 },
          true,
        ],
        [
          "a server filter without a total",
          { autocomplete: true, serverFilter: true, onSearch: noop, answeredQuery: "" },
          false,
        ],
        ["the whole set loaded", { total: ITEMS.length }, false],
        ["a single select", { multiple: false, modelValue: undefined, total: 30 }, false],
      ])(
        "warns about a select-all over %s only when a total beyond the loaded options, or any total under a server filter, has no valid selected-count",
        (_label, props, warns) => {
          const warn = spyOnWarn();

          createWrapper({ ...selectAllProps, modelValue: [], ...props });

          expect(warn.mock.calls.some(([message]) => String(message).includes("needs `selected-count`"))).toBe(warns);
        },
      );

      it("warns about an uncounted select-all once a total pages it", async () => {
        const warn = spyOnWarn();
        const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });

        await wrapper.setProps({ total: 30 });
        await wrapper.setProps({ total: 3 });
        await wrapper.setProps({ total: 30 });

        expect(warn.mock.calls.filter(([message]) => String(message).includes("needs `selected-count`"))).toHaveLength(
          1,
        );
      });
    });

    it("tells a select from a clear in the selectAll event", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const checkbox = wrapper.get(".vc-select-all input");

      await checkbox.trigger("click");
      await wrapper.setProps({ modelValue: [...ITEMS] });
      await checkbox.trigger("click");

      expect(wrapper.emitted("selectAll")).toEqual([
        [{ action: "select-all", query: "" }],
        [{ action: "deselect-all", query: "" }],
      ]);
    });

    it("checks once the consumer reports every match of a server-side query selected", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        hasNextPage: true,
        loading: false,
        total: 5,
        selectedCount: 5,
        modelValue: [...ITEMS, "Denmark", "Egypt"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("5 of 5");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");
    });

    it("shows mixed while the consumer reports selected matches that are not loaded", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        hasNextPage: true,
        loading: false,
        total: 5,
        selectedCount: 2,
        modelValue: ["Denmark", "Egypt"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("2 of 5");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("mixed");
    });

    it("ignores the consumer's selected count when no query narrows the list", () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 5,
        selectedCount: 4,
        modelValue: ["Albania"],
      });

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 5");
    });

    it("never counts fewer than the visibly selected matches", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 5,
        selectedCount: 0,
        modelValue: [...ITEMS],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 5");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("mixed");
    });

    it("ignores the consumer's selected count under a local filter", async () => {
      const warn = spyOnWarn();
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        selectedCount: 10,
        modelValue: ["Belgium"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("bel");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 1");
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("`selected-count` only counts"));
    });

    it("counts only the visible selection under a local filter that leaves several matches", async () => {
      const warn = spyOnWarn();
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        selectedCount: 10,
        modelValue: ["Albania"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 2");
      expect(warn).not.toHaveBeenCalledWith(expect.stringContaining("`selected-count` only counts"));
    });

    it("ignores a selected count that is not a number", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 5,
        selectedCount: Number.NaN,
        modelValue: ["Albania"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 5");
    });

    it("never counts fewer than the checked rows, even above a lower total", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 1,
        selectedCount: 1,
        modelValue: [...ITEMS],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("3 of 1");
      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("true");
    });

    it.each([
      ["no total: only the loaded rows count", { modelValue: [...ITEMS, "x1", "x2"] }, "3 of 3"],
      ["model values no row carries, without a total", { modelValue: ["stale"] }, "0 of 3"],
      ["a total: capped at it", { modelValue: [...ITEMS, "x1", "x2"], total: 4 }, "4 of 4"],
      ["a total: never below the checked rows", { modelValue: [...ITEMS], total: 2 }, "3 of 2"],
    ])("counts an unnarrowed selection with %s", (_label, props, count) => {
      spyOnWarn();
      const wrapper = createWrapperWithMessages({ ...selectAllProps, hasNextPage: true, loading: false, ...props });

      expect(wrapper.get(".vc-select-all__count").text()).toBe(count);
    });

    it("keeps counting the answered query while a server-side query is pending", async () => {
      spyOnWarn();
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 500,
        modelValue: SELECTED,
      });
      const input = wrapper.get("input");

      await input.trigger("click");

      expect(wrapper.get(".vc-select-all__count").text()).toBe("40 of 500");

      await input.setValue("a");

      expect(wrapper.get(".vc-select-all__count").text()).toBe("40 of 500");
    });

    describe("a server-side query the consumer answers later", () => {
      beforeEach(useFakeTimersInTest);

      // When `loading` rises says nothing about the answer: `late` raises it after a timer, `sync` answers in `@search`.
      type RaiseType = "in-search" | "late" | "sync";

      function mountServerConsumer({
        raise = "in-search",
        answers = ANSWERS,
      }: { raise?: RaiseType; answers?: typeof ANSWERS } = {}) {
        const query = ref("");
        const isLoading = ref(false);
        const answered = ref({ query: "", ...answers[""] });

        function land() {
          answered.value = { query: query.value, ...answers[query.value] };
          isLoading.value = false;
        }

        function onSearch(text: string) {
          query.value = text;

          if (raise === "sync") {
            land();
          } else if (raise === "in-search") {
            isLoading.value = true;
          } else {
            setTimeout(() => {
              isLoading.value = true;
            }, 30);
          }
        }

        const wrapper = mountWithReactiveProps(
          () => ({
            ...selectAllProps,
            items: answered.value.items,
            total: answered.value.total,
            selectedCount: answered.value.selectedCount,
            answeredQuery: answered.value.query,
            loading: isLoading.value,
            autocomplete: true,
            serverFilter: true,
            modelValue: SELECTED,
            onSearch,
          }),
          undefined,
          WITH_MESSAGES,
        );

        async function answer() {
          land();
          await nextTick();
        }

        return { wrapper, answer };
      }

      const counted = (wrapper: VueWrapper) => ({
        count: wrapper.get(".vc-select-all__count").text(),
        label: wrapper.get(".vc-select-all input").attributes("aria-label"),
      });

      it("counts the previous query until the answer to a typed one lands", async () => {
        const { wrapper, answer } = mountServerConsumer();
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(counted(wrapper)).toEqual({ count: "40 of 500", label: "Select all, 40 of 500" });

        await answer();

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
      });

      it("counts the previous query of an uncounted consumer until the answer to a typed one lands", async () => {
        spyOnWarn();

        const uncounted = Object.fromEntries(
          Object.entries(ANSWERS).map(([query, { items, total }]) => [query, { items, total }]),
        );
        const { wrapper, answer } = mountServerConsumer({ answers: uncounted });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(counted(wrapper)).toEqual({ count: "40 of 500", label: "Select all, 40 of 500" });

        await answer();

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
      });

      it("counts the answered query until the answer to clearing it lands", async () => {
        const { wrapper, answer } = mountServerConsumer();
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await answer();

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });

        await input.setValue("");

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });

        await answer();

        expect(counted(wrapper)).toEqual({ count: "40 of 500", label: "Select all, 40 of 500" });
      });

      it("counts the answered query when its answer lands while a newer one is typed", async () => {
        const { wrapper, answer } = mountServerConsumer();
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await input.setValue("ab");
        await answer();

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });

        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
        expect(isSelectAllDisabled(wrapper)).toBe(true);
        expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");
      });

      it.each<[string, RaiseType, string]>([
        ["raised in `@search`", "in-search", "ui_kit.messages.loading_text"],
        ["raised only after a timer", "late", ""],
      ])("waits for the echoed query, not `loading`, with `loading` %s", async (_label, raise, announcedFirst) => {
        const { wrapper, answer } = mountServerConsumer({ raise });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS + 1);

        expect(counted(wrapper)).toEqual({ count: "40 of 500", label: "Select all, 40 of 500" });
        expect(isSelectAllDisabled(wrapper)).toBe(true);
        expect(announced(wrapper)).toBe(announcedFirst);

        await vi.advanceTimersByTimeAsync(50);
        await answer();

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
        expect(isSelectAllDisabled(wrapper)).toBe(false);
        expect(announced(wrapper)).toBe("10 results available");
      });

      it("announces no results for a query the server reports no matches for", async () => {
        const { wrapper, answer } = mountServerConsumer({
          answers: { ...ANSWERS, z: { items: [], total: 0, selectedCount: 0 } },
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("z");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await answer();

        expect(announced(wrapper)).toBe("No results found");
      });

      it("announces the loaded matches for a query the server sends no total for", async () => {
        const { wrapper, answer } = mountServerConsumer({
          answers: { ...ANSWERS, a: { ...ANSWERS.a, total: null as never } },
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await answer();

        expect(announced(wrapper)).toBe("3 results available");
      });

      it("counts an answer given inside `@search` at once", async () => {
        const { wrapper } = mountServerConsumer({ raise: "sync" });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
        expect(isSelectAllDisabled(wrapper)).toBe(false);
      });

      it("announces the whole list's count when a cleared query is answered inside `@search`", async () => {
        const { wrapper } = mountServerConsumer({ raise: "sync" });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(announced(wrapper)).toBe("10 results available");

        await input.setValue("");

        expect(announced(wrapper)).toBe("500 results available");
      });

      it("ignores Select all pressed before a late consumer's answer lands", async () => {
        const { wrapper, answer } = mountServerConsumer({ raise: "late" });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS + 1);
        await wrapper.get(".vc-select-all input").trigger("change");
        // A disabled checkbox fires no change, so the guard behind it is reached through the event itself.
        wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

        const select = wrapper.findComponent({ name: "VcSelect" });

        expect(select.emitted("selectAll")).toBeUndefined();
        expect(select.emitted("update:modelValue")).toBeUndefined();

        await vi.advanceTimersByTimeAsync(50);
        await answer();
        await wrapper.get(".vc-select-all input").trigger("change");

        expect(select.emitted("selectAll")).toEqual([[{ action: "select-all", query: "a" }]]);
      });

      it("keeps a query answered, and sends nothing, when only spaces are added around it", async () => {
        const { wrapper, answer } = mountServerConsumer();
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("a");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await answer();
        await input.setValue(" a ");

        expect(isSelectAllDisabled(wrapper)).toBe(false);
        expect(announced(wrapper)).toBe("10 results available");

        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(wrapper.findComponent({ name: "VcSelect" }).emitted("search")).toEqual([["a"]]);
        expect(counted(wrapper)).toEqual({ count: "1 of 10", label: "Select all, 1 of 10" });
      });
    });

    it("never counts more than the matches of a server-side query", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 5,
        selectedCount: 7,
        modelValue: [],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "a");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("5 of 5");
    });

    it("keeps its visible text out of the accessibility tree, where the checkbox's name reads it", () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, modelValue: ["Albania"] });
      const row = wrapper.findComponent({ name: "VcSelectAll" });
      const walker = document.createTreeWalker(row.element, NodeFilter.SHOW_TEXT);
      const exposedText: string[] = [];

      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.textContent?.trim() && !node.parentElement?.closest('[aria-hidden="true"]')) {
          exposedText.push(node.textContent.trim());
        }
      }

      expect(exposedText).toEqual([]);
      expect(row.get("input").attributes("aria-label")).toBe("Select all, 1 of 3");
    });

    it("names the checkbox with its count and keeps the name when it is checked", async () => {
      const wrapper = createWrapperWithMessages({ ...selectAllProps, modelValue: [] });
      const checkbox = wrapper.get(".vc-select-all input");

      expect(checkbox.attributes("aria-checked")).toBe("false");
      expect(checkbox.attributes("aria-label")).toBe("Select all, 0 of 3");

      await wrapper.setProps({ modelValue: [...ITEMS] });

      expect(checkbox.attributes("aria-checked")).toBe("true");
      expect(checkbox.attributes("aria-label")).toBe("Select all, 3 of 3");
    });

    it("keeps the native checkbox in step when a click changes nothing", async () => {
      const wrapper = createWrapper({ ...selectAllProps, total: 3000, selectedCount: 3, modelValue: [...ITEMS] });
      const checkbox = wrapper.get(".vc-select-all input").element as HTMLInputElement;

      checkbox.click();
      await nextTick();

      expect(checkbox.checked).toBe(false);
      expect(checkbox.indeterminate).toBe(true);
    });

    it.each([
      ["selects", ["Albania"], { checked: true, indeterminate: false }],
      ["clears", [...ITEMS], { checked: false, indeterminate: false }],
    ])(
      "shows the new state after a click that %s, once the browser restores the cancelled one",
      async (_label, modelValue, state) => {
        const wrapper = createWrapper({
          ...selectAllProps,
          modelValue,
          "onUpdate:modelValue": (value: string[]) => void wrapper.setProps({ modelValue: value }),
        });
        const checkbox = wrapper.get(".vc-select-all input").element as HTMLInputElement;
        const before = { checked: checkbox.checked, indeterminate: checkbox.indeterminate };

        checkbox.click();
        await nextTick();
        // A browser renders the new state before it restores the cancelled click's old one.
        Object.assign(checkbox, before);
        await new Promise((resolve) => setTimeout(resolve));

        expect({ checked: checkbox.checked, indeterminate: checkbox.indeterminate }).toEqual(state);
      },
    );

    it("counts against the consumer's total while a server-side filter is on", async () => {
      const wrapper = createWrapperWithMessages({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        total: 3000,
        modelValue: ["Albania"],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await typeAnsweredQuery(wrapper, "bel");
      await nextTick();

      expect(wrapper.get(".vc-select-all__count").text()).toBe("1 of 3000");
    });

    it("toggles when the visible label text is clicked", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, withSelectAll: true, modelValue: [] });

      await wrapper.get(".vc-select-all__text").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[ITEMS]]);
    });

    it("keeps focus on the trigger when the label is pressed with the pointer", async () => {
      const wrapper = createWrapper({ ...selectAllProps, autocomplete: true, modelValue: [] });
      const input = wrapper.get("input");
      const checkbox = wrapper.get<HTMLInputElement>(".vc-select-all input").element;

      // A browser focuses a label's control before it forwards the click there; jsdom only forwards it.
      const focusLikeALabel = (event: Event) => {
        const label = checkbox.closest("label");

        if (!event.defaultPrevented && event.target !== checkbox && label?.contains(event.target as Node)) {
          checkbox.focus();
        }
      };
      document.addEventListener("click", focusLikeALabel);
      onTestFinished(() => document.removeEventListener("click", focusLikeALabel));

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");
      await wrapper.get(".vc-select-all__text").trigger("click");

      expect(document.activeElement).toBe(input.element);
      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "" }]]);
    });

    it("keeps focus on the checkbox when a key presses it", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const checkbox = wrapper.get<HTMLInputElement>(".vc-select-all input").element;

      await wrapper.get("input").trigger("click");
      checkbox.focus();
      // Space on a focused checkbox clicks the checkbox itself.
      checkbox.click();
      await nextTick();

      expect(document.activeElement).toBe(checkbox);
      expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "" }]]);
    });

    it("is not checked for an empty list", () => {
      const wrapper = createWrapper({ ...selectAllProps, items: [], modelValue: [] });

      expect(wrapper.get(".vc-select-all input").attributes("aria-checked")).toBe("false");
    });

    it.each([
      ["disables", [], true],
      ["enables", ITEMS, false],
    ])("%s the checkbox by whether there is an option to act on", (_label, items, disabled) => {
      const checkbox = createWrapper({ ...selectAllProps, items }).get<HTMLInputElement>(".vc-select-all input");

      expect(checkbox.element.disabled).toBe(disabled);
    });

    it("disables the checkbox while a server-side answer is pending", async () => {
      const wrapper = createWrapper({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        modelValue: [],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("a");

      expect(wrapper.get<HTMLInputElement>(".vc-select-all input").element.disabled).toBe(true);
    });

    it("hands focus to the trigger when the focused checkbox becomes disabled", async () => {
      const wrapper = createWrapper({
        ...selectAllProps,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
        modelValue: [],
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      (wrapper.get(".vc-select-all input").element as HTMLInputElement).focus();
      await wrapper.setProps({ items: [] });

      expect(document.activeElement).toBe(input.element);
    });

    it("leaves Tab to the browser while the checkbox is disabled", async () => {
      const wrapper = createWrapper({ ...selectAllProps, items: [], modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      input.element.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
    });

    it("hides the visible counter from assistive tech, as the label reads it out", () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });

      expect(wrapper.get(".vc-select-all__count").attributes("aria-hidden")).toBe("true");
    });

    it("hands focus back to the trigger on ArrowDown from the checkbox", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");
      const checkbox = wrapper.get(".vc-select-all input");

      await input.trigger("click");
      (checkbox.element as HTMLInputElement).focus();
      await checkbox.trigger("keydown", { key: "ArrowDown" });

      expect(document.activeElement).toBe(input.element);
    });

    it("leaves Shift+Tab to the browser", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
      input.element.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(input.element);
    });

    it("keeps the selections a filter hides when clearing the visible ones", async () => {
      const wrapper = createWrapper({ ...selectAllProps, autocomplete: true, modelValue: ["China", "Belgium"] });

      await wrapper.get("input").trigger("click");
      await wrapper.get("input").setValue("bel");
      await wrapper.get(".vc-select-all input").trigger("change");

      expect(wrapper.emitted("update:modelValue")).toEqual([[["China"]]]);
    });

    it("hands focus to the checkbox on Tab, since the popover is out of tab order", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      // jsdom never moves focus on Tab itself; in a browser an uncancelled Tab would carry focus
      // past the checkbox.
      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      input.element.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(wrapper.get(".vc-select-all input").element);
    });

    it("hands Shift+Tab from the checkbox back to the trigger", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");

      await input.trigger("click");

      const checkbox = wrapper.get<HTMLInputElement>(".vc-select-all input").element;
      checkbox.focus();
      const event = new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true });
      checkbox.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(input.element);
    });

    it.each([
      ["a teleported list past the select", true],
      ["an inline list to the browser", false],
    ])("hands Tab from the checkbox of %s, to the next tab stop", async (_label, enableTeleport) => {
      const host = document.createElement("div");
      host.id = "popover-host";
      document.body.appendChild(host);
      onTestFinished(() => host.remove());

      const wrapper = createWrapper({ ...selectAllProps, modelValue: [], enableTeleport });
      const skipped = document.createElement("button");
      skipped.tabIndex = -1;
      const hidden = document.createElement("input");
      hidden.type = "hidden";
      const after = document.createElement("button");
      const later = document.createElement("button");
      wrapper.element.after(skipped, hidden, after, later);
      onTestFinished(() => [skipped, hidden, after, later].forEach((element) => element.remove()));
      const input = wrapper.get("input");

      await input.trigger("click");

      const checkbox = document.querySelector<HTMLInputElement>(".vc-select-all input")!;
      checkbox.focus();
      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      checkbox.dispatchEvent(event);
      await nextTick();

      expect(event.defaultPrevented).toBe(enableTeleport);
      expect(document.activeElement).toBe(enableTeleport ? after : checkbox);
      expect(input.attributes("aria-expanded")).toBe(String(!enableTeleport));
    });

    it("hands Tab from the checkbox of a teleported list to a following summary", async () => {
      const host = document.createElement("div");
      host.id = "popover-host";
      document.body.appendChild(host);
      onTestFinished(() => host.remove());

      const wrapper = createWrapper({ ...selectAllProps, modelValue: [], enableTeleport: true });
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      details.append(summary);
      wrapper.element.after(details);
      onTestFinished(() => details.remove());

      await wrapper.get("input").trigger("click");

      const checkbox = document.querySelector<HTMLInputElement>(".vc-select-all input")!;
      checkbox.focus();
      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      checkbox.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(summary);
    });

    it("offers Tab from the checkbox of a teleported list to a following media control", async () => {
      const host = document.createElement("div");
      host.id = "popover-host";
      document.body.appendChild(host);
      onTestFinished(() => host.remove());

      const wrapper = createWrapper({ ...selectAllProps, modelValue: [], enableTeleport: true });
      const video = document.createElement("video");
      video.setAttribute("controls", "");
      const focusVideo = vi.spyOn(video, "focus");
      wrapper.element.after(video);
      onTestFinished(() => video.remove());

      await wrapper.get("input").trigger("click");

      const checkbox = document.querySelector<HTMLInputElement>(".vc-select-all input")!;
      checkbox.focus();
      checkbox.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));

      expect(focusVideo).toHaveBeenCalled();
    });

    it.each(["-0", "-abc"])(
      "hands Tab from the checkbox of a teleported list to a following button whose tabindex %s is no negative integer",
      async (tabindex) => {
        const host = document.createElement("div");
        host.id = "popover-host";
        document.body.appendChild(host);
        onTestFinished(() => host.remove());

        const wrapper = createWrapper({ ...selectAllProps, modelValue: [], enableTeleport: true });
        const after = document.createElement("button");
        after.setAttribute("tabindex", tabindex);
        wrapper.element.after(after);
        onTestFinished(() => after.remove());

        await wrapper.get("input").trigger("click");

        const checkbox = document.querySelector<HTMLInputElement>(".vc-select-all input")!;
        checkbox.focus();
        const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
        checkbox.dispatchEvent(event);

        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(after);
      },
    );

    it("leaves Tab to the browser when no tab stop follows a teleported list", async () => {
      const host = document.createElement("div");
      host.id = "popover-host";
      document.body.appendChild(host);
      onTestFinished(() => host.remove());

      const wrapper = createWrapper({ ...selectAllProps, modelValue: [], enableTeleport: true });
      const skipped = document.createElement("button");
      skipped.tabIndex = -1;
      wrapper.element.after(skipped);
      onTestFinished(() => skipped.remove());

      await wrapper.get("input").trigger("click");

      const checkbox = document.querySelector<HTMLInputElement>(".vc-select-all input")!;
      checkbox.focus();
      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      checkbox.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(checkbox);
    });

    it("leaves Tab to the browser once the list is closed", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");
      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("false");

      const event = new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true });
      input.element.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(input.element);
    });
  });

  describe("development warnings", () => {
    it.each([
      ["no handler", {}, true],
      ["a handler bound to undefined", { onSearch: undefined }, true],
      ["a once handler, gone after the first query", { onSearchOnce: () => undefined }, true],
      ["a handler", { onSearch: () => undefined }, false],
    ])(
      "warns about server-filter with %s unless a `@search` function stays bound for every query",
      (_label, listener, warns) => {
        const warn = spyOnWarn();

        createWrapper({ items: ITEMS, serverFilter: true, autocomplete: true, ...listener });

        expect(warn.mock.calls.some(([message]) => String(message).includes("needs a `@search` handler"))).toBe(warns);
      },
    );

    it.each([
      ["no answered-query", {}, true],
      ["an answered-query", { answeredQuery: "" }, false],
      ["an answered-query in kebab case", { "answered-query": "" }, false],
      ["an answered-query that is not set yet", { answeredQuery: undefined }, false],
    ])(
      "warns about server-filter with %s unless answered-query is bound, even to undefined",
      (_label, props, warns) => {
        const warn = spyOnWarn();

        createWrapper({ items: ITEMS, serverFilter: true, autocomplete: true, onSearch: noop, ...props });

        expect(warn.mock.calls.some(([message]) => String(message).includes("needs `answered-query`"))).toBe(warns);
      },
    );

    it.each([
      ["without server-filter", { answeredQuery: "" }, true],
      ["without server-filter in kebab case", { "answered-query": "" }, true],
      ["without server-filter, not set yet", { answeredQuery: undefined }, true],
      ["with server-filter", { serverFilter: true, answeredQuery: "" }, false],
      ["left unbound without server-filter", {}, false],
    ])("warns about an answered-query %s only when it is bound and server-filter is off", (_label, props, warns) => {
      const warn = spyOnWarn();

      createWrapper({ items: ITEMS, autocomplete: true, onSearch: noop, ...props });

      expect(
        warn.mock.calls.some(([message]) => String(message).includes("`answered-query` needs `server-filter`")),
      ).toBe(warns);
    });

    it("warns about server-filter without autocomplete", () => {
      const warn = spyOnWarn();

      createWrapper({ items: ITEMS, serverFilter: true, onSearch: noop, answeredQuery: "" });
      createWrapper({ items: ITEMS, serverFilter: true, onSearch: noop, answeredQuery: "", autocomplete: true });

      expect(warn.mock.calls.filter(([message]) => String(message).includes("needs `autocomplete`"))).toHaveLength(1);
    });

    it.each([
      ["on without answered-query", { autocomplete: true }, true, "needs `answered-query`"],
      ["on without autocomplete", { answeredQuery: "" }, true, "needs `autocomplete`"],
      [
        "off with answered-query",
        { autocomplete: true, serverFilter: true, answeredQuery: "" },
        false,
        "`answered-query` needs `server-filter`",
      ],
    ])("warns once when server-filter is switched %s", async (_label, props, serverFilter, message) => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({ items: ITEMS, onSearch: noop, ...props });
      const warnings = () => warn.mock.calls.filter(([text]) => String(text).includes(message));

      expect(warnings()).toHaveLength(0);

      await wrapper.setProps({ serverFilter });
      await wrapper.setProps({ serverFilter: !serverFilter });
      await wrapper.setProps({ serverFilter });

      expect(warnings()).toHaveLength(1);
    });

    it.each([
      [
        "with-select-all is switched on in a single select",
        { withSelectAll: false },
        { withSelectAll: true },
        "only applies to `multiple`",
      ],
      [
        "with-select-all is switched on over a paged list without @select-all",
        { multiple: true, modelValue: [], withSelectAll: false, total: 30, selectedCount: 0 },
        { withSelectAll: true },
        "without a `@select-all`",
      ],
      [
        "with-select-all is switched on over a paged list without selected-count",
        { multiple: true, modelValue: [], withSelectAll: false, total: 30, onSelectAll: noop },
        { withSelectAll: true },
        "needs `selected-count`",
      ],
      [
        "multiple is switched off under selected-count",
        { multiple: true, modelValue: [], withSelectAll: true, selectedCount: 0, onSelectAll: noop },
        { multiple: false, modelValue: undefined },
        "`selected-count` only counts",
      ],
      [
        "total is bound without the row",
        { multiple: true, modelValue: [] },
        { total: 30 },
        "belong to the Select all row",
      ],
    ])("warns once when %s after mount", async (_label, props, switched, message) => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({ items: ITEMS, ...props });
      const warnings = () => warn.mock.calls.filter(([text]) => String(text).includes(message));

      expect(warnings()).toHaveLength(0);

      await wrapper.setProps(switched);
      await wrapper.setProps(props);
      await wrapper.setProps(switched);

      expect(warnings()).toHaveLength(1);
    });

    it.each([
      ["without loading", { hasNextPage: true }, true],
      ["in kebab case without loading", { "has-next-page": true }, true],
      ["with loading", { hasNextPage: true, loading: false }, false],
    ])("warns about has-next-page %s unless loading is bound", (_label, props, warns) => {
      const warn = spyOnWarn();

      createWrapper({ items: ITEMS, ...props });

      expect(warn.mock.calls.some(([message]) => String(message).includes("needs `loading` bound"))).toBe(warns);
    });

    it.each([
      ["no handler", { loading: false }, true],
      ["a handler bound to undefined", { loading: false, onLoadMore: undefined }, true],
      ["a handler", { loading: false, onLoadMore: noop }, false],
    ])("warns about has-next-page with %s unless a `@load-more` function is bound", (_label, props, warns) => {
      const warn = spyOnWarn();

      createWrapper({ items: ITEMS, hasNextPage: true, ...props });

      expect(warn.mock.calls.some(([message]) => String(message).includes("needs a `@load-more` handler"))).toBe(warns);
    });

    it.each([
      ["a next page", { hasNextPage: true, loading: false, onLoadMore: noop }, true],
      [
        "a total beyond the loaded options",
        { multiple: true, withSelectAll: true, onSelectAll: noop, total: 30 },
        true,
      ],
      [
        "a server filter",
        { hasNextPage: true, loading: false, onLoadMore: noop, serverFilter: true, onSearch: noop, answeredQuery: "" },
        false,
      ],
      ["the whole set loaded", {}, false],
      [
        "a total equal to the loaded options",
        { multiple: true, withSelectAll: true, onSelectAll: noop, total: ITEMS.length },
        false,
      ],
      ["no autocomplete", { hasNextPage: true, loading: false, onLoadMore: noop, autocomplete: false }, false],
    ])(
      "warns about autocomplete over a list paged by %s only when it filters a partly loaded list on the client",
      (_label, props, warns) => {
        const warn = spyOnWarn();

        createWrapper({ items: ITEMS, autocomplete: true, ...props });

        expect(warn.mock.calls.some(([message]) => String(message).includes("filters on the client"))).toBe(warns);
      },
    );

    it("warns about autocomplete once a next page appears", async () => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        hasNextPage: false,
        loading: false,
        onLoadMore: noop,
      });

      await wrapper.setProps({ hasNextPage: true });

      expect(warn.mock.calls.some(([message]) => String(message).includes("filters on the client"))).toBe(true);
    });

    it.each([
      ["#placeholder", { placeholder: () => h("span", "Pick") }],
      ["#selected", { selected: () => h("span", "Picked") }],
    ])("leaves a paged list under a %s trigger alone, since nothing can be typed there", (_label, slots) => {
      const warn = spyOnWarn();

      createWrapper({ items: ITEMS, autocomplete: true, hasNextPage: true, loading: false, onLoadMore: noop }, slots);

      expect(warn.mock.calls.some(([message]) => String(message).includes("filters on the client"))).toBe(false);
    });

    it("warns about autocomplete over a paged list once", async () => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        hasNextPage: true,
        loading: false,
        onLoadMore: noop,
      });

      await wrapper.setProps({ hasNextPage: false });
      await wrapper.setProps({ hasNextPage: true });

      expect(warn.mock.calls.filter(([message]) => String(message).includes("filters on the client"))).toHaveLength(1);
    });

    it("warns about autocomplete over a slotted trigger, which has no input", () => {
      const warn = spyOnWarn();
      const placeholder = { placeholder: () => h("span", "Pick") };

      createWrapper({ items: ITEMS, autocomplete: true }, placeholder);
      createWrapper({ items: ITEMS, autocomplete: true }, { selected: () => h("span", "Picked") });
      createWrapper({ items: ITEMS }, placeholder);
      createWrapper({ items: ITEMS, autocomplete: true });

      expect(warn.mock.calls.filter(([message]) => String(message).includes("has no input"))).toHaveLength(2);
    });
  });

  describe("read-only field", () => {
    it("drops the toggle button", () => {
      expect(createWrapper({ items: ITEMS }).find(".vc-select-field__arrow").exists()).toBe(true);
      expect(createWrapper({ items: ITEMS, readonly: true }).find(".vc-select-field__arrow").exists()).toBe(false);
    });
  });

  describe("clearable", () => {
    it("hides the clear button for a null model", () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: null });

      expect(wrapper.find(".vc-select-field__clear").exists()).toBe(false);
    });

    it("clears an option whose value is null", async () => {
      const wrapper = createWrapper({
        items: [
          { value: null, label: "Any" },
          { value: "a", label: "A" },
        ],
        textField: "label",
        valueField: "value",
        clearable: true,
        modelValue: null,
      });

      await wrapper.get(".vc-select-field__clear").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[undefined]]);
    });

    it("hides the clear button when there is no selection", () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true });

      expect(wrapper.find(".vc-select-field__clear").exists()).toBe(false);
    });

    it("emits undefined on clear in single mode", async () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania" });

      await wrapper.get(".vc-select-field__clear").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[undefined]]);
    });

    it("emits an empty array on clear in multiple mode", async () => {
      const wrapper = createWrapper({
        items: ITEMS,
        clearable: true,
        multiple: true,
        modelValue: ["Albania"],
      });

      await wrapper.get(".vc-select-field__clear").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[[]]]);
    });

    it("keeps the focus in the field when clearing takes the clear button away", async () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania" });
      const clearButton = wrapper.get<HTMLButtonElement>(".vc-select-field__clear");
      clearButton.element.focus();

      await clearButton.trigger("click");
      await wrapper.setProps({ modelValue: undefined });

      expect(wrapper.find(".vc-select-field__clear").exists()).toBe(false);
      expect(document.activeElement).toBe(wrapper.get("input").element);
    });

    it("hides the clear button when disabled", () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania", disabled: true });

      expect(wrapper.find(".vc-select-field__clear").exists()).toBe(false);
    });

    it.each([
      ["field", ".vc-select-field__clear", undefined],
      ["slotted trigger", ".vc-select-button__clear", { selected: () => h("span", "chosen") }],
    ])("carries its own block on the clear button of the %s", (_label, selector, slots) => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania" }, slots);

      expect(wrapper.get(selector).classes()).toContain("vc-select-clear");
    });
  });

  describe("autocomplete", () => {
    it("matches a substring anywhere and hoists prefix matches to the top", async () => {
      const wrapper = createWrapper({ items: AFFIX_ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");

      const texts = wrapper.findAll('[role="option"]').map((option) => option.text());

      expect(texts).toEqual(["Belgium", "Abel"]);
    });

    it("matches numeric options by their text", async () => {
      const wrapper = createWrapper({ items: [10, 25, 31], autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("1");

      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["10", "31"]);
    });

    it("matches case-insensitively", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("BELG");

      const texts = wrapper.findAll('[role="option"]').map((option) => option.text());

      expect(texts).toEqual(["Belgium"]);
    });

    it("shows the no-results row when nothing matches", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("zzz");

      expect(wrapper.get('[role="option"]').text()).toBe("ui_kit.messages.no_results");
    });

    it("announces the result count in the live region", async () => {
      const wrapper = createWrapperWithMessages({ items: AFFIX_ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");

      expect(wrapper.get(".vc-select__live-region").text()).toBe("2 results available");
    });

    it("clears the search text before the selection", async () => {
      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        clearable: true,
        modelValue: "Albania",
      });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");

      expect(wrapper.findAll('[role="option"]')).toHaveLength(1);

      await wrapper.get(".vc-select-field__clear").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
      expect(wrapper.findAll('[role="option"]')).toHaveLength(ITEMS.length);
    });
  });

  describe("async loading", () => {
    it("shows a spinner instead of the empty row while the first page loads", () => {
      const wrapper = createWrapper({ items: [], loading: true });

      expect(wrapper.find(".vc-loader").exists()).toBe(true);
      expect(wrapper.get('[role="option"]').text()).not.toContain("ui_kit.select.no_options");
    });

    it("keeps showing options while a further page loads", () => {
      const wrapper = createWrapper({ items: ITEMS, loading: true, hasNextPage: true });

      expect(wrapper.findAll('[role="option"]')).toHaveLength(ITEMS.length);
    });

    it.each([
      ["a first page with nothing to show yet", { items: [], loading: true }],
      ["a further page on its way", { items: ITEMS, loading: true, hasNextPage: true }],
    ])("shows exactly one spinner for %s", (_label, props) => {
      const wrapper = createWrapper(props);

      expect(wrapper.findAll(".vc-loader")).toHaveLength(1);
    });

    it.each([
      ["a further page is on its way", { loading: true, hasNextPage: true }, true],
      ["a further page waits to be asked for", { loading: false, hasNextPage: true }, false],
      ["no further page is left", { loading: false, hasNextPage: false }, false],
    ])("draws the divider under the list only while %s", (_label, props, paging) => {
      const wrapper = createWrapper({ items: ITEMS, ...props });

      expect(wrapper.get(".vc-select__list").classes("vc-select__list--paging")).toBe(paging);
    });

    it("leaves the empty-list spinner to the pager while a further page is coming", () => {
      const wrapper = createWrapper({ items: [], loading: true, hasNextPage: true });

      expect(wrapper.findAll(".vc-loader")).toHaveLength(1);
      expect(wrapper.get(".vc-load-more").find(".vc-loader").exists()).toBe(true);
      expect(wrapper.find('[role="option"]').exists()).toBe(false);
    });

    it.each([
      ["a first page with nothing to show yet", { items: [], loading: true }],
      ["a further page on its way", { items: ITEMS, loading: true, hasNextPage: true }],
    ])("puts the `#loader` slot in place of the spinner for %s", (_label, props) => {
      const wrapper = createWrapper(props, { loader: () => h("span", { class: "probe-loading" }, "wait") });

      expect(wrapper.findAll(".probe-loading")).toHaveLength(1);
      expect(wrapper.find(".vc-loader").exists()).toBe(false);
    });

    it.each([
      ["loading", { items: [], loading: true }],
      ["empty", { items: [] }],
    ])("keeps the %s row out of the tab order", (_label, props) => {
      const wrapper = createWrapper(props);

      expect(wrapper.get('[role="option"]').attributes("tabindex")).toBe("-1");
    });

    it("names the loading row", () => {
      const wrapper = createWrapper({ items: [], loading: true });

      expect(wrapper.get('[role="option"]').text()).toBe("ui_kit.messages.loading_text");
    });

    it("hides the loading row's text with an element of its own block, not a utility", () => {
      const wrapper = createWrapper({ items: [], loading: true });

      expect(wrapper.get(".vc-select__loading-text").text()).toBe("ui_kit.messages.loading_text");
      expect(wrapper.find(".vc-select__loading .sr-only").exists()).toBe(false);
    });

    it("drops the highlight when a server-side query is typed", async () => {
      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });

      expect(input.attributes("aria-activedescendant")).toBe(wrapper.findAll('[role="option"]')[0].attributes("id"));

      await input.setValue("chi");
      await input.trigger("keydown", { key: "Enter" });

      expect(input.attributes("aria-activedescendant")).toBeUndefined();
      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    });

    it("keeps the pager's status region mounted while a server-side query is typed and answered", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        serverFilter: true,
        hasNextPage: true,
        onSearch: noop,
        answeredQuery: "",
      });
      const input = wrapper.get("input");

      await input.trigger("click");

      const region = wrapper.get('.vc-load-more[role="status"]').element;

      await input.setValue("bel");
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
      await wrapper.setProps({ loading: true });

      expect(wrapper.get('.vc-load-more[role="status"]').element).toBe(region);

      await wrapper.setProps({ items: ["Belgium"], loading: false });

      expect(wrapper.get('.vc-load-more[role="status"]').element).toBe(region);
    });

    describe("a server-side query being answered", () => {
      beforeEach(useFakeTimersInTest);

      async function typeQueryThenLoad(props: HarnessPropsType = { items: ITEMS }) {
        const wrapper = createWrapper({
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          ...props,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ loading: true });

        return wrapper;
      }

      const rows = (wrapper: VueWrapper) => wrapper.findAll('[role="option"]').map((option) => option.text());

      it("shows the loading row above the previous query's options", async () => {
        const wrapper = await typeQueryThenLoad();

        expect(rows(wrapper)).toEqual(["ui_kit.messages.loading_text", ...ITEMS]);
      });

      it("brings a scrolled list back to its top, where the loading row comes, when a query is typed", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");

        const scrollBox = wrapper.get<HTMLElement>(".vc-select__scroll").element;

        describeScrollBox(scrollBox, { clientHeight: 100, scrollHeight: 300, scrollTop: 150 });
        await input.setValue("bel");

        expect(scrollBox.scrollTop).toBe(0);
      });

      it("asks for no next page of a query until its answer is echoed", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          hasNextPage: true,
          loading: false,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(false);

        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(false);

        await wrapper.setProps({ items: ["Belgium"], answeredQuery: "bel" });

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);
      });

      it("waits while `answered-query` is undefined, even for the empty query, until it echoes the query sent", async () => {
        const wrapper = createWrapperWithMessages({
          ...selectAllProps,
          items: [],
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          onLoadMore: noop,
          answeredQuery: undefined,
          hasNextPage: true,
          loading: true,
          selectedCount: 0,
          modelValue: [],
        });
        const paging = () => wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage");

        await wrapper.get("input").trigger("click");

        expect(rows(wrapper)).toEqual(["ui_kit.messages.loading_text"]);
        expect(paging()).toBe(false);

        // Options that answer no query yet, with `loading` down: no spinner is left behind.
        await wrapper.setProps({ items: ITEMS, total: 30, loading: false });

        expect(rows(wrapper)).toEqual(ITEMS);
        expect(wrapper.findAll(".vc-loader")).toHaveLength(0);
        expect(isSelectAllDisabled(wrapper)).toBe(true);
        expect(paging()).toBe(false);
        expect(announced(wrapper)).toBe("");

        wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

        expect(wrapper.emitted("selectAll")).toBeUndefined();
        expect(wrapper.emitted("update:modelValue")).toBeUndefined();

        await wrapper.setProps({ answeredQuery: "" });

        expect(isSelectAllDisabled(wrapper)).toBe(false);
        expect(paging()).toBe(true);
        expect(announced(wrapper)).toBe("30 results available");
      });

      it("shows one spinner, the loading row's above the previous options, while a paged query loads", async () => {
        const wrapper = await typeQueryThenLoad({ items: ITEMS, hasNextPage: true, loading: false });

        expect(rows(wrapper)).toEqual(["ui_kit.messages.loading_text", ...ITEMS]);
        expect(wrapper.findAll(".vc-loader")).toHaveLength(1);
        expect(wrapper.get(".vc-load-more").find(".vc-loader").exists()).toBe(false);
        expect(wrapper.emitted("loadMore")).toBeUndefined();
      });

      it("hands paging back for a first query typed and deleted before it went out", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          hasNextPage: true,
          loading: false,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("b");
        await input.setValue("");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);
      });

      it("announces only that an emptied list is loading", async () => {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ items: ["Belgium"], answeredQuery: "bel" });
        await input.setValue("belx");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ loading: true, items: [] });

        expect(wrapper.get('[aria-live="polite"]').text()).toBe("ui_kit.messages.loading_text");
      });

      it("hands paging back to the local filter once server-filter is switched off", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          hasNextPage: true,
          loading: false,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await wrapper.setProps({ serverFilter: false });

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);
      });

      it("sends the query on screen once server-filter is switched on", async () => {
        const wrapper = createWrapper({ items: ITEMS, autocomplete: true, onSearch: noop });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ serverFilter: true });

        expect(wrapper.emitted("search")).toEqual([["bel"], ["bel"]]);
      });

      it("has nothing to wait for when switched on with no query", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          onSearch: noop,
          hasNextPage: true,
          loading: false,
        });

        await wrapper.get("input").trigger("click");
        await wrapper.setProps({ serverFilter: true, answeredQuery: "" });

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);
      });

      it("keeps counting an answered query's options while `loading` is up", async () => {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ items: ["Belgium"], answeredQuery: "bel" });

        expect(wrapper.get('[aria-live="polite"]').text()).toBe("1 results available");

        await wrapper.setProps({ loading: true });

        expect(wrapper.get('[aria-live="polite"]').text()).toBe("1 results available");
      });

      it("says there are no results once an empty answer has loaded", async () => {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("bel");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ items: [], loading: true });
        await wrapper.setProps({ loading: false, answeredQuery: "bel" });

        expect(wrapper.get('[aria-live="polite"]').text()).toBe("No results found");
      });

      it("ignores Select all until the query on screen is answered", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          multiple: true,
          withSelectAll: true,
          modelValue: [],
          onSelectAll: () => undefined,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("chi");
        wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

        expect(wrapper.emitted("selectAll")).toBeUndefined();
        expect(wrapper.emitted("update:modelValue")).toBeUndefined();

        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ loading: true });
        wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

        expect(wrapper.emitted("selectAll")).toBeUndefined();

        await wrapper.setProps({ items: ["China"], loading: false });
        wrapper.findComponent({ name: "VcSelectAll" }).vm.$emit("change");

        expect(wrapper.emitted("selectAll")).toBeUndefined();

        await wrapper.setProps({ answeredQuery: "chi" });
        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "chi" }]]);
      });

      it("keeps paging and Select all for a query echoed without a load", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          hasNextPage: true,
          loading: false,
          multiple: true,
          withSelectAll: true,
          modelValue: [],
          onSelectAll: () => undefined,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("be");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ answeredQuery: "be" });

        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);

        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "be" }]]);
      });

      it("reports the query to Select all as it was sent, trimmed", async () => {
        const wrapper = createWrapper({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
          multiple: true,
          withSelectAll: true,
          modelValue: [],
          onSelectAll: noop,
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue(" be ");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);
        await wrapper.setProps({ answeredQuery: "be" });
        await wrapper.get(".vc-select-all input").trigger("change");

        expect(wrapper.emitted("selectAll")).toEqual([[{ action: "select-all", query: "be" }]]);
      });

      it("hands paging back once the answer lands", async () => {
        const wrapper = await typeQueryThenLoad({ items: ITEMS, hasNextPage: true, loading: false });

        await wrapper.setProps({ items: ["Belgium"], loading: false, answeredQuery: "bel" });

        expect(rows(wrapper)).toEqual(["Belgium"]);
        expect(wrapper.findComponent({ name: "VcLoadMore" }).props("hasNextPage")).toBe(true);
      });
    });

    it("announces nothing while a locally filtered list with no match is loading", async () => {
      const wrapper = createWrapperWithMessages({
        items: ITEMS,
        autocomplete: true,
        hasNextPage: true,
        loading: false,
      });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("zzz");
      await wrapper.setProps({ loading: true });

      expect(wrapper.get('[aria-live="polite"]').text()).toBe("");
    });

    it("announces that the first page is loading, which only the loading row shows", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });

      expect(announced(wrapper)).toBe("");

      await wrapper.get("input").trigger("click");

      expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");
    });

    it("announces the count the first page brought once it has loaded", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });

      await wrapper.get("input").trigger("click");
      await wrapper.setProps({ items: ITEMS, loading: false });

      expect(announced(wrapper)).toBe("3 results available");
    });

    it("stays silent when a loaded list is opened", async () => {
      const wrapper = createWrapperWithMessages({ items: ITEMS });

      await wrapper.get("input").trigger("click");

      expect(wrapper.classes()).toContain("vc-select--opened");
      expect(announced(wrapper)).toBe("");
    });

    it("stays silent when the list is reopened after announcing a load", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });
      const input = wrapper.get("input");

      await input.trigger("click");
      await wrapper.setProps({ items: ITEMS, loading: false });

      expect(announced(wrapper)).toBe("3 results available");

      await input.trigger("click");

      expect(wrapper.classes()).not.toContain("vc-select--opened");

      await input.trigger("click");

      expect(wrapper.classes()).toContain("vc-select--opened");
      expect(announced(wrapper)).toBe("");
    });

    it.each([
      ["while its first page loads", true],
      ["after its first page has loaded", false],
    ])("announces the count a next page brings to a list opened %s", async (_label, opensFirst) => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });
      const input = wrapper.get("input");
      const firstPage = { items: ITEMS, hasNextPage: true, loading: false };

      if (opensFirst) {
        await input.trigger("click");
        await wrapper.setProps(firstPage);
      } else {
        await wrapper.setProps(firstPage);
        await input.trigger("click");
      }

      await wrapper.setProps({ loading: true });
      await wrapper.setProps({ items: [...ITEMS, "Denmark", "Estonia", "France"], loading: false });

      expect(announced(wrapper)).toBe("6 results available");
    });

    it("announces the count a next page pushed into the same items array brings", async () => {
      const items = reactive([...ITEMS]);
      const wrapper = mountWithReactiveProps(
        () => ({ items, hasNextPage: true, loading: false }),
        undefined,
        WITH_MESSAGES,
      );

      await wrapper.get("input").trigger("click");
      items.push("Denmark", "Estonia", "France");
      await nextTick();

      expect(announced(wrapper)).toBe("6 results available");
    });

    it("stays silent when the open list gets the same options in a new array", async () => {
      const wrapper = createWrapperWithMessages({ items: ITEMS });

      await wrapper.get("input").trigger("click");
      await wrapper.setProps({ items: [...ITEMS] });

      expect(announced(wrapper)).toBe("");
    });

    it("says there are no options, as the empty row does, once a first page with none has loaded", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });

      await wrapper.get("input").trigger("click");
      await wrapper.setProps({ items: [], loading: false });

      expect(announced(wrapper)).toBe("No options available");
    });

    it("says there are no options once a load that brought none ends in the same items array", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true });

      await wrapper.get("input").trigger("click");

      expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");

      await wrapper.setProps({ loading: false });

      expect(announced(wrapper)).toBe("No options available");
    });

    it("says there are no options once a page the pager announced brings none", async () => {
      const wrapper = createWrapperWithMessages({ items: [], loading: true, hasNextPage: true });

      await wrapper.get("input").trigger("click");

      expect(wrapper.findComponent({ name: "VcLoadMore" }).props()).toMatchObject({
        loading: true,
        hasNextPage: true,
      });

      await wrapper.setProps({ items: [], loading: false, hasNextPage: false });

      expect(announced(wrapper)).toBe("No options available");
    });

    it("announces the count once a last page the pager announced brings nothing", async () => {
      const wrapper = createWrapperWithMessages({ items: ITEMS, hasNextPage: true, loading: false });

      await wrapper.get("input").trigger("click");
      await wrapper.setProps({ loading: true });
      await wrapper.setProps({ loading: false, hasNextPage: false });

      expect(announced(wrapper)).toBe("3 results available");
    });

    it("announces the whole list's count when a local filter is cleared", async () => {
      const wrapper = createWrapperWithMessages({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.setValue("bel");

      expect(announced(wrapper)).toBe("1 results available");

      await input.setValue("");

      expect(announced(wrapper)).toBe("3 results available");
    });

    describe("result count announced for a server-side query", () => {
      beforeEach(useFakeTimersInTest);

      async function typeQueryInto(query = "zzz") {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue(query);
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        return wrapper;
      }

      it("stays silent until the query goes out", async () => {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("zzz");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 1);

        expect(announced(wrapper)).toBe("");
      });

      it("counts the options on screen for a query echoed without a load", async () => {
        const wrapper = await typeQueryInto();

        await wrapper.setProps({ answeredQuery: "zzz" });

        expect(announced(wrapper)).toBe("3 results available");
      });

      it("announces no count until the consumer echoes the query, only that it is loading", async () => {
        const wrapper = await typeQueryInto();

        expect(announced(wrapper)).toBe("");

        await wrapper.setProps({ loading: true });

        expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");

        await wrapper.setProps({ loading: false });

        expect(announced(wrapper)).toBe("");

        await wrapper.setProps({ answeredQuery: "zzz" });

        expect(announced(wrapper)).toBe("3 results available");
      });

      it("counts the items the consumer answered with", async () => {
        const wrapper = await typeQueryInto();

        await wrapper.setProps({ items: ["Albania"], answeredQuery: "zzz" });

        expect(announced(wrapper)).toBe("1 results available");
      });

      it("sends a query typed with spaces trimmed, and takes its echo as the answer", async () => {
        const wrapper = await typeQueryInto(" zzz ");

        expect(wrapper.emitted("search")).toEqual([["zzz"]]);

        await wrapper.setProps({ answeredQuery: "zzz" });

        expect(announced(wrapper)).toBe("3 results available");
      });

      it("sends nothing for a query of spaces, which the answer on screen already answers", async () => {
        const wrapper = createWrapperWithMessages({
          items: ITEMS,
          autocomplete: true,
          serverFilter: true,
          onSearch: noop,
          answeredQuery: "",
        });
        const input = wrapper.get("input");

        await input.trigger("click");
        await input.setValue("  ");
        await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

        expect(wrapper.emitted("search")).toBeUndefined();
        expect(announced(wrapper)).toBe("3 results available");
      });

      it("stays silent for an answer to a query that is no longer on screen", async () => {
        const wrapper = await typeQueryInto("a");

        await wrapper.setProps({ loading: true });
        await wrapper.get("input").setValue("ab");
        await wrapper.setProps({ items: ["Albania", "Bahamas"], loading: false, answeredQuery: "a" });

        expect(announced(wrapper)).toBe("");
      });

      it("stays silent for the answer to a cleared query", async () => {
        const wrapper = await typeQueryInto("a");
        const input = wrapper.get("input");

        await wrapper.setProps({ items: ["Albania"], answeredQuery: "a" });
        await wrapper.setProps({ loading: true });
        await input.setValue("");
        await input.setValue("a");
        await wrapper.setProps({ items: [...ITEMS], loading: false, answeredQuery: "" });

        expect(announced(wrapper)).toBe("");
      });

      it("announces the whole list's count once a cleared query is answered", async () => {
        const wrapper = await typeQueryInto("a");

        await wrapper.setProps({ items: ["Albania"], answeredQuery: "a" });
        await wrapper.get("input").setValue("");
        await wrapper.setProps({ loading: true });

        expect(announced(wrapper)).toBe("ui_kit.messages.loading_text");

        await wrapper.setProps({ items: [...ITEMS], loading: false, answeredQuery: "" });

        expect(announced(wrapper)).toBe("3 results available");
      });
    });

    it("shows no spinner while nothing is being fetched", () => {
      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: false });

      expect(wrapper.find(".vc-loader").exists()).toBe(false);
    });

    it("keeps the pager out of the listbox", () => {
      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: true });
      const pager = wrapper.get(".vc-load-more");

      expect(pager.attributes("role")).toBe("status");
      expect(wrapper.get('[role="listbox"]').element.contains(pager.element)).toBe(false);
      expect(wrapper.get(".vc-scrollbar").element.contains(pager.element)).toBe(true);
    });

    it("asks for the next page when the open list rests at its bottom", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: false });

      await wrapper.get("input").trigger("keydown", { key: "ArrowDown" });

      describeScrollBox(wrapper.get(".vc-scrollbar").element as HTMLElement, {
        clientHeight: 400,
        scrollHeight: 400,
        scrollTop: 0,
      });
      await afterContentSettles();

      expect(wrapper.emitted("loadMore")).toHaveLength(1);
    });

    it("keeps asking under a local query after a page that brought no visible match", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: false, autocomplete: true });
      const input = wrapper.get("input");

      await input.setValue("chi");
      describeScrollBox(wrapper.get(".vc-scrollbar").element as HTMLElement, {
        clientHeight: 400,
        scrollHeight: 400,
        scrollTop: 0,
      });
      await wrapper.setProps({ items: [...ITEMS, "Chile"] });
      await afterContentSettles();

      expect(wrapper.emitted("loadMore")).toHaveLength(1);

      await wrapper.setProps({ loading: true });
      await afterContentSettles();
      await wrapper.setProps({ items: [...ITEMS, "Chile", "Denmark", "Estonia"], loading: false });
      await afterContentSettles();

      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["China", "Chile"]);
      expect(wrapper.emitted("loadMore")).toHaveLength(2);
    });

    it("keeps the highlight when a further page is appended", async () => {
      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: false });
      const input = wrapper.get("input");

      await input.trigger("focus");
      await input.trigger("keydown", { key: "ArrowDown" });
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      const highlighted = input.attributes("aria-activedescendant");

      expect(highlighted).toBe(wrapper.findAll('[role="option"]')[1].attributes("id"));

      await wrapper.setProps({ items: [...ITEMS, "Denmark", "Estonia"] });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(highlighted);
      expect(wrapper.findAll('[role="option"]')).toHaveLength(5);
    });

    it("leaves the keys of an IME composition to the IME", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      const highlighted = input.attributes("aria-activedescendant");

      await input.trigger("keydown", { key: "ArrowDown", isComposing: true });
      await input.trigger("keydown", { key: "Enter", keyCode: 229 });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(highlighted);
      expect(input.attributes("aria-expanded")).toBe("true");
      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    });

    it.each([
      ["stays on the last loaded option while a next page exists", true, 2],
      ["wraps to the first option once the list is complete", false, 0],
    ])("on ArrowDown past the end %s", async (_label, hasNextPage, index) => {
      const wrapper = createWrapper({ items: ITEMS, hasNextPage, loading: false });
      const input = wrapper.get("input");

      await input.trigger("focus");
      await input.trigger("keydown", { key: "ArrowDown" });
      await input.trigger("keydown", { key: "End" });
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(
        wrapper.findAll('[role="option"]')[index].attributes("id"),
      );
    });

    it("drops the highlight when the list is replaced", async () => {
      const wrapper = createWrapper({ items: ITEMS, hasNextPage: true, loading: false });
      const input = wrapper.get("input");

      await input.trigger("focus");
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBeTruthy();

      await wrapper.setProps({ items: ["Denmark", "Estonia"] });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBeUndefined();
    });

    it("lets the empty state be replaced", () => {
      const wrapper = createWrapper({ items: [] }, { empty: () => h("span", { class: "probe-empty" }, "nothing") });

      expect(wrapper.get(".probe-empty").text()).toBe("nothing");
    });

    it("does not filter locally when the consumer filters server-side", async () => {
      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
      });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("zzz");

      expect(wrapper.findAll('[role="option"]')).toHaveLength(ITEMS.length);
    });

    it("still filters locally by default", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("zzz");

      expect(wrapper.get('[role="option"]').text()).toBe("ui_kit.messages.no_results");
    });

    it("debounces the search text and clears it immediately", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
      });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");

      expect(wrapper.emitted("search")).toBeUndefined();

      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

      expect(wrapper.emitted("search")).toEqual([["bel"]]);

      await wrapper.get("input").setValue("");

      expect(wrapper.emitted("search")).toEqual([["bel"], [""]]);
    });

    it("drops a query that was cleared before it went out", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({
        items: ITEMS,
        autocomplete: true,
        serverFilter: true,
        onSearch: noop,
        answeredQuery: "",
      });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS - 1);
      await wrapper.get("input").setValue("");
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

      expect(wrapper.emitted("search")).toEqual([[""]]);
    });

    it("reports the query while still filtering locally", async () => {
      useFakeTimersInTest();

      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").setValue("bel");
      await vi.advanceTimersByTimeAsync(SEARCH_DEBOUNCE_MS);

      expect(wrapper.emitted("search")).toEqual([["bel"]]);
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["Belgium"]);
    });
  });

  describe("keyboard and ARIA", () => {
    it("publishes no active option while the list has none", async () => {
      const wrapper = createWrapper({ items: [] });
      const input = wrapper.get("input");

      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBeUndefined();

      await input.trigger("keydown", { key: "Home" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBeUndefined();
    });

    it("keeps DOM focus on the trigger while arrowing through options", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      // Real focus: trigger("focus") does not move document.activeElement.
      (input.element as HTMLInputElement).focus();
      await input.trigger("focus");
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      expect(document.activeElement).toBe(input.element);
      expect(wrapper.findAll('[role="option"]')[0].attributes("id")).toBe(input.attributes("aria-activedescendant"));
    });

    it("leaves Home and End to the caret in an autocomplete field", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");

      await input.trigger("click");

      const home = new KeyboardEvent("keydown", { key: "Home", bubbles: true, cancelable: true });
      input.element.dispatchEvent(home);
      const end = new KeyboardEvent("keydown", { key: "End", bubbles: true, cancelable: true });
      input.element.dispatchEvent(end);
      await nextTick();

      expect(home.defaultPrevented).toBe(false);
      expect(end.defaultPrevented).toBe(false);
      expect(input.attributes("aria-activedescendant")).toBeUndefined();
    });

    it("wraps around and supports Home/End", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");
      const optionIds = wrapper.findAll('[role="option"]').map((option) => option.attributes("id"));

      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowUp" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(optionIds[optionIds.length - 1]);

      await input.trigger("keydown", { key: "Home" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(optionIds[0]);

      await input.trigger("keydown", { key: "End" });
      await nextTick();

      expect(input.attributes("aria-activedescendant")).toBe(optionIds[optionIds.length - 1]);
    });

    it("opens on the last option with ArrowUp", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");
      const optionIds = wrapper.findAll('[role="option"]').map((option) => option.attributes("id"));

      await input.trigger("keydown", { key: "ArrowUp" });
      await nextTick();
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
      expect(input.attributes("aria-activedescendant")).toBe(optionIds[optionIds.length - 1]);
    });

    it("opens on the first option with ArrowDown", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");
      const optionIds = wrapper.findAll('[role="option"]').map((option) => option.attributes("id"));

      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
      expect(input.attributes("aria-activedescendant")).toBe(optionIds[0]);
    });

    it("selects the highlighted option on Enter", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("focus");
      await input.trigger("keydown", { key: "ArrowDown" });
      await input.trigger("keydown", { key: "ArrowDown" });
      await input.trigger("keydown", { key: "Enter" });

      expect(wrapper.emitted("update:modelValue")).toEqual([["Belgium"]]);
    });

    it("options are not reachable with Tab", () => {
      const wrapper = createWrapper({ items: ITEMS });

      const tabIndexes = wrapper.findAll('[role="option"]').map((option) => option.attributes("tabindex"));

      expect(tabIndexes).toEqual(["-1", "-1", "-1"]);
    });

    it("links the trigger to the listbox only while open", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      expect(input.attributes("aria-controls")).toBeUndefined();
      expect(input.attributes("aria-expanded")).toBe("false");

      await wrapper.get(".vc-select-field__arrow").trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");
      expect(input.attributes("aria-controls")).toBe(wrapper.get('[role="listbox"]').attributes("id"));
    });

    it("closes when an option is picked with the default trigger", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await wrapper.get(".vc-select-field__arrow").trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      await wrapper.findAll('[role="option"]')[1].trigger("click");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(input.element);
    });

    it("leaves focus alone when it has already moved outside", async () => {
      const outside = document.createElement("input");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      outside.focus();
      // This is how an outside click closes it: the popover reports the toggle itself.
      wrapper.getComponent({ name: "VcPopover" }).vm.$emit("toggle", false);
      await nextTick();

      expect(document.activeElement).toBe(outside);
    });

    it("keeps focus on the trigger when an option is pressed with the mouse", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      const option = wrapper.findAll('[role="option"]')[1];
      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      option.element.dispatchEvent(press);
      await option.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      // jsdom moves no focus on mousedown, so the cancelled press is what keeps it on the trigger.
      expect(press.defaultPrevented).toBe(true);
      expect(input.attributes("aria-activedescendant")).toBe(wrapper.findAll('[role="option"]')[0].attributes("id"));
    });

    it("keeps focus on the trigger when the list's scroller is pressed", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      wrapper.get(".vc-select__scroll").element.dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });

    it("keeps focus on the trigger when the Select all row is pressed beside its checkbox", async () => {
      const wrapper = createWrapper({ ...selectAllProps, modelValue: [] });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      // On the row itself, outside the label: an uncancelled press there focuses the popover root,
      // where Escape and the arrow keys reach no handler.
      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
      wrapper.findComponent({ name: "VcSelectAll" }).element.dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });

    it("hands focus back to the trigger from a teleported list", async () => {
      const host = document.createElement("div");
      host.id = "popover-host";
      document.body.appendChild(host);
      onTestFinished(() => host.remove());

      const wrapper = createWrapper({ items: ITEMS, enableTeleport: true });
      const input = wrapper.get("input");

      await input.trigger("click");

      const option = host.querySelector<HTMLElement>('[role="option"]')!;
      option.focus();
      option.click();
      await nextTick();

      expect(document.activeElement).toBe(input.element);
    });

    it("expands its input, which rings the field, only while the list is open", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      expect(input.attributes("aria-expanded")).toBe("false");

      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      await input.trigger("keydown", { key: "Escape" });

      expect(input.attributes("aria-expanded")).toBe("false");
    });

    it("rings the highlight moved by the keyboard, not the one moved by the pointer", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");
      await wrapper.findAll(".vc-menu-item")[1].trigger("mousemove");
      await input.trigger("keydown", { key: "a" });

      const pointed = wrapper.findAll(".vc-menu-item__inner")[1];

      expect(pointed.classes()).toContain("vc-menu-item__inner--highlighted");
      expect(pointed.classes()).not.toContain("vc-menu-item__inner--highlight-ring");
      expect(input.attributes("aria-activedescendant")).toBe(wrapper.findAll('[role="option"]')[1].attributes("id"));

      await input.trigger("keydown", { key: "ArrowDown" });

      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe("China");
    });

    it("opens by the pointer onto no highlight, so the keyboard starts at the top", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });
      const input = wrapper.get("input");

      await input.trigger("click");

      expect(wrapper.find(".vc-menu-item__inner--highlighted").exists()).toBe(false);
      expect(input.attributes("aria-activedescendant")).toBeUndefined();

      await input.trigger("keydown", { key: "ArrowDown" });

      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe("Albania");
    });

    it.each([
      ["ArrowDown", "Albania"],
      ["Home", "Albania"],
      ["ArrowUp", "China"],
      ["End", "China"],
    ])("opens with %s on its own start, not on the selection", async (key, start) => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });
      const input = wrapper.get("input");

      await input.trigger("keydown", { key });
      await nextTick();
      await nextTick();

      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe(start);
    });

    it("opens an autocomplete by typing with nothing highlighted", async () => {
      // "a" keeps Albania first, so a highlight left on the selection would survive the filter.
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: "Albania" });
      const input = wrapper.get("input");

      await input.setValue("Albaniaa");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
      expect(wrapper.find(".vc-menu-item__inner--highlighted").exists()).toBe(false);
    });

    it("rings the selection when Enter opens the list", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("keydown", { key: "Enter" });
      await nextTick();

      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe("Belgium");
    });

    it("forgets a keyboard open once the list closes", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("keydown", { key: "Enter" });
      await nextTick();
      await input.trigger("keydown", { key: "Escape" });
      await nextTick();
      await input.trigger("click");
      await nextTick();

      expect(wrapper.find(".vc-menu-item__inner--highlight-ring").exists()).toBe(false);
    });

    it("opens a select-only field with Space and accepts the highlighted option with it", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("keydown", { key: " " });
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");

      await input.trigger("keydown", { key: "ArrowDown" });
      await input.trigger("keydown", { key: " " });

      expect(wrapper.emitted("update:modelValue")).toEqual([["Albania"]]);
    });

    it("leaves Space to the text of an autocomplete field", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");
      const event = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });

      input.element.dispatchEvent(event);
      await nextTick();

      expect(event.defaultPrevented).toBe(false);
      expect(input.attributes("aria-expanded")).toBe("false");
    });

    it("closes the list when focus leaves the select", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");
      expect(input.attributes("aria-expanded")).toBe("true");

      // trigger() fires a synthetic focusout that moves no focus, so blur first to put activeElement
      // on <body>, as a browser does during a Tab.
      (input.element as HTMLInputElement).blur();
      await input.trigger("focusout", { relatedTarget: outside });
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
      expect(document.activeElement).not.toBe(input.element);
    });

    it("closes the list when focus leaves the slotted trigger", async () => {
      const wrapper = createWrapper({ items: ITEMS }, { placeholder: () => h("span", "pick") });
      const control = wrapper.get(".vc-select-button__control");
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      await control.trigger("click");
      await control.trigger("focusout", { relatedTarget: outside });
      await nextTick();

      expect(control.attributes("aria-expanded")).toBe("false");
    });

    it("closes the list when focus leaves Select all for the page", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, withSelectAll: true, modelValue: [] });
      const input = wrapper.get("input");
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      await input.trigger("click");
      await wrapper.get(".vc-select-all input").trigger("focusout", { relatedTarget: outside });
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
    });

    // A Tab's order: activeElement is <body> while focusout fires, then the target takes focus.
    // blur() itself adds a focusout with no relatedTarget, which the select ignores.
    async function moveFocus(from: Element, to: HTMLElement) {
      (from as HTMLElement).blur();
      from.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: to }));
      to.focus();
      await nextTick();
    }

    it.each([
      ["clear", ".vc-select-field__clear"],
      ["toggle", ".vc-select-field__arrow"],
    ])("closes the list when focus leaves the field's %s button", async (_, selector) => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania" });
      const input = wrapper.get("input");
      const button = wrapper.get(selector).element as HTMLElement;
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");
      await moveFocus(input.element, button);
      expect(input.attributes("aria-expanded")).toBe("true");

      await moveFocus(button, outside);

      expect(input.attributes("aria-expanded")).toBe("false");
    });

    it("keeps the list open when focus goes nowhere", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      (input.element as HTMLInputElement).focus();
      await input.trigger("click");
      await input.trigger("focusout", { relatedTarget: null });

      expect(input.attributes("aria-expanded")).toBe("true");
    });

    it.each([
      ["after focus left an open list", true],
      ["after focus left a closed one", false],
    ])("still returns focus on a later pick %s", async (_, openFirst) => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");
      const outside = document.createElement("button");
      document.body.appendChild(outside);
      onTestFinished(() => outside.remove());

      (input.element as HTMLInputElement).focus();

      if (openFirst) {
        await input.trigger("click");
      }

      await moveFocus(input.element, outside);
      (input.element as HTMLInputElement).focus();
      await input.trigger("click");

      const option = wrapper.findAll('[role="option"]')[1];
      (option.element as HTMLElement).focus();
      await option.trigger("click");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(input.element);
    });

    it("keeps the list open when focus moves to Select all", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, withSelectAll: true, modelValue: [] });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.trigger("focusout", { relatedTarget: wrapper.get(".vc-select-all input").element });
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
    });

    it("picks the row under the pointer on Enter", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");
      await wrapper.findAll(".vc-menu-item")[2].trigger("mousemove");
      await input.trigger("keydown", { key: "Enter" });

      expect(wrapper.emitted("update:modelValue")).toEqual([["China"]]);
    });

    it("leaves Enter to the form after a pointer open", async () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: ["Belgium"] });
      const input = wrapper.get("input");

      await input.trigger("click");

      const event = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      input.element.dispatchEvent(event);
      await nextTick();

      expect(event.defaultPrevented).toBe(false);
      expect(wrapper.emitted("update:modelValue")).toBeUndefined();
    });

    it.each([
      ["End", "China"],
      ["ArrowUp", "China"],
      ["ArrowDown", "Albania"],
    ])("rings the selection when %s opens onto it", async (key, selection) => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: selection });
      const input = wrapper.get("input");

      await input.trigger("keydown", { key });
      await nextTick();
      await nextTick();

      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe(selection);
    });

    it("opens the slotted trigger with Space and rings the selection", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Belgium" }, { selected: () => h("span", "chosen") });
      const button = wrapper.get(".vc-select-button__control");

      (button.element as HTMLElement).focus();
      await button.trigger("keydown", { key: " " });
      await nextTick();

      expect(button.attributes("aria-expanded")).toBe("true");
      expect(wrapper.get(".vc-menu-item__inner--highlight-ring").text()).toBe("Belgium");
    });

    it("drops a pointer highlight when the pointer leaves the list", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");
      await wrapper.findAll(".vc-menu-item")[1].trigger("mousemove");

      expect(wrapper.get(".vc-menu-item__inner--highlighted").text()).toBe("Belgium");

      await wrapper.get('[role="listbox"]').trigger("mouseleave");

      expect(wrapper.find(".vc-menu-item__inner--highlighted").exists()).toBe(false);
      expect(input.attributes("aria-activedescendant")).toBeUndefined();
    });

    it("keeps a keyboard highlight when the pointer leaves the list", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });
      await wrapper.get('[role="listbox"]').trigger("mouseleave");

      expect(wrapper.get(".vc-menu-item__inner--highlighted").text()).toBe("Albania");
    });

    it("toggles on click and does not open on focus alone (plain select)", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("focus");

      expect(input.attributes("aria-expanded")).toBe("false");

      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      await input.trigger("click");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
      expect(document.activeElement).toBe(input.element);
    });

    it("never closes on a click inside the field (autocomplete)", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");

      await input.trigger("focus");

      expect(input.attributes("aria-expanded")).toBe("false");

      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      await input.trigger("click");

      expect(input.attributes("aria-expanded")).toBe("true");

      await wrapper.get(".vc-select-field__arrow").trigger("click");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("false");
    });

    it("opens on typing (autocomplete)", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true });
      const input = wrapper.get("input");

      await input.trigger("focus");

      expect(input.attributes("aria-expanded")).toBe("false");

      await input.setValue("bel");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["Belgium"]);
    });

    it("starts a fresh query when typing over a selection (autocomplete)", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: "Belgium" });
      const input = wrapper.get("input");

      expect((input.element as HTMLInputElement).value).toBe("Belgium");

      await input.setValue("Belgiumc");
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");
      expect((input.element as HTMLInputElement).value).toBe("c");
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["China"]);
    });

    it.each([
      ["Belgium", "B", ["Belgium", "Albania"]],
      ["Albania", "a", ["Albania", "China"]],
    ] as const)("keeps the first character typed over the whole selected label %s", async (label, typed, options) => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: label });
      const input = wrapper.get<HTMLInputElement>("input");

      input.element.setSelectionRange(0, label.length);
      input.element.dispatchEvent(
        new InputEvent("beforeinput", { data: typed, inputType: "insertText", bubbles: true }),
      );
      await input.setValue(typed);
      await nextTick();

      expect(input.element.value).toBe(typed);
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(options);
    });

    it("keeps a query composed with an IME over the whole selected label", async () => {
      const wrapper = createWrapper({ items: [...ITEMS, "日本"], autocomplete: true, modelValue: "Belgium" });
      const input = wrapper.get<HTMLInputElement>("input");

      function compose(text: string, data: string) {
        input.element.dispatchEvent(
          new InputEvent("beforeinput", { data, inputType: "insertCompositionText", isComposing: true, bubbles: true }),
        );
        input.element.value = text;
        // Each update leaves the caret inside the text being composed.
        input.element.setSelectionRange(text.length, text.length);
        input.element.dispatchEvent(new InputEvent("input", { data, isComposing: true, bubbles: true }));
      }

      input.element.setSelectionRange(0, 7);
      input.element.dispatchEvent(new CompositionEvent("compositionstart", { bubbles: true }));
      compose("に", "に");
      compose("日本", "日本");
      input.element.dispatchEvent(new CompositionEvent("compositionend", { data: "日本", bubbles: true }));
      await nextTick();

      expect(input.element.value).toBe("日本");
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["日本"]);
    });

    it("forgets the replaced selection once the list has opened", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: "Belgium" });
      const input = wrapper.get<HTMLInputElement>("input");

      input.element.setSelectionRange(0, 7);
      input.element.dispatchEvent(new InputEvent("beforeinput", { data: "B", inputType: "insertText", bubbles: true }));
      await input.setValue("B");
      await input.trigger("keydown", { key: "Escape" });
      await nextTick();

      // An edit with no selection reported falls back to the diff, not to the stale whole-label range.
      await input.setValue("Belgiumc");
      await nextTick();

      expect(input.element.value).toBe("c");
    });

    it("keeps the query typed at the end of the label when maska's second delivery lands after the open", async () => {
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: "Belgium" });
      const input = wrapper.get<HTMLInputElement>("input");

      input.element.setSelectionRange(7, 7);
      input.element.dispatchEvent(new InputEvent("beforeinput", { data: "c", inputType: "insertText", bubbles: true }));
      input.element.value = "Belgiumc";
      input.element.dispatchEvent(new CustomEvent("input"));
      await nextTick();

      expect(input.attributes("aria-expanded")).toBe("true");

      input.element.dispatchEvent(new Event("input", { bubbles: true }));
      await nextTick();

      expect(input.element.value).toBe("c");
      expect(wrapper.findAll('[role="option"]').map((option) => option.text())).toEqual(["China"]);
    });

    it("describes the trigger with the details element", () => {
      const wrapper = createWrapper({ items: ITEMS, message: "Pick one" });

      const detailsId = wrapper.get("input").attributes("aria-describedby");

      expect(detailsId).toBeTruthy();
      expect(wrapper.find(`#${detailsId}`).exists()).toBe(true);
    });

    it("points aria-activedescendant at the highlighted option", async () => {
      const wrapper = createWrapper({ items: ITEMS });

      expect(wrapper.get("input").attributes("aria-activedescendant")).toBeUndefined();

      await wrapper.get("input").trigger("focus");
      await wrapper.get("input").trigger("keydown", { key: "ArrowDown" });

      const firstOptionId = wrapper.findAll('[role="option"]')[0].attributes("id");

      expect(wrapper.get("input").attributes("aria-activedescendant")).toBe(firstOptionId);
    });

    it("marks the trigger invalid and required from props", () => {
      const wrapper = createWrapper({ items: ITEMS, error: true, required: true });

      expect(wrapper.get("input").attributes("aria-invalid")).toBe("true");
      expect(wrapper.get("input").attributes("aria-required")).toBe("true");
    });

    it("publishes no active option once the list is closed", async () => {
      const wrapper = createWrapper({ items: ITEMS });
      const input = wrapper.get("input");

      await input.trigger("click");
      await input.trigger("keydown", { key: "ArrowDown" });

      expect(input.attributes("aria-activedescendant")).toBe(wrapper.findAll('[role="option"]')[0].attributes("id"));

      await input.trigger("keydown", { key: "Escape" });

      expect(input.attributes("aria-activedescendant")).toBeUndefined();
    });

    it("keeps the container focusable, so a modal's autofocus lands on it", () => {
      const wrapper = createWrapper({ items: ITEMS });
      const container = wrapper.get(".vc-select__container");

      expect(container.attributes("tabindex")).toBe("-1");

      const returned = focusFirstElement(document.body, {
        ignoreSelector: ".vc-select input",
        extendSelector: ".vc-select__container",
      });

      expect(returned).toBe(true);
      expect(document.activeElement).toBe(container.element);
    });
  });

  describe("custom trigger slot", () => {
    const slots = {
      selected: () => h("span", { class: "probe-selected" }, "chosen"),
      placeholder: () => h("span", { class: "probe-placeholder" }, "pick one"),
    };

    it("keeps the focus on the slotted trigger when clearing takes the clear button away", async () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Albania" }, slots);
      const clearButton = wrapper.get<HTMLButtonElement>(".vc-select-button__clear");
      clearButton.element.focus();

      await clearButton.trigger("click");
      await wrapper.setProps({ modelValue: undefined });

      expect(wrapper.find(".vc-select-button__clear").exists()).toBe(false);
      expect(document.activeElement).toBe(wrapper.get(".vc-select-button__control").element);
    });

    it("keeps a disabled slotted trigger closed when it is clicked", async () => {
      const wrapper = createWrapper({ items: ITEMS, disabled: true }, slots);
      const control = wrapper.get(".vc-select-button__control");

      await control.trigger("click");

      expect(control.attributes("aria-expanded")).toBe("false");
      expect(wrapper.find('[role="listbox"]').exists()).toBe(false);
    });

    it("drops the chevron of a read-only slotted trigger", () => {
      expect(createWrapper({ items: ITEMS }, slots).find(".vc-select-button__icon").exists()).toBe(true);
      expect(createWrapper({ items: ITEMS, readonly: true }, slots).find(".vc-select-button__icon").exists()).toBe(
        false,
      );
    });

    it("points the label at the slotted trigger and hands it the aria-label", () => {
      const wrapper = createWrapper({ items: ITEMS, label: "Country", ariaLabel: "Shipping country" }, slots);
      const control = wrapper.get(".vc-select-button__control");

      expect(wrapper.get("label").attributes("for")).toBe(control.attributes("id"));
      expect(control.attributes("aria-label")).toBe("Shipping country");
    });

    it("links the slotted trigger to the listbox and the highlighted option while open", async () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);
      const control = wrapper.get(".vc-select-button__control");

      expect(control.attributes("aria-controls")).toBeUndefined();
      expect(control.attributes("aria-activedescendant")).toBeUndefined();

      await control.trigger("keydown", { key: "ArrowDown" });

      expect(control.attributes("aria-controls")).toBe(wrapper.get('[role="listbox"]').attributes("id"));
      expect(control.attributes("aria-activedescendant")).toBe(wrapper.findAll('[role="option"]')[0].attributes("id"));
    });

    it("marks the slotted trigger invalid and required and describes it with the details", () => {
      const wrapper = createWrapper({ items: ITEMS, error: true, required: true, message: "Pick one" }, slots);
      const control = wrapper.get(".vc-select-button__control");
      const detailsId = control.attributes("aria-describedby");

      expect(control.attributes("aria-invalid")).toBe("true");
      expect(control.attributes("aria-required")).toBe("true");
      expect(detailsId).toBeTruthy();
      expect(wrapper.find(`#${detailsId}`).exists()).toBe(true);
    });

    it("marks a disabled slotted trigger aria-disabled", () => {
      const control = createWrapper({ items: ITEMS, disabled: true }, slots).get(".vc-select-button__control");

      expect(control.attributes("aria-disabled")).toBe("true");
    });

    it("marks a read-only slotted trigger aria-readonly, and an editable one not", () => {
      expect(
        createWrapper({ items: ITEMS, readonly: true }, slots).get(".vc-select-button__control").attributes(),
      ).toHaveProperty("aria-readonly", "true");
      expect(
        createWrapper({ items: ITEMS }, slots).get(".vc-select-button__control").attributes("aria-readonly"),
      ).toBeUndefined();
    });

    it("passes the selected items to the selected slot in multiple mode, with valueField set", () => {
      const wrapper = createWrapper(
        {
          items: OBJECT_ITEMS,
          textField: "name",
          valueField: "id",
          multiple: true,
          modelValue: [...OBJECT_ITEMS],
          error: true,
        },
        {
          selected: ({ item, error }: { item: unknown; error?: boolean }) =>
            h("span", { class: "probe-selected" }, `${JSON.stringify(item)} ${String(error)}`),
          placeholder: () => h("span", { class: "probe-placeholder" }, "pick one"),
        },
      );

      expect(wrapper.get(".probe-selected").text()).toBe(`${JSON.stringify(OBJECT_ITEMS)} true`);
      expect(wrapper.find(".probe-placeholder").exists()).toBe(false);
    });

    it("passes the error state to the placeholder slot", () => {
      const wrapper = createWrapper(
        { items: ITEMS, error: true },
        { placeholder: ({ error }: { error?: boolean }) => h("span", { class: "probe-placeholder" }, String(error)) },
      );

      expect(wrapper.get(".probe-placeholder").text()).toBe("true");
    });

    it("shows the placeholder slot for an empty multiple selection", () => {
      const wrapper = createWrapper({ items: ITEMS, multiple: true, modelValue: [] }, slots);

      expect(wrapper.find(".probe-selected").exists()).toBe(false);
      expect(wrapper.find(".probe-placeholder").exists()).toBe(true);
    });

    it("shows the placeholder for a single value that resolves to no item", () => {
      const wrapper = createWrapper(
        { items: OBJECT_ITEMS, textField: "name", valueField: "id", modelValue: "missing" },
        slots,
      );

      expect(wrapper.find(".probe-placeholder").exists()).toBe(true);
      expect(wrapper.find(".probe-selected").exists()).toBe(false);
    });

    it("shows the placeholder for a null model, not the selected slot", () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: null }, slots);

      expect(wrapper.find(".probe-placeholder").exists()).toBe(true);
      expect(wrapper.find(".probe-selected").exists()).toBe(false);
    });

    it.each([
      ["Enter", "both slots", slots],
      [" ", "both slots", slots],
      ["Enter", "#selected alone", { selected: slots.selected }],
      ["Enter", "#placeholder alone", { placeholder: slots.placeholder }],
    ])("opens with %j and %s even with autocomplete, since the button takes no typing", async (key, _label, given) => {
      const warn = spyOnWarn();
      const wrapper = createWrapper({ items: ITEMS, autocomplete: true, modelValue: "Albania" }, given);
      const trigger = wrapper.get('[role="combobox"]');

      await trigger.trigger("keydown", { key });

      expect(trigger.attributes("aria-expanded")).toBe("true");
      expect(warn).toHaveBeenCalledWith(expect.stringContaining("has no input"));
    });

    it("follows a slot added after mount when Enter decides between the field and the button", async () => {
      const isSlotted = ref(false);
      // A copy: h() stamps `_ctx` on a raw slots object, and the shared one would carry it into every later mount.
      const wrapper = mountWithReactiveProps(
        () => ({ items: ITEMS, autocomplete: true }),
        () => (isSlotted.value ? { ...slots } : undefined),
      );

      await wrapper.get("input").trigger("keydown", { key: "Enter" });

      expect(wrapper.get("input").attributes("aria-expanded")).toBe("false");

      isSlotted.value = true;
      await nextTick();

      const trigger = wrapper.get('[role="combobox"]');

      expect(trigger.element.tagName).toBe("BUTTON");

      await trigger.trigger("keydown", { key: "Enter" });

      expect(trigger.attributes("aria-expanded")).toBe("true");
    });

    it("renders the button branch instead of the input", () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);

      expect(wrapper.find(".vc-select-button").exists()).toBe(true);
      expect(wrapper.find("input").exists()).toBe(false);
    });

    it("shows the placeholder slot until something is selected", () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);

      expect(wrapper.find(".probe-placeholder").exists()).toBe(true);
      expect(wrapper.find(".probe-selected").exists()).toBe(false);
    });

    it("renders the selected slot for a model value that matches no item", () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Atlantis" }, slots);

      expect(wrapper.find(".probe-selected").exists()).toBe(true);
      expect(wrapper.find(".probe-placeholder").exists()).toBe(false);
    });

    it("passes the resolved item to the selected slot", () => {
      const wrapper = createWrapper(
        { items: OBJECT_ITEMS, textField: "name", valueField: "id", modelValue: "2" },
        {
          selected: ({ item }: { item: unknown }) =>
            h("span", { class: "probe-selected" }, (item as (typeof OBJECT_ITEMS)[number]).name),
          placeholder: () => h("span", { class: "probe-placeholder" }, "pick one"),
        },
      );

      expect(wrapper.find(".probe-placeholder").exists()).toBe(false);
      expect(wrapper.get(".probe-selected").text()).toBe("Belgium");
    });

    it("honours the clearable prop", async () => {
      const wrapper = createWrapper({ items: ITEMS, modelValue: "Albania", clearable: true }, slots);

      expect(wrapper.find(".vc-select-button__clear").exists()).toBe(true);

      await wrapper.get(".vc-select-button__clear").trigger("click");

      expect(wrapper.emitted("update:modelValue")).toEqual([[undefined]]);
    });

    it("hides the clear button when nothing is selected", () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true }, slots);

      expect(wrapper.find(".vc-select-button__clear").exists()).toBe(false);
    });

    it("reflects the size prop as a modifier", () => {
      const wrapper = createWrapper({ items: ITEMS, size: "xs" }, slots);

      expect(wrapper.get(".vc-select-button").classes()).toContain("vc-select-button--size--xs");
    });

    it("opens, closes and reopens on click", async () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);
      const trigger = wrapper.get(".vc-select-button__control");

      await trigger.trigger("click");
      await nextTick();

      expect(trigger.attributes("aria-expanded")).toBe("true");

      await trigger.trigger("click");
      await nextTick();

      expect(trigger.attributes("aria-expanded")).toBe("false");

      await trigger.trigger("click");
      await nextTick();

      expect(trigger.attributes("aria-expanded")).toBe("true");
    });

    it("does not let the click reach the popover wrapper twice", async () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);
      let wrapperClicks = 0;

      wrapper.get(".vc-popover__trigger").element.addEventListener("click", () => (wrapperClicks += 1));
      await wrapper.get(".vc-select-button__control").trigger("click");

      expect(wrapperClicks).toBe(0);
    });

    it("opens the list on ArrowDown", async () => {
      const wrapper = createWrapper({ items: ITEMS }, slots);

      await wrapper.get(".vc-select-button__control").trigger("keydown", { key: "ArrowDown" });
      await nextTick();

      expect(wrapper.get(".vc-select-button__control").attributes("aria-expanded")).toBe("true");
      expect(wrapper.classes()).toContain("vc-select--opened");
    });

    it("owns its block and carries the state modifiers on its own root", () => {
      const wrapper = createWrapper({ items: ITEMS, disabled: true, readonly: true, error: true }, slots);
      const root = wrapper.get(".vc-select-button");

      expect(root.classes()).toEqual(
        expect.arrayContaining([
          "vc-select-button",
          "vc-select-button--size--md",
          "vc-select-button--disabled",
          "vc-select-button--readonly",
          "vc-select-button--error",
        ]),
      );
      expect(wrapper.html()).not.toContain("vc-select__button");
    });

    it("renders a real button element carrying the combobox semantics", () => {
      const wrapper = createWrapper({ items: ITEMS, clearable: true, modelValue: "Belgium" }, slots);
      const trigger = wrapper.get(".vc-select-button__control");

      expect(trigger.element.tagName).toBe("BUTTON");
      expect(trigger.attributes("type")).toBe("button");
      expect(trigger.attributes("role")).toBe("combobox");
      expect(trigger.attributes("aria-haspopup")).toBe("listbox");
      expect(trigger.find("button").exists()).toBe(false);
      expect(wrapper.get(".vc-select-button__clear").element.closest(".vc-select-button__control")).toBeNull();
    });
  });
});

// A select inside a dialog popover: the shape both filter drawers ship, minus the teleport, so
// Escape really travels from the select up to the dialog.
const DialogHost = defineComponent({
  components: { VcPopover: UIKitComponents.VcPopover, VcSelect },

  props: {
    autocomplete: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
    multiple: { type: Boolean, default: false },
    readonly: { type: Boolean, default: false },
    withSelectAll: { type: Boolean, default: false },
    slotted: { type: Boolean, default: false },
    selected: { type: [String, Array], default: undefined },
  },

  setup() {
    return { items: ["Custom date", "Last day", "Last week"] };
  },

  template: `
    <VcPopover role="dialog" aria-label="Filters">
      <template #default="{ triggerProps }">
        <button class="trigger" v-bind="triggerProps">Open</button>
      </template>

      <template #content>
        <VcSelect
          :items="items"
          label="Created date"
          :autocomplete="autocomplete"
          :clearable="clearable"
          :multiple="multiple"
          :readonly="readonly"
          :with-select-all="withSelectAll"
          :model-value="selected"
        >
          <template v-if="slotted" #selected="{ item }">{{ item }}</template>
          <template v-if="slotted" #placeholder>Pick one</template>
        </VcSelect>
      </template>
    </VcPopover>
  `,
});

const mountDialogHost = createWrapperFactory(mount, DialogHost, MOUNT_OPTIONS);

const DIALOG_NAME = "Filters";

// Named, not positional: once the list is open there are two panels.
function dialogIsOpen(wrapper: VueWrapper): boolean {
  return !wrapper.get(`.vc-popover__body[aria-label="${DIALOG_NAME}"]`).attributes("style")?.includes("display: none");
}

function selectIsOpen(wrapper: VueWrapper): boolean {
  return wrapper.get(".vc-select").classes().includes("vc-select--opened");
}

function selectTrigger(wrapper: VueWrapper) {
  return wrapper.get(".vc-select-button__control, .vc-select input");
}

function pressOn(element: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  element.dispatchEvent(event);
  return event;
}

async function openDialogAndSelect(wrapper: VueWrapper) {
  await wrapper.get("button.trigger").trigger("click");
  await nextTick();

  (selectTrigger(wrapper).element as HTMLElement).focus();
  await selectTrigger(wrapper).trigger("click");
  await nextTick();
}

describe("VcSelect inside a dialog popover", () => {
  it("opens its list without closing the dialog", async () => {
    const wrapper = mountDialogHost();
    await openDialogAndSelect(wrapper);

    expect(selectIsOpen(wrapper)).toBe(true);
    expect(dialogIsOpen(wrapper)).toBe(true);
  });

  it.each([
    ["the input trigger", false],
    ["the slotted trigger", true],
  ])("consumes Escape on %s while its list is open, leaving the dialog open", async (_, slotted) => {
    const wrapper = mountDialogHost({ props: { slotted } });
    await openDialogAndSelect(wrapper);

    pressOn(selectTrigger(wrapper).element, "Escape");
    await nextTick();

    expect(selectIsOpen(wrapper)).toBe(false);
    expect(dialogIsOpen(wrapper)).toBe(true);
    expect(document.activeElement).toBe(selectTrigger(wrapper).element);
  });

  it("lets Escape reach the dialog once its list is closed", async () => {
    const wrapper = mountDialogHost();
    await openDialogAndSelect(wrapper);

    pressOn(selectTrigger(wrapper).element, "Escape");
    await nextTick();
    pressOn(selectTrigger(wrapper).element, "Escape");
    await nextTick();

    expect(dialogIsOpen(wrapper)).toBe(false);
  });

  it("ignores an auto-repeated Escape, so holding the key does not close the dialog too", async () => {
    const wrapper = mountDialogHost();
    await openDialogAndSelect(wrapper);

    pressOn(selectTrigger(wrapper).element, "Escape");
    await nextTick();
    pressOn(selectTrigger(wrapper).element, "Escape", { repeat: true });
    await nextTick();

    expect(dialogIsOpen(wrapper)).toBe(true);
  });

  it("consumes Escape from the Select all checkbox and hands focus back to the trigger", async () => {
    const wrapper = mountDialogHost({ props: { multiple: true, withSelectAll: true } });
    await openDialogAndSelect(wrapper);

    const checkbox = wrapper.get(".vc-select-all input");
    (checkbox.element as HTMLElement).focus();
    pressOn(checkbox.element, "Escape");
    await nextTick();

    expect(selectIsOpen(wrapper)).toBe(false);
    expect(dialogIsOpen(wrapper)).toBe(true);
    expect(document.activeElement).toBe(selectTrigger(wrapper).element);
  });

  it.each([[".vc-select-field__clear"], [".vc-select-field__arrow"]])(
    "consumes Escape from %s while its list is open",
    async (selector) => {
      const wrapper = mountDialogHost({ props: { clearable: true, selected: "Last day" } });
      await openDialogAndSelect(wrapper);

      pressOn(wrapper.get(selector).element, "Escape");
      await nextTick();

      expect(selectIsOpen(wrapper)).toBe(false);
      expect(dialogIsOpen(wrapper)).toBe(true);
    },
  );

  it("keeps focus on the trigger when Escape unmounts the clear button", async () => {
    const wrapper = mountDialogHost({ props: { autocomplete: true, clearable: true } });
    await openDialogAndSelect(wrapper);

    const input = wrapper.get(".vc-select input");
    await input.setValue("Cust");
    await nextTick();

    const clear = wrapper.get(".vc-select-field__clear");
    (clear.element as HTMLElement).focus();
    pressOn(clear.element, "Escape");
    await nextTick();
    await nextTick();

    expect(selectIsOpen(wrapper)).toBe(false);
    expect(wrapper.find(".vc-select-field__clear").exists()).toBe(false);
    expect(document.activeElement).toBe(input.element);
  });

  // APG: an editable combobox leaves Enter to its form.
  it.each([
    [false, true],
    [true, false],
  ])("with autocomplete=%s, Enter on the closed trigger is consumed: %s", async (autocomplete, consumed) => {
    const wrapper = mountDialogHost({ props: { autocomplete } });
    await openDialogAndSelect(wrapper);

    pressOn(selectTrigger(wrapper).element, "Escape");
    await nextTick();

    const event = pressOn(selectTrigger(wrapper).element, "Enter");
    await nextTick();

    expect(event.defaultPrevented).toBe(consumed);
    expect(selectIsOpen(wrapper)).toBe(consumed);
  });

  it("leaves Enter alone when the select is readonly", async () => {
    const wrapper = mountDialogHost({ props: { readonly: true } });
    await wrapper.get("button.trigger").trigger("click");
    await nextTick();

    const event = pressOn(selectTrigger(wrapper).element, "Enter");
    await nextTick();

    expect(event.defaultPrevented).toBe(false);
    expect(selectIsOpen(wrapper)).toBe(false);
  });

  it("leaves Enter alone while its list is open with nothing highlighted", async () => {
    const wrapper = mountDialogHost();
    await openDialogAndSelect(wrapper);

    const event = pressOn(selectTrigger(wrapper).element, "Enter");
    await nextTick();

    expect(event.defaultPrevented).toBe(false);
    expect(selectIsOpen(wrapper)).toBe(true);
  });

  it("consumes Enter that accepts the highlighted option", async () => {
    const wrapper = mountDialogHost();
    await openDialogAndSelect(wrapper);

    pressOn(selectTrigger(wrapper).element, "ArrowDown");
    await nextTick();

    const event = pressOn(selectTrigger(wrapper).element, "Enter");
    await nextTick();

    expect(event.defaultPrevented).toBe(true);
    expect(selectIsOpen(wrapper)).toBe(false);
    expect(dialogIsOpen(wrapper)).toBe(true);
  });

  it.each([
    ["the input trigger", false],
    ["the slotted trigger", true],
  ])("returns focus to %s when picking an option closes the list", async (_, slotted) => {
    const wrapper = mountDialogHost({ props: { slotted } });
    await openDialogAndSelect(wrapper);

    const option = wrapper.get(".vc-menu-item__inner");
    (option.element as HTMLElement).focus();
    await option.trigger("click");
    await nextTick();

    expect(selectIsOpen(wrapper)).toBe(false);
    expect(dialogIsOpen(wrapper)).toBe(true);
    expect(document.activeElement).toBe(selectTrigger(wrapper).element);
  });
});

const requiredSelectProps = { items: ["Pickup", "Courier"], label: "Shipping method", required: true };

describe("VcSelect required", () => {
  it("binds the label to the input trigger, which carries aria-required", () => {
    const wrapper = createWrapper(requiredSelectProps);
    const label = wrapper.get(".vc-label");
    const input = wrapper.get('input[role="combobox"]');

    expect(label.attributes("for")).toBe(input.attributes("id"));
    expect(input.attributes("aria-required")).toBe("true");
    expect(label.get(".vc-label__asterisk").attributes("aria-hidden")).toBe("true");
  });

  // The slot trigger is a <button role="combobox">: a label can name it and it allows aria-required.
  it.each([
    ["placeholder", { placeholder: "Select" }, ""],
    ["selected", { selected: "Picked" }, "Pickup"],
  ])("binds the label to a %s-slot trigger, which carries aria-required", (_, slots, modelValue) => {
    const wrapper = createWrapper({ ...requiredSelectProps, modelValue }, slots);
    const label = wrapper.get(".vc-label");
    const control = wrapper.get('button[role="combobox"]');

    expect(label.attributes("for")).toBe(control.attributes("id"));
    expect(control.attributes("aria-required")).toBe("true");
    expect(label.get(".vc-label__asterisk").attributes("aria-hidden")).toBe("true");
  });
});
