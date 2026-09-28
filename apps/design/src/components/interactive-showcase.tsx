"use client";

import { Separator } from "@snicol/ui/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@snicol/ui/components/ui/tabs";
import { ToggleGroup, ToggleGroupItem } from "@snicol/ui/components/ui/toggle-group";
import { Tooltip, TooltipContent, TooltipTrigger } from "@snicol/ui/components/ui/tooltip";
import { Button } from "@snicol/ui/components/ui/button";

export function InteractiveShowcase() {
  return (
    <div className="flex flex-col gap-8">
      <Tabs defaultValue="alignment">
        <TabsList aria-label="Tabs demo sections">
          <TabsTrigger value="alignment">Alignment</TabsTrigger>
          <TabsTrigger value="density">Density</TabsTrigger>
        </TabsList>
        <TabsContent value="alignment">
          <p className="text-sm text-muted-foreground">
            Arrow keys move focus between triggers and switch panels in one motion.
          </p>
        </TabsContent>
        <TabsContent value="density">
          <p className="text-sm text-muted-foreground">
            The active panel is announced through aria-labelledby back to its trigger.
          </p>
        </TabsContent>
      </Tabs>

      <div>
        <p className="mb-3 text-sm text-muted-foreground">ToggleGroup, single selection</p>
        <ToggleGroup type="single" defaultValue="grid" aria-label="Layout density" variant="outline">
          <ToggleGroupItem value="grid" aria-label="Grid layout">
            Grid
          </ToggleGroupItem>
          <ToggleGroupItem value="list" aria-label="List layout">
            List
          </ToggleGroupItem>
        </ToggleGroup>
      </div>

      <div className="flex items-center gap-4">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button variant="outline">Hover or focus me</Button>
          </TooltipTrigger>
          <TooltipContent>Opens identically on hover and keyboard focus.</TooltipContent>
        </Tooltip>
        <Separator orientation="vertical" className="h-8" />
        <span className="text-sm text-muted-foreground">Vertical separator, decorative by default</span>
      </div>
    </div>
  );
}
