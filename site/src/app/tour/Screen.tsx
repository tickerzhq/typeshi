import { PageEnd } from "@/components/Plate";
import TourIndex from "@/components/TourIndex";
import content from "@/generated/content.json";
import type { Lesson } from "@/lib/types-tour";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<PageEnd from="/tour" /></>;
}

export function Heading({ title, description }: { title: string; description: string }) {
  return (
    <header className="frame pt-10 pb-8 md:pt-20 md:pb-14">
      <h1 className="m-0 max-w-[11ch] text-heading leading-[0.96] tracking-[-0.035em]">{title}</h1>
      <p className="mt-4 mb-0 max-w-[34ch] text-lede text-ink-2 md:text-subhead">{description}</p>
    </header>
  );
}

export function Lessons() {
  const lessons = (content.tour as Lesson[]).map(({ n, slug, title }) => ({ n, slug, title }));
  return <TourIndex lessons={lessons} />;
}
