import Link from "next/link";
import LeanReplay from "@/components/LeanReplay";
import PageHead from "@/components/PageHead";
import { permitExample } from "@/lib/lean-example";

export function Layout({ children }: { children: React.ReactNode }) {
  return <div className="wrap">{children}</div>;
}

export function Heading({ title, description, linkText, href }: { title: string; description: string; linkText: string; href: string }) {
  return (
    <PageHead title={title}>
      {description} <Link href={href}>{linkText}</Link>
    </PageHead>
  );
}

export function Proof() {
  return <LeanReplay example={permitExample()} />;
}
