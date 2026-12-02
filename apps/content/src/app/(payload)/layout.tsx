import config from "@payload-config";
import "@payloadcms/next/css";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import type { Viewport } from "next";
import type { ServerFunctionClient } from "payload";
import React from "react";
import { siteViewport } from "@snicol/ui/site-viewport";
import { importMap } from "./cms/importMap.js";
import "./custom.css";

export const viewport: Viewport = siteViewport;

type Args = {
  children: React.ReactNode;
};

const serverFunction: ServerFunctionClient = async function (args) {
  "use server";
  return handleServerFunctions({
    ...args,
    config,
    importMap,
  });
};

const Layout = ({ children }: Args) => (
  <RootLayout config={config} importMap={importMap} serverFunction={serverFunction}>
    {children}
  </RootLayout>
);

export default Layout;
