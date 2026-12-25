import { useLayoutEffect, useState } from "react";

/**
 * State for something that opens over the page. Next keeps recently visited pages alive
 * out of sight, so without this a dialog left open would still be there on coming back.
 */
export function useTransientState<T>(closed: T): [T, (value: T) => void] {
  const [value, setValue] = useState(closed);
  useLayoutEffect(() => () => setValue(closed), [closed]);
  return [value, setValue];
}
