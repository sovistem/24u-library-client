import axios, { type InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, vi } from 'vitest';

type TestResponse = { status: number; data: unknown };

export function mockAxiosAdapter() {
  const request = vi.fn<(config: InternalAxiosRequestConfig) => Promise<TestResponse>>();
  const defaultAdapter = axios.defaults.adapter;

  beforeEach(() => {
    request.mockReset();
    axios.defaults.adapter = async (config) => ({
      config,
      headers: {},
      statusText: '',
      ...(await request(config)),
    });
  });

  afterEach(() => {
    axios.defaults.adapter = defaultAdapter;
  });

  return request;
}
