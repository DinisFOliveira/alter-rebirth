/**
 * Remembers what was worked out from an object for as long as that object is the current one. It works
 * because the app's state is never changed in place: any change makes a new object, which is worked out anew.
 */
export function perObject(compute) {
  const known = new WeakMap();
  return (obj) => {
    if (!known.has(obj)) known.set(obj, compute(obj));
    return known.get(obj);
  };
}
