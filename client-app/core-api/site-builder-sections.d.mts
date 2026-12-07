/** Why a declared Site Builder section or block is one the designer cannot show or the server refuses; undefined when it is not. */
export declare function siteBuilderSectionError(entry: unknown): string | undefined;

/** Why a section type cannot be the plugin's; undefined when it can. The `<remote name>-` prefix is checked when the remote name is given. */
export declare function siteBuilderSectionTypeError(type: string, remoteName?: string): string | undefined;
