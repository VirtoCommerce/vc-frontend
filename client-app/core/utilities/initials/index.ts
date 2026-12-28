interface INameSource {
  firstName?: string;
  lastName?: string;
  fullName?: string;
  /** The login, used when there is no full name. */
  userName?: string;
}

/** The first letters of the first and the last name; a name without letters, such as a numeric login, has none. */
export function getInitials({ firstName, lastName, fullName, userName }: INameSource): string {
  const first = getFirstLetter(firstName);
  const last = getFirstLetter(lastName);

  if (first && last) {
    return `${first}${last}`.toLocaleUpperCase();
  }

  // The first letter of every word, a word being a run of letters, marks and apostrophes, and in a full name hyphens
  // too: "Mary O'Brien" gives M and O, "Smith Anne-Marie" S and A, the login "john-doe" J and D. An email login counts
  // up to its "@", so the domain gives no letter.
  const word = fullName ? /(\p{L})[\p{L}\p{M}'’-]*/gu : /(\p{L})[\p{L}\p{M}'’]*/gu;
  const name = (fullName || userName || "").replace(/@.*/u, "");
  const letters = Array.from(name.matchAll(word), (match) => match[1]);

  return (letters.length > 1 ? `${letters[0]}${letters.at(-1)}` : letters.join("")).toLocaleUpperCase();
}

function getFirstLetter(text: string | undefined): string | undefined {
  return /\p{L}/u.exec(text ?? "")?.[0];
}
