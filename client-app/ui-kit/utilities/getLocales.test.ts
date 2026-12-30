import { describe, expect, it, vi } from "vitest";
import { getLocales } from "./getLocales";
import { Logger } from "./logger";

describe("getLocales", () => {
  it("returns the messages of the locale and of the fallback locale as plain objects", async () => {
    const { messages, fallbackMessages } = await getLocales("en", "de");

    expect(messages).toHaveProperty("ui_kit.messages.loading_text");
    expect(messages).not.toHaveProperty("default");
    expect(fallbackMessages).toHaveProperty("ui_kit.messages.loading_text", "Loading...");
  });

  it("loads the fallback locale once when it is the requested one", async () => {
    const { messages, fallbackMessages } = await getLocales("en", "en");

    expect(messages).toHaveProperty("ui_kit.messages.loading_text", "Loading...");
    expect(fallbackMessages).toEqual({});
  });

  it("loads the culture's own file when there is one", async () => {
    const { messages } = await getLocales("en", "pt-BR");

    expect(messages).toHaveProperty("ui_kit.buttons.show_hide_password", "Mostrar/ocultar senha");
  });

  it("loads the language file for a culture without its own file", async () => {
    const { messages } = await getLocales("en", "pt-PT");

    expect(messages).toHaveProperty("ui_kit.buttons.show_hide_password", "Mostrar/ocultar palavra-passe");
  });

  it("returns empty messages and logs when the locale has no file", async () => {
    const error = vi.spyOn(Logger, "error").mockImplementation(() => undefined);

    const { messages } = await getLocales("en", "xx");

    expect(messages).toEqual({});
    expect(error).toHaveBeenCalledWith("Locale: xx for the UI Kit not found", expect.any(Error));
    error.mockRestore();
  });
});
