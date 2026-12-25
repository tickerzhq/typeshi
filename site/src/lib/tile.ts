/** Where lesson n's tablet is in the picture of all 21; the last lessons start over. */
export const tile = (n: number) => `${((n - 1) % 3) * 50}% ${((Math.floor((n - 1) / 3) % 7) * 100) / 6}%`;
