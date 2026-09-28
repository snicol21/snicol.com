"use client";

import type { ReactNode } from "react";
import { Button } from "@snicol/ui/components/ui/button";
import { Separator } from "@snicol/ui/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@snicol/ui/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@snicol/ui/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@snicol/ui/components/ui/tooltip";

export function ClientDemo({ slug }: { slug: string }): ReactNode {
  switch (slug) {
    case "button":
      return (
        <Button disabled onClick={() => {}}>
          Disabled
        </Button>
      );
    case "separator":
      return (
        <div className="flex h-16 items-center gap-4">
          <span className="text-sm text-muted-foreground">Left</span>
          <Separator orientation="vertical" className="h-8" />
          <span className="text-sm text-muted-foreground">Right</span>
        </div>
      );
    case "tabs":
      return (
        <Tabs defaultValue="one">
          <TabsList aria-label="Example tabs">
            <TabsTrigger value="one">One</TabsTrigger>
            <TabsTrigger value="two">Two</TabsTrigger>
          </TabsList>
          <TabsContent value="one">
            <p className="text-sm text-muted-foreground">Panel one, reached by arrow key or click.</p>
          </TabsContent>
          <TabsContent value="two">
            <p className="text-sm text-muted-foreground">Panel two, reached by arrow key or click.</p>
          </TabsContent>
        </Tabs>
      );
    case "toggle-group":
      return (
        <ToggleGroup type="single" defaultValue="grid" aria-label="Layout density" variant="outline">
          <ToggleGroupItem value="grid" aria-label="Grid layout">
            Grid
          </ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="List layout">
            List
          </ToggleGroupItem>
        </ToggleGroup>
      );
    case "tooltip":
      return (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline">Hover or focus me</Button>
          </TooltipTrigger>
          <TooltipContent>Opens identically on hover and keyboard focus.</TooltipContent>
        </Tooltip>
      );
    default:
      return null;
  }
}
