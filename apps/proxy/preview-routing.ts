import { previewRoutingResponse } from "../../scripts/preview-host";

export default function previewRouting(request: Request): Response {
  return previewRoutingResponse(request, process.env);
}
