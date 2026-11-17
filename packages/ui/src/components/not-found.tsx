import { siteRoutes } from "../site-routes";

export function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>
        {siteRoutes.map((route) => (
          <a className="snicol-link" href={route.path} key={route.id}>
            {route.label}
          </a>
        ))}
      </p>
    </main>
  );
}
