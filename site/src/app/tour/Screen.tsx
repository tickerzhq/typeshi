import Footer from "@/components/Footer";
import PageHead from "@/components/PageHead";
import TourIndex from "@/components/TourIndex";
import content from "@/generated/content.json";
import type { Lesson } from "@/lib/types-tour";
import s from "./tour.module.css";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div className={`wrap ${s.page}`}>{children}</div>
      <Footer />
    </>
  );
}

export function Heading({ title, description }: { title: string; description: string }) {
  return <PageHead title={title}>{description}</PageHead>;
}

export function Lessons() {
  const lessons = (content.tour as Lesson[]).map(({ n, slug, chapter, title, body }) => ({
    n,
    slug,
    chapter,
    title,
    blurb: body.split("\n\n")[0].replace(/\*\*/g, ""),
  }));
  return <TourIndex lessons={lessons} />;
}
