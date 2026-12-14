import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./tokens.css";
import "./style.css";

const sans = localFont({src:"../public/fonts/Geist-Latin.woff2",weight:"100 900",variable:"--sans",display:"swap"});
const mono = localFont({src:"../public/fonts/GeistMono-Latin.woff2",weight:"100 900",variable:"--mono",display:"swap",adjustFontFallback:false});
const title = "Tickerz Labs · Can one AI pick up where another left off?";
const description = "An open experiment in collective intelligence. Explore 4,096 neural network swaps, simulated worlds and real typeshi programs.";
export const metadata: Metadata = {
  metadataBase:new URL("https://labs.tickerz.com"),
  title, description,
  alternates:{canonical:"/",types:{"application/json":"/research.json","text/plain":"/llms.txt"}},
  openGraph:{title,description,siteName:"Tickerz Labs",url:"/",images:["/social.png"]},
  twitter:{card:"summary_large_image",title,description,images:["/social.png"]}
};
export const viewport: Viewport = {themeColor:"#F1F6F6",colorScheme:"light dark"};
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en" data-theme="paper" className={sans.variable+" "+mono.variable}><head><link rel="stylesheet" href="/tickerz.css"/><link rel="service-desc" type="application/json" href="/openapi.json"/><link rel="api-catalog" type="application/linkset+json" href="/.well-known/api-catalog"/></head><body className="font-sans antialiased">{children}</body></html>
}
