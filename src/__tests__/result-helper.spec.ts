import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

import { ApiError } from '@/api/api-error.class';
import { parseDto, toApiResultAsync } from '@/helpers/result.helper';

const schema = v.object({ name: v.string(), author: v.object({ year: v.number() }) });

describe('result helpers', () => {
  it('returns parsed data on success', () => {
    const input = { name: 'Duna', author: { year: 1965 } };

    expect(parseDto(schema, input)).toEqual({ success: true, data: input });
  });

  it('groups issue messages by dot path on failure', () => {
    const result = parseDto(schema, { name: 1, author: { year: 'x' } });

    expect(result.success).toBe(false);
    expect(result.success ? [] : Object.keys(result.errors).sort()).toEqual([
      'author.year',
      'name',
    ]);
  });

  it('settles API errors into a failed result and rethrows anything else', async () => {
    const error = new ApiError('http', 404);

    await expect(toApiResultAsync(Promise.resolve(1))).resolves.toEqual({ success: true, data: 1 });
    await expect(toApiResultAsync(Promise.reject(error))).resolves.toEqual({
      success: false,
      error,
    });
    await expect(toApiResultAsync(Promise.reject(new Error('bug')))).rejects.toThrow('bug');
  });
});
