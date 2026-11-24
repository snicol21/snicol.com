function disabled() {
  return new Response(null, { status: 404 });
}

export const GET = disabled;
export const POST = disabled;
export const PUT = disabled;
export const PATCH = disabled;
export const DELETE = disabled;
export const OPTIONS = disabled;
