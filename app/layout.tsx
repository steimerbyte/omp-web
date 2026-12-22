import type { Metadata, Viewport } from "next";
import { PwaRegistration } from "@/components/PwaRegistration";
import { TooltipProvider } from "@/components/ui/tooltip";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "omp-web",
  description: "Web view for the omp (oh-my-pi) coding agent",
  applicationName: "omp-web",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      {
        url: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "omp-web",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  // Matches --bg in app/globals.css: Noctalia cream and warm ink.
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFF9EE" },
    { media: "(prefers-color-scheme: dark)", color: "#16130B" },
  ],
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" translate="no" className="notranslate" suppressHydrationWarning>
      <head>
        <meta name="google" content="notranslate" />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var r=document.documentElement,m=localStorage.getItem("omp-theme")==="dark"?"dark":"light",c=null,p=null,paper=m==="dark"?"#16130B":"#FFF9EE";try{c=JSON.parse(localStorage.getItem("omp-theme-config")||"null")}catch(e){}if(c&&c.version===4&&c.palettes)p=c.palettes[m];r.dataset.ompThemeMode=m;r.style.backgroundColor=p&&p.variables&&p.variables["--bg"]?p.variables["--bg"]:paper;if(p){Object.keys(p.variables).forEach(function(k){r.style.setProperty(k,p.variables[k])});r.dataset.ompThemeName=p.name;r.style.colorScheme=p.colorScheme;r.classList.toggle("dark",p.colorScheme==="dark")}else{r.classList.toggle("dark",m==="dark")}}catch(e){}})();`,
          }}
        />
      </head>
      <body translate="no" className="notranslate">
        {/* Radix's Tooltip throws without a provider. It lives here rather than
            in a panel because the trigger is the shared Pressable, which is
            mounted all over the tree. */}
        <TooltipProvider>{children}</TooltipProvider>
        <PwaRegistration />
      </body>
    </html>
  );
}
