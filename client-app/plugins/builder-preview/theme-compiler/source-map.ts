const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const CONTINUATION = 32;

export interface ISourceMap {
  sources: string[];
  mappings: string;
}

export interface ISourcePosition {
  source: string;
  /** 1-based. */
  line: number;
}

/** One segment of a mapping: where a generated column comes from. */
interface ISegment {
  column: number;
  source: number;
  line: number;
}

/** Base64 VLQ, as source maps write numbers: five bits a digit, the lowest bit of the first value the sign. */
function decodeValues(segment: string): number[] {
  const values: number[] = [];
  let value = 0;
  let shift = 0;

  for (const character of segment) {
    const digit = BASE64.indexOf(character);

    value += (digit % CONTINUATION) * 2 ** shift;

    if (digit >= CONTINUATION) {
      shift += 5;
    } else {
      values.push(value % 2 === 1 ? -(value - 1) / 2 : value / 2);
      value = 0;
      shift = 0;
    }
  }

  return values;
}

function decodeLines(mappings: string): ISegment[][] {
  let source = 0;
  let line = 0;

  return mappings.split(";").map((text) => {
    let column = 0;
    const segments: ISegment[] = [];

    for (const segment of text.split(",")) {
      const values = segment ? decodeValues(segment) : [];

      if (values.length >= 4) {
        column += values[0];
        source += values[1];
        line += values[2];
        segments.push({ column, source, line });
      } else if (values.length) {
        column += values[0];
      }
    }

    return segments;
  });
}

/** Finds the source line of a generated position; `line` and `column` are 1-based, as PostCSS gives them. */
export function createSourceLookup(map: ISourceMap): (line: number, column: number) => ISourcePosition | undefined {
  const lines = decodeLines(map.mappings);

  return (line, column) => {
    const segments = lines[line - 1];

    if (!segments?.length) {
      return undefined;
    }

    const segment = [...segments].reverse().find((candidate) => candidate.column <= column - 1) ?? segments[0];

    if (map.sources[segment.source] === undefined) {
      return undefined;
    }

    return { source: map.sources[segment.source], line: segment.line + 1 };
  };
}
