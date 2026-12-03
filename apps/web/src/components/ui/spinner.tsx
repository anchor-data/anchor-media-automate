/** A small spinning ring for buttons that are working. It takes the text color and sits before the label. */
export function Spinner({ size = 14 }: { readonly size?: number }) {
  return <span className="spinner" aria-hidden="true" style={{ width: size, height: size }} />;
}
