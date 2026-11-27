import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from './config';
import type {
  BookingRequest,
  Category,
  CreateRequestBody,
  Meta,
  Page,
  RequestQuery,
  Resource,
  ResourceQuery,
  ResourceWrite,
  Summary,
} from './types';

/** Стан з демо-роллю потрібен prepareHeaders; тип описано локально, щоб уникнути циклу імпортів. */
interface StateWithRole {
  demoRole: { role: 'viewer' | 'editor' };
}

/**
 * Єдиний API slice RTK Query: власник УСІХ серверних DTO у React-клієнті.
 * Tags:
 *  - Resource:{id} / Resource:LIST — detail і сторінки каталогу;
 *  - Request:{id} / Request:LIST — заявки;
 *  - Summary — підсумки dashboard.
 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders(headers, { getState }) {
      const role = (getState() as StateWithRole).demoRole.role;
      if (role === 'editor') headers.set('X-Demo-Role', 'editor');
      return headers;
    },
  }),
  tagTypes: ['Resource', 'Request', 'Summary', 'Category'],
  endpoints: (build) => ({
    getMeta: build.query<Meta, void>({ query: () => '/meta' }),

    getCategories: build.query<Category[], void>({
      query: () => '/categories',
      transformResponse: (response: { items: Category[] }) => response.items,
      providesTags: ['Category'],
    }),

    // Ключ кешу = серіалізовані аргументи, тому кожна комбінація фільтрів має власний запис.
    getResources: build.query<Page<Resource>, ResourceQuery>({
      query: (params) => ({ url: '/resources', params: { ...params } }),
      providesTags: (result) => [
        { type: 'Resource', id: 'LIST' },
        ...(result?.items.map((item) => ({ type: 'Resource' as const, id: item.id })) ?? []),
      ],
    }),

    getResource: build.query<Resource, string>({
      query: (id) => `/resources/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Resource', id }],
    }),

    getRequests: build.query<Page<BookingRequest>, RequestQuery>({
      query: (params) => ({ url: '/requests', params: { sort: 'createdDesc', ...params } }),
      providesTags: (result) => [
        { type: 'Request', id: 'LIST' },
        ...(result?.items.map((item) => ({ type: 'Request' as const, id: item.id })) ?? []),
      ],
    }),

    getRequest: build.query<BookingRequest, string>({
      query: (id) => `/requests/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Request', id }],
    }),

    getSummary: build.query<Summary, void>({
      query: () => '/summary',
      providesTags: ['Summary'],
    }),

    createResource: build.mutation<Resource, ResourceWrite>({
      query: (body) => ({ url: '/resources', method: 'POST', body }),
      invalidatesTags: [{ type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    updateResource: build.mutation<Resource, { id: string; expectedVersion: number; patch: Partial<ResourceWrite> }>({
      query: ({ id, expectedVersion, patch }) => ({
        url: `/resources/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: { expectedVersion, ...patch },
      }),
      // Навіть при 409 перечитуємо detail: користувач має побачити актуальну version.
      invalidatesTags: (_result, _error, { id }) => [{ type: 'Resource', id }, { type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    archiveResource: build.mutation<Resource, string>({
      query: (id) => ({ url: `/resources/${encodeURIComponent(id)}`, method: 'DELETE' }),
      invalidatesTags: (_result, _error, id) => [{ type: 'Resource', id }, { type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    // Idempotency-Key передається ззовні: його власник — намір користувача (майстер заявки).
    createRequest: build.mutation<BookingRequest, { body: CreateRequestBody; idempotencyKey: string }>({
      query: ({ body, idempotencyKey }) => ({
        url: '/requests',
        method: 'POST',
        body,
        headers: { 'Idempotency-Key': idempotencyKey },
      }),
      // Успіх або 409 (залишок змінився) — у будь-якому разі detail, список і summary мають перечитатися.
      invalidatesTags: (_result, _error, { body }) => [
        { type: 'Resource', id: body.resourceId },
        { type: 'Resource', id: 'LIST' },
        { type: 'Request', id: 'LIST' },
        'Summary',
      ],
    }),

    // Клієнт НЕ додає quantity до available вручну: після відповіді перечитує ресурс з API.
    cancelRequest: build.mutation<BookingRequest, { id: string; resourceId: string }>({
      query: ({ id }) => ({ url: `/requests/${encodeURIComponent(id)}/cancel`, method: 'POST', body: {} }),
      invalidatesTags: (_result, _error, { id, resourceId }) => [
        { type: 'Request', id },
        { type: 'Request', id: 'LIST' },
        { type: 'Resource', id: resourceId },
        { type: 'Resource', id: 'LIST' },
        'Summary',
      ],
    }),

    resetDemo: build.mutation<unknown, void>({
      query: () => ({ url: '/_demo/reset', method: 'POST', body: {} }),
      invalidatesTags: ['Resource', 'Request', 'Summary', 'Category'],
    }),
  }),
});

export const {
  useGetMetaQuery,
  useGetCategoriesQuery,
  useGetResourcesQuery,
  useGetResourceQuery,
  useGetRequestsQuery,
  useGetRequestQuery,
  useGetSummaryQuery,
  useCreateResourceMutation,
  useUpdateResourceMutation,
  useArchiveResourceMutation,
  useCreateRequestMutation,
  useCancelRequestMutation,
  useResetDemoMutation,
} = api;
