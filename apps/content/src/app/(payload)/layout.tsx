import config from "@payload-config";
import "@payloadcms/next/css";
import { handleServerFunctions, RootLayout } from "@payloadcms/next/layouts";
import { siteIcons } from "@snicol/ui/site-icons";
import "@snicol/ui/styles.css";
import type { ServerFunctionClient } from "payload";
import React from "react";
import { importMap } from "./cms/importMap.js";
import "./custom.css";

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

export const metadata = {
  icons: siteIcons,
};
