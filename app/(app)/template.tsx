/** Re-mounts on every page change, so each page slides gently into place. */
export default function PageTransition({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
