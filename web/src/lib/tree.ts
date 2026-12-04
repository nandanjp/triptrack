// Pure operations on a tree of nodes that each have an id and children: the shape
// of nested lists, outlines and block editors. Every function returns a new tree,
// so they suit optimistic UI state.

export type TreeNode<T> = T & { id: number; children: TreeNode<T>[] };
export type Place<T> = { node: TreeNode<T>; parent: TreeNode<T> | null; siblings: TreeNode<T>[]; index: number };

export function locate<T>(tree: TreeNode<T>[], id: number, parent: TreeNode<T> | null = null): Place<T> | undefined {
  for (const [index, node] of tree.entries()) {
    if (node.id === id) return { node, parent, siblings: tree, index };
    const inside = locate(node.children, id, node);
    if (inside) return inside;
  }
}

export function update<T>(tree: TreeNode<T>[], id: number, fn: (node: TreeNode<T>) => TreeNode<T>): TreeNode<T>[] {
  return tree.map((node) => (node.id === id ? fn(node) : { ...node, children: update(node.children, id, fn) }));
}

export function remove<T>(tree: TreeNode<T>[], id: number): TreeNode<T>[] {
  return tree.filter((node) => node.id !== id).map((node) => ({ ...node, children: remove(node.children, id) }));
}

// Seats `node` under `parentId` (the top level when null), directly after `afterId`
// (first when null).
export function insert<T>(tree: TreeNode<T>[], parentId: number | null, afterId: number | null, node: TreeNode<T>): TreeNode<T>[] {
  const seat = (siblings: TreeNode<T>[]) => {
    const at = afterId === null ? 0 : siblings.findIndex((s) => s.id === afterId) + 1;
    return [...siblings.slice(0, at), node, ...siblings.slice(at)];
  };
  if (parentId === null) return seat(tree);
  return update(tree, parentId, (parent) => ({ ...parent, children: seat(parent.children) }));
}

// Every node in reading order.
export function flat<T>(tree: TreeNode<T>[]): TreeNode<T>[] {
  return tree.flatMap((node) => [node, ...flat(node.children)]);
}

export const contains = <T,>(node: TreeNode<T>, id: number): boolean =>
  node.children.some((child) => child.id === id || contains(child, id));
