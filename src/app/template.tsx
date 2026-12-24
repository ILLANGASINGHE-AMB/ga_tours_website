/**
 * A template re-mounts on every navigation (links, back and forward buttons),
 * so the soft fade below plays each time a page changes.
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="ga-page-fade">{children}</div>;
}
