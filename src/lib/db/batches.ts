export async function mapInBatches<T, R>(values: T[], transform: (value: T) => Promise<R>, size = 4): Promise<R[]> {
  const results: R[] = [];
  for (let offset = 0; offset < values.length; offset += size) {
    results.push(...await Promise.all(values.slice(offset, offset + size).map(transform)));
  }
  return results;
}
