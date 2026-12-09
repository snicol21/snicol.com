export function postArticleTags(post: {
  readonly publishedAt: string | null;
  readonly author: string | null;
}): { publishedTime?: string; authors?: string[] } {
  return {
    ...(post.publishedAt ? { publishedTime: post.publishedAt } : {}),
    ...(post.author ? { authors: [post.author] } : {}),
  };
}
