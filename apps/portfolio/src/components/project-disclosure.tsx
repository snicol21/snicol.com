import type { ReactNode } from "react";
import { Badge } from "@snicol/ui/components/ui/badge";
import type { PortfolioProject } from "../content/projects";

export function ProjectDisclosure({
  project,
  action,
}: {
  project: PortfolioProject;
  action: ReactNode;
}) {
  return (
    <details className="project-entry snicol-lift snicol-card">
      <summary>
        <h3 className="project-title">{project.title}</h3>
        <span className="project-summary">{project.summary}</span>
        <span
          className="project-tags"
          role="list"
          aria-label={`${project.title} tags`}
        >
          {project.tags.map((tag) => (
            <Badge key={tag} role="listitem" variant="outline">
              {tag}
            </Badge>
          ))}
        </span>
      </summary>
      <div className="project-details">
        <p className="project-status">
          <span className="status-dot" aria-hidden="true" />
          Project details open
        </p>
        <p className="project-detail-copy">{project.detail}</p>
        {action}
      </div>
    </details>
  );
}
