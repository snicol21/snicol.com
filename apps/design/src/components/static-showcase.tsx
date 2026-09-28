import { Badge } from "@snicol/ui/components/ui/badge";
import { Button } from "@snicol/ui/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@snicol/ui/components/ui/card";

const BUTTON_VARIANTS = ["default", "secondary", "outline", "ghost", "link", "destructive"] as const;
const BADGE_VARIANTS = ["default", "secondary", "destructive", "outline"] as const;

export function StaticShowcase() {
  return (
    <div className="flex flex-col gap-8">
      <div>
        <p className="mb-3 text-sm text-muted-foreground">Button variants</p>
        <div className="flex flex-wrap gap-3">
          {BUTTON_VARIANTS.map((variant) => (
            <Button key={variant} variant={variant}>
              {variant}
            </Button>
          ))}
          <Button disabled>Disabled</Button>
        </div>
      </div>

      <div>
        <p className="mb-3 text-sm text-muted-foreground">Badge variants</p>
        <div className="flex flex-wrap gap-3">
          {BADGE_VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant}>
              {variant}
            </Badge>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Field Notes</CardTitle>
          <CardDescription>A calmer way to collect observations, references, and next steps.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Full Card composition: header, title, description, and content parts, no client boundary required.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
