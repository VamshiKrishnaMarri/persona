// Static asset module declarations so image imports type-check (Metro bundles
// them at runtime). RN resolves the import to an asset module id.
declare module '*.png' {
  const value: number;
  export default value;
}
declare module '*.jpg' {
  const value: number;
  export default value;
}
