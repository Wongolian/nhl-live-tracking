export function pageSize(width: number, height: number, compact: boolean) {
  const columns = Math.min(
    compact ? 6 : 4,
    Math.max(1, Math.floor((width + 10) / (compact ? 246 : 305))),
  );
  const rows = Math.max(
    1,
    Math.min(
      compact ? 5 : 3,
      Math.floor((height + 10) / (compact ? 112 : 161)),
    ),
  );
  return { columns, rows, capacity: columns * rows };
}

export function pageWindow(count: number, capacity: number, index: number) {
  const pages = Math.max(1, Math.ceil(count / capacity));
  const page = Math.max(0, Math.min(pages - 1, index));
  return { page, pages, start: page * capacity, end: (page + 1) * capacity };
}
