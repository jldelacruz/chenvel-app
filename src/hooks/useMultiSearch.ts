import { useState } from 'react';

/** Most "Search By" options one search is tried with (the count hooks must be fixed in number). */
export const MAX_SEARCH_OPTIONS = 4;

/** How many rows a search finds under one "Search By" option. */
export type SearchCount = { total: number | undefined; loading: boolean };

/** One "Search By" option the search was tried with, and how many rows it found. */
export type SearchOption = { searchBy: string; total: number | undefined };

type Options<F> = {
  /** The list's other filters (from its filter pop-up); passed on to `useCount`. */
  filter: F;
  /** The options the text could be meant for, most likely first (at most MAX_SEARCH_OPTIONS). */
  candidatesFor: (query: string) => string[];
  /**
   * Hook: how many rows `query` finds under `searchBy` with `filter`. Called MAX_SEARCH_OPTIONS
   * times on every render; `searchBy` is null for unused slots (then it should fetch nothing).
   */
  useCount: (filter: F, searchBy: string | null, query: string) => SearchCount;
};

/**
 * A list's search bar where the user only types and never picks "Search By". The server searches
 * one option at a time, so the text is counted under each option it could be meant for, and the
 * list shows the first one that finds something, unless the user picks another.
 *
 * `active` is the option to show, or null while the counts are still loading (the list should
 * wait rather than show the wrong option) or when nothing is searched (`query` is '').
 */
export function useMultiSearch<F>({ filter, candidatesFor, useCount }: Options<F>) {
  const [text, setText] = useState(''); // What is typed.
  const [query, setQuery] = useState(''); // The search that was last submitted.
  const [picked, setPicked] = useState<string | null>(null); // Chosen by the user.

  const candidates = query ? candidatesFor(query).slice(0, MAX_SEARCH_OPTIONS) : [];
  const counts: SearchCount[] = [];
  for (let i = 0; i < MAX_SEARCH_OPTIONS; i++) {
    // Same number of calls on every render (unused slots get null), as hooks require.
    // eslint-disable-next-line react-hooks/rules-of-hooks
    counts.push(useCount(filter, candidates[i] ?? null, query));
  }

  const options: SearchOption[] = candidates.map((searchBy, i) => ({ searchBy, total: counts[i].total }));
  const countsLoading = candidates.some((_, i) => counts[i].loading);

  let active: string | null = null;
  if (query) {
    if (picked && candidates.includes(picked)) active = picked;
    else if (!countsLoading) active = (options.find((option) => (option.total ?? 0) > 0) ?? options[0]).searchBy;
  }

  const submit = (value = text) => {
    setQuery(value.trim());
    setPicked(null); // A new search shows its own best option again.
  };

  const clear = () => {
    setText('');
    submit('');
  };

  return {
    text,
    setText,
    query,
    submit,
    clear,
    /** The options tried (only while searching), with their counts once loaded. */
    options,
    active,
    pick: setPicked,
    /** Searching, and the counts aren't all in yet. */
    waiting: !!query && !active,
  };
}

export type MultiSearch = ReturnType<typeof useMultiSearch>;
