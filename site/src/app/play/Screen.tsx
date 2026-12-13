import Playground from "@/components/Playground";
import content from "@/generated/content.json";
import type { EditorWords, Example } from "@/lib/types";

export function Layout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function Title({ text }: { text: string }) {
  return <h1 className="visually-hidden">{text}</h1>;
}

export function Editor() {
  return <Playground examples={content.examples as Example[]} words={content.editor as EditorWords} full />;
}
