// The computations of the Dafny proof pages, each with its picture.
const LABS = {};
/** The working picture for a proof, or null: then the page shows the code large. */
export const labFor = (short) => LABS[short] || null;
