import { ContentType } from "@/ui-kit/enums";
import wordIconUrl from "@/ui-kit/images/file-types/file-application-msword.svg?url";
import pdfIconUrl from "@/ui-kit/images/file-types/file-application-pdf.svg?url";
import excelIconUrl from "@/ui-kit/images/file-types/file-application-vnd.ms-excel.svg?url";
import zipIconUrl from "@/ui-kit/images/file-types/file-application-zip.svg?url";
import errorIconUrl from "@/ui-kit/images/file-types/file-error.svg?url";
import fileIconUrl from "@/ui-kit/images/file-types/file-file.svg?url";
import jpegIconUrl from "@/ui-kit/images/file-types/file-image-jpeg.svg?url";
import pngIconUrl from "@/ui-kit/images/file-types/file-image-png.svg?url";
import noImageUrl from "@/ui-kit/images/no-image.svg?url";

// VcImage's default fallback: a resolved URL, so it is not looked up among the app's images.
export const NO_IMAGE_URL = noImageUrl;

// VcFile's icons, resolved URLs too.
export const FILE_ERROR_ICON_URL = errorIconUrl;
export const FILE_DEFAULT_ICON_URL = fileIconUrl;

export const FILE_TYPE_ICON_URLS: Partial<Record<string, string>> = {
  [ContentType["image/jpeg"]]: jpegIconUrl,
  [ContentType["image/png"]]: pngIconUrl,
  [ContentType["application/pdf"]]: pdfIconUrl,
  [ContentType["application/msword"]]: wordIconUrl,
  [ContentType["application/vnd.ms-excel"]]: excelIconUrl,
  [ContentType["application/zip"]]: zipIconUrl,
};
