export function CmsSignOut() {
  return (
    <form className="snicol-cms-sign-out" action="/logout" method="post">
      <button type="submit">Sign out</button>
    </form>
  );
}
