import type { Metadata } from "next";
import Script from "next/script";
import { Geist, Geist_Mono } from "next/font/google";

import { AppProviders } from "@/components/providers";

import "./globals.css";

const STRIP_EXTENSION_ATTRS = `(function () {
  var names = ["bis_skin_checked", "bis_register"];
  function clean(el) {
    if (!el || !el.removeAttribute) return;
    for (var i = 0; i < names.length; i++) el.removeAttribute(names[i]);
    if (!el.attributes) return;
    for (var j = el.attributes.length - 1; j >= 0; j--) {
      var name = el.attributes[j].name;
      if (name.indexOf("__processed_") === 0) el.removeAttribute(name);
    }
  }
  function walk(root) {
    clean(root);
    if (!root.getElementsByTagName) return;
    var all = root.getElementsByTagName("*");
    for (var i = 0; i < all.length; i++) clean(all[i]);
  }
  function scan() {
    if (document.documentElement) walk(document.documentElement);
  }
  scan();
  new MutationObserver(function (mutations) {
    for (var i = 0; i < mutations.length; i++) {
      var mutation = mutations[i];
      if (mutation.type === "attributes") clean(mutation.target);
      var nodes = mutation.addedNodes;
      for (var j = 0; j < nodes.length; j++) {
        if (nodes[j].nodeType === 1) walk(nodes[j]);
      }
    }
  }).observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["bis_skin_checked", "bis_register"],
  });
})();`;

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Recruiting Performance",
    template: "%s · Recruiting Performance",
  },
  description: "Internal recruiter performance dashboard for trucking recruiting operations.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body suppressHydrationWarning className="min-h-full bg-background font-sans text-foreground">
        <Script id="strip-extension-attrs" strategy="beforeInteractive">
          {STRIP_EXTENSION_ATTRS}
        </Script>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
