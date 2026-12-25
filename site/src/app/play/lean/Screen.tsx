import LeanReplay from "@/components/LeanReplay";
import { PageEnd, Plate } from "@/components/Plate";
import { permitExample } from "@/lib/lean-example";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}<PageEnd from="/play/lean" /></>;
}

export function Heading({ title, description, linkText, href }: { title: string; description: string; linkText: string; href: string }) {
  return (
    <Plate page="/play/lean" title={title} action={{ href: "#prove", label: "Prove a file" }} second={{ href, label: linkText }}>{description}</Plate>
  );
}

export function Proof() {
  return <div id="prove" className="frame scroll-mt-16 pt-14 md:pt-28"><LeanReplay example={permitExample()} /></div>;
}
