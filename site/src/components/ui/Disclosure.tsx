import Glyph from "./Glyph";

/** Native details keeps keyboard navigation and expanded state even before hydration. */
export default function Disclosure({ children, className = "text-small" }: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <summary className={`flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 py-3 text-ink transition-colors hover:text-brand-text [&::-webkit-details-marker]:hidden ${className}`}>
      {children}
      <Glyph name="expand" className="text-ink-2 transition-transform in-open:rotate-180 motion-reduce:transition-none" />
    </summary>
  );
}
