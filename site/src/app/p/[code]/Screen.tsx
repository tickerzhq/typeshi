import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Playground from "@/components/Playground";
import content from "@/generated/content.json";
import { pageMeta } from "@/lib/meta";
import { decodeShared, verdict } from "@/lib/server-compile";
import type { EditorWords, Example } from "@/lib/types";

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  const src = decodeShared(code);
  if (!src) return { title: "not found" };
  const v = verdict(src);
  const title = v.program ? `${v.program}, a typeshi program` : "a typeshi program";
  return { ...pageMeta({ path: `/p/${code}`, title, description: v.headline }), robots: { index: false } };
}

export async function Shared({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const src = decodeShared(code);
  if (!src) notFound();
  return (
    <>
      <h1 className="visually-hidden">a shared typeshi program</h1>
      <Playground examples={content.examples as Example[]} words={content.editor as EditorWords} initialSource={src} full />
    </>
  );
}
