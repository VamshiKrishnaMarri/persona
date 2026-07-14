import { queryClient } from './query-client';

describe('queryClient', () => {
  it('applies the conservative server-state defaults', () => {
    const queries = queryClient.getDefaultOptions().queries;
    expect(queries?.staleTime).toBe(30_000);
    expect(queries?.retry).toBe(1);
  });
});
