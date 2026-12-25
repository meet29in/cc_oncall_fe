export { cn } from "cn"

let keys = 0;
/** A key for a row that has just been added to a form. crypto.randomUUID only exists over HTTPS. */
export const newKey = () => `new-${++keys}`;
