import type { Metadata } from "next";
import Footer from "@/components/Footer";
import { Plate } from "@/components/Plate";

export const metadata: Metadata = { title: "404" };

// Our own not-found page, so the site's tokens and theme apply. Next's built-in one sets its own body
// colors from prefers-color-scheme, which left a dark header over a white page in the light theme.
export default function NotFound() {
  return <><Plate page="/exploits" title="404. Nothing here." action={{ href: "/", label: "Back home" }}>This page broke, moved or never existed.</Plate><Footer /></>;
}
