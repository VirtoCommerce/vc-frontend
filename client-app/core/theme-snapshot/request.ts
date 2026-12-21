import { getLanguageCode, isRecord, Logger } from "@/core/utilities";
import { readThemeDesign } from "./design";
import {
  HTTP_ERROR_MESSAGE_PREFIX,
  THEME_SNAPSHOT_GLOBAL,
  THEME_SNAPSHOT_LOG_SCOPE,
  THEME_SNAPSHOT_OPERATION,
  THEME_SNAPSHOT_QUERY,
} from "./query";
import type { IPublishedTheme, IThemeMenu, IThemeSlug, IThemeSlugPage, IThemeSnapshot } from "./types";

export interface IThemeSnapshotVariables {
  domain?: string;
  storeId?: string;
  cultureName?: string;
  /** Without its language prefix. */
  permalink?: string;
}

export interface IThemeSnapshotRequest {
  variables: IThemeSnapshotVariables;
  response: Promise<unknown>;
}

/** `2` adds a design Site Builder compiled. */
const SUPPORTED_FORMATS: readonly unknown[] = [1, 2];

const REJECTED_REQUEST_MESSAGE = `${HTTP_ERROR_MESSAGE_PREFIX}400`;

class ThemeSnapshotRejectedError extends Error {}

export function takeBootThemeSnapshotRequest(): IThemeSnapshotRequest | undefined {
  const holder = globalThis as unknown as Record<string, unknown>;
  const request = holder[THEME_SNAPSHOT_GLOBAL];
  delete holder[THEME_SNAPSHOT_GLOBAL];

  return isRecord(request) && request.response instanceof Promise && isRecord(request.variables)
    ? { variables: request.variables, response: request.response }
    : undefined;
}

/** Skips the Apollo client: the snapshot is the same for every visitor, so the request carries no token. */
export function requestThemeSnapshot(variables: IThemeSnapshotVariables): IThemeSnapshotRequest {
  const response = fetch("/graphql", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ operationName: THEME_SNAPSHOT_OPERATION, query: THEME_SNAPSHOT_QUERY, variables }),
  }).then(async (result) => {
    if (!result.ok) {
      throw new Error(`${HTTP_ERROR_MESSAGE_PREFIX}${result.status}`);
    }

    return (await result.json()) as unknown;
  });

  return { variables, response };
}

/** `null` means no usable theme: the store setting is off or the format is unsupported. Throws on a GraphQL error. */
export function readThemeSnapshotResponse(
  body: unknown,
  requestedCultureName?: string,
  requestedPermalink?: string,
): IPublishedTheme | null {
  if (!isRecord(body)) {
    throw new Error("The theme snapshot response is not an object");
  }

  if (Array.isArray(body.errors) && body.errors.length) {
    const message = `The theme snapshot request failed: ${JSON.stringify(body.errors)}`;
    // A request error (the query itself is invalid here) comes without `data`; one raised while running it,
    // which may pass, keeps the key, if only as `data: null`.
    throw "data" in body ? new Error(message) : new ThemeSnapshotRejectedError(message);
  }

  const field = isRecord(body.data) ? body.data.themeSnapshot : undefined;

  if (!isRecord(field)) {
    return null;
  }

  const snapshot = parseSnapshotContent(field.content);

  if (!snapshot || typeof field.storeId !== "string" || typeof field.cultureName !== "string") {
    return null;
  }

  return {
    storeId: field.storeId,
    cultureName: field.cultureName,
    requestedCultureName,
    publication: typeof field.publication === "number" ? field.publication : snapshot.publication,
    snapshot,
    menus: Array.isArray(field.menus) ? field.menus.filter(isMenu) : [],
    slug: requestedPermalink === undefined ? undefined : readSlug(field.slug, requestedPermalink),
  };
}

/**
 * The backend refused the query itself, as one without the snapshot in its schema does: asking again gets the same.
 * Both request paths reject an HTTP error with its status alone, so the message identifies a refused request.
 */
export function isThemeSnapshotRejected(error: unknown): boolean {
  return (
    error instanceof ThemeSnapshotRejectedError ||
    (error instanceof Error && error.message === REJECTED_REQUEST_MESSAGE)
  );
}

type LanguageCheckedThemeType = Pick<IPublishedTheme, "cultureName" | "requestedCultureName">;

/**
 * The server answers a language with no file in its default language, which still counts as that language.
 * A language part (`fr`, a URL prefix) counts only when another language was served: a culture of that language
 * served for it may not be the one the storefront resolved.
 */
export function isThemeForLanguage(theme: LanguageCheckedThemeType, cultureName: string): boolean {
  return isSameLanguage(theme.cultureName, cultureName) || isAskedLanguage(theme, cultureName);
}

function isAskedLanguage(theme: LanguageCheckedThemeType, cultureName: string): boolean {
  const requested = theme.requestedCultureName?.toLowerCase();

  return (
    isSameLanguage(requested, cultureName) &&
    (requested === cultureName.toLowerCase() || getLanguageCode(theme.cultureName) !== requested)
  );
}

function isSameLanguage(name: string | undefined, cultureName: string): boolean {
  if (!name) {
    return false;
  }

  const value = name.toLowerCase();
  const expected = cultureName.toLowerCase();

  return value === expected || (!value.includes("-") && getLanguageCode(expected) === value);
}

function parseSnapshotContent(content: unknown): IThemeSnapshot | undefined {
  if (typeof content !== "string") {
    return undefined;
  }

  try {
    const value: unknown = JSON.parse(content);

    if (!isRecord(value) || !SUPPORTED_FORMATS.includes(value.format)) {
      Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Ignored a snapshot in a format this storefront does not read`, {
        format: isRecord(value) ? value.format : undefined,
      });
      return undefined;
    }

    return {
      ...(value as unknown as IThemeSnapshot),
      templates: isRecord(value.templates) ? (value.templates as IThemeSnapshot["templates"]) : {},
      design: value.format === 2 ? readThemeDesign(value.design, value.assetsBaseUrl) : undefined,
    };
  } catch (error) {
    Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Ignored a snapshot that is not valid JSON`, error);
    return undefined;
  }
}

function isMenu(value: unknown): value is IThemeMenu {
  return isRecord(value) && typeof value.name === "string" && Array.isArray(value.items);
}

function readSlug(value: unknown, permalink: string): IThemeSlug | undefined {
  if (!isRecord(value) || typeof value.objectType !== "string" || typeof value.objectId !== "string") {
    return undefined;
  }

  return {
    permalink,
    objectType: value.objectType,
    objectId: value.objectId,
    page: isRecord(value.page) ? readSlugPage(value.page) : undefined,
  };
}

function readSlugPage(value: Record<string, unknown>): IThemeSlugPage {
  return {
    source: typeof value.source === "string" ? value.source : undefined,
    permalink: typeof value.permalink === "string" ? value.permalink : undefined,
    settings: parseSettings(value.settings),
  };
}

function parseSettings(value: unknown): Record<string, unknown> | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  try {
    const settings: unknown = JSON.parse(value);
    return isRecord(settings) ? settings : undefined;
  } catch (error) {
    Logger.warn(`${THEME_SNAPSHOT_LOG_SCOPE} Ignored page settings that are not valid JSON`, error);
    return undefined;
  }
}
