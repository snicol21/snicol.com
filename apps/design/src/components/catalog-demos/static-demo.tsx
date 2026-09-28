import type { ReactNode } from "react";
import { Badge } from "@snicol/ui/components/ui/badge";
import { Button } from "@snicol/ui/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@snicol/ui/components/ui/card";

const BUTTON_VARIANTS = ["default", "secondary", "outline", "ghost", "link", "destructive"] as const;
const BADGE_VARIANTS = ["default", "secondary", "destructive", "outline"] as const;

export function getStaticDemo(slug: string): ReactNode | null {
  switch (slug) {
    case "button":
      return (
        <div className="flex flex-wrap gap-3">
          {BUTTON_VARIANTS.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
        </div>
      );
    case "badge":
      return (
        <div className="flex flex-wrap gap-3">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
      );
    case "card":
      return (
        <Card>
          <CardHeader>
            <CardTitle>Field Notes</CardTitle>
            <CardDescription>A calmer way to collect observations, references, and next steps.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">Rendered with no client boundary.</p>
          </CardContent>
        </Card>
      );
    default:
      return null;
  }
}
