/** As the designer reads a text per culture: culture names, at least one with a subtag such as "en-US". */
export declare const CULTURE_NAME: RegExp;
export declare const CULTURE_NAME_WITH_SUBTAG: RegExp;

/** Why a declared Site Builder section or block is one the designer cannot show or the server refuses; undefined when it is not. */
export declare function siteBuilderSectionError(entry: unknown): string | undefined;

/** Why a section type cannot be the plugin's; undefined when it can. The `<remote name>-` prefix is checked when the remote name is given. */
export declare function siteBuilderSectionTypeError(type: string, remoteName?: string): string | undefined;
