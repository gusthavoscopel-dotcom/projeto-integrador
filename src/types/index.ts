export * from './employee';
export * from './department';
export * from './equipment';
export * from './ticket';
export * from './user';
export * from './category';

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
